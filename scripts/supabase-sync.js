// Supabase Sync Operations for Savings Tracker
;(function(global) {
    /**
     * Handles syncing data between localStorage and Supabase DB
     */
    const SupabaseSync = {
        /**
         * Sync local storage data to Supabase DB
         * Executes 5-step process:
         * 1. Delete old PO data, 2. Insert new PO data
         * 3. Delete old Loans data, 4. Insert new Loans data
         * 5. Update sync metadata
         */
        async syncToDb(onProgress) {
            try {
                if (!window.SavingsStore || !window.LoansStore || !window.DatabaseQueries) {
                    throw new Error('Dependencies not loaded. Please refresh the page.');
                }

                onProgress && onProgress('Preparing PO investment data for upload...');
                
                // Get current savings from localStorage
                const poData = window.SavingsStore.getSavings ? 
                    window.SavingsStore.getSavings() : [];

                onProgress && onProgress('Preparing loan data for upload...');

                // Get current loans from localStorage
                const loanData = window.LoansStore.getLoans ? 
                    window.LoansStore.getLoans() : [];

                if (poData.length === 0 && loanData.length === 0) {
                    return {
                        success: true,
                        message: 'No data to sync',
                        recordsUploaded: 0
                    };
                }

                onProgress && onProgress(`Uploading ${poData.length + loanData.length} records to cloud...`);
                
                // Upload to Supabase (5-step process handles it internally)
                const result = await window.DatabaseQueries.uploadSavingsToDb(poData, loanData);

                // Store last sync time in localStorage
                const now = new Date().toISOString();
                localStorage.setItem('last_sync_to_db', now);

                onProgress && onProgress('Upload complete!');

                return {
                    success: true,
                    message: 'Upload complete',
                    timestamp: result.timestamp
                };
            } catch (error) {
                console.error('Sync to DB failed:', error);
                return {
                    success: false,
                    message: `Sync failed: ${error.message}`,
                    error: error
                };
            }
        },

        /**
         * Sync Supabase DB data to local storage
         * Downloads PO and Loans data from cloud, merges with local
         */
        async syncFromDb(onProgress) {
            try {
                if (!window.SavingsStore || !window.LoansStore || !window.DatabaseQueries) {
                    throw new Error('Dependencies not loaded. Please refresh the page.');
                }

                onProgress && onProgress('Downloading data from cloud...');
                
                // Download from Supabase
                const result = await window.DatabaseQueries.downloadSavingsFromDb();

                if (!result.success) {
                    throw new Error(result.message || 'Failed to download data');
                }

                if (result.recordsDownloaded === 0) {
                    onProgress && onProgress('No data found in cloud');
                    return {
                        success: true,
                        message: 'No data found in cloud for this device',
                        recordsDownloaded: 0
                    };
                }

                onProgress && onProgress('Merging PO investment data with local...');

                // Merge PO data
                const localPoData = window.SavingsStore.getSavings ? 
                    window.SavingsStore.getSavings() : [];
                
                // Create map of local PO IDs for deduplication
                const localPoIds = new Set(localPoData.map(item => item.id));
                
                // Add remote PO data that doesn't exist locally
                const cloudPoData = result.poData || [];
                const newPoRecords = cloudPoData.filter(item => !localPoIds.has(item.id));
                const mergedPoData = [...localPoData, ...newPoRecords];

                onProgress && onProgress('Merging loan data with local...');

                // Merge Loans data
                const localLoanData = window.LoansStore.getLoans ? 
                    window.LoansStore.getLoans() : [];
                
                // Create map of local Loan IDs for deduplication
                const localLoanIds = new Set(localLoanData.map(item => item.id));
                
                // Add remote loan data that doesn't exist locally
                const cloudLoanData = result.loanData || [];
                const newLoanRecords = cloudLoanData.filter(item => !localLoanIds.has(item.id));
                const mergedLoanData = [...localLoanData, ...newLoanRecords];

                onProgress && onProgress('Saving merged data to local storage...');

                // Update local storage with merged data
                if (window.SavingsStore.setAllSavings) {
                    window.SavingsStore.setAllSavings(mergedPoData);
                } else {
                    localStorage.setItem('po-investment', JSON.stringify(mergedPoData));
                }

                if (window.LoansStore.upsertMany) {
                    window.LoansStore.upsertMany(mergedLoanData);
                } else {
                    localStorage.setItem('loan_table_data', JSON.stringify(mergedLoanData));
                }

                // Store last sync time in localStorage
                const now = new Date().toISOString();
                localStorage.setItem('last_sync_from_db', now);

                onProgress && onProgress('Download complete!');

                // Merge interest history and closed loans into local storage
                try {
                    const cloudInterest = result.interestData || [];
                    const cloudClosed = result.closedData || [];

                    // Merge interest history (dedupe by loanId + paidOn + interestAmount)
                    const localInterest = (window.LoansStore && window.LoansStore.getInterestHistory) ? window.LoansStore.getInterestHistory() : (JSON.parse(localStorage.getItem('interest_history') || '[]'));
                    const interestKeys = new Set((localInterest || []).map(i => `${i.loanId}|${i.paidOn}|${i.interestAmount}`));
                    const mergedInterest = localInterest.slice();
                    cloudInterest.forEach(i => {
                        const k = `${i.loanId}|${i.paidOn}|${i.interestAmount}`;
                        if (!interestKeys.has(k)) { mergedInterest.push(i); interestKeys.add(k); }
                    });
                    try { localStorage.setItem('interest_history', JSON.stringify(mergedInterest)); } catch (e) { console.warn('Could not save interest_history', e); }

                    // Merge closed loans (dedupe by loanId + closedOn + closedAmount)
                    const localClosed = (window.LoansStore && window.LoansStore.getClosedLoans) ? window.LoansStore.getClosedLoans() : (JSON.parse(localStorage.getItem('closed_loans') || '[]'));
                    const closedKeys = new Set((localClosed || []).map(c => `${c.loanId}|${c.closedOn}|${c.closedAmount}`));
                    const mergedClosed = localClosed.slice();
                    cloudClosed.forEach(c => {
                        const k = `${c.loanId}|${c.closedOn}|${c.closedAmount}`;
                        if (!closedKeys.has(k)) { mergedClosed.push(c); closedKeys.add(k); }
                    });
                    try { localStorage.setItem('closed_loans', JSON.stringify(mergedClosed)); } catch (e) { console.warn('Could not save closed_loans', e); }
                } catch (e) { console.warn('Merging closed/interest data failed', e); }

                return {
                    success: true,
                    message: 'Download complete',
                    timestamp: result.timestamp
                };
            } catch (error) {
                console.error('Sync from DB failed:', error);
                return {
                    success: false,
                    message: `Sync failed: ${error.message}`,
                    error: error
                };
            }
        },

        /**
         * Get last sync timestamps
         */
        async getLastSyncInfo() {
            try {
                if (!window.DatabaseQueries) {
                    throw new Error('DatabaseQueries not loaded');
                }

                const dbInfo = await window.DatabaseQueries.getLastSyncInfo();
                const localToDb = localStorage.getItem('last_sync_to_db');
                const localFromDb = localStorage.getItem('last_sync_from_db');

                return {
                    lastSyncToDb: dbInfo.last_sync_to_db || localToDb,
                    lastSyncFromDb: dbInfo.last_sync_from_db || localFromDb,
                    source: {
                        to: dbInfo.last_sync_to_db ? 'database' : 'localStorage',
                        from: dbInfo.last_sync_from_db ? 'database' : 'localStorage'
                    }
                };
            } catch (error) {
                console.error('Error getting sync info:', error);
                return {
                    lastSyncToDb: localStorage.getItem('last_sync_to_db'),
                    lastSyncFromDb: localStorage.getItem('last_sync_from_db'),
                    error: error.message
                };
            }
        },

        /**
         * Format timestamp for display
         */
        formatTimestamp(isoString) {
            if (!isoString) return 'Never';
            try {
                const date = new Date(isoString);
                return date.toLocaleString();
            } catch (e) {
                return isoString;
            }
        },

        /**
         * Check connection to Supabase
         */
        async testConnection() {
            try {
                if (!window.SupabaseClient) {
                    return { connected: false, message: 'Supabase client not loaded' };
                }

                // Try to make a simple request to test connectivity
                const response = await window.SupabaseClient.request(
                    'GET',
                    '/rest/v1/',
                    null,
                    { params: { select: '1' } }
                );

                return {
                    connected: true,
                    message: 'Connected to Supabase successfully'
                };
            } catch (error) {
                return {
                    connected: false,
                    message: `Connection failed: ${error.message}`
                };
            }
        }
    };

    global.SupabaseSync = SupabaseSync;

})(window);
