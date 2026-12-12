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
        async syncToDb(onProgress, opts = {}) {
            try {
                if (!window.SavingsStore || !window.LoansStore || !window.DatabaseQueries) {
                    throw new Error('Dependencies not loaded. Please refresh the page.');
                }

                const rangeStart = (typeof opts.rangeStart === 'number') ? opts.rangeStart : 8;
                const rangeEnd = (typeof opts.rangeEnd === 'number') ? opts.rangeEnd : 98;

onProgress && onProgress({ percent: Math.max(1, rangeStart - 1), message: 'Preparing PO investment data for upload...' });
                
                // Get current savings from localStorage
                const poData = window.SavingsStore.getSavings ? 
                    window.SavingsStore.getSavings() : [];

                onProgress && onProgress({ percent: Math.max(2, rangeStart), message: 'Preparing loan data for upload...' });
                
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

                // indicate upload is starting using generic message (use rangeStart as base)
                onProgress && onProgress({ percent: rangeStart, message: 'Sync in progress...' });

                // Map internal DB progress (0-100) to provided overall range and standardize message
                function mapChildProgress(start, end) {
                    return function(child) {
                        if (!onProgress) return;
                        let pct = null;
                        if (typeof child === 'number') pct = child;
                        else if (child && typeof child === 'object' && typeof child.percent === 'number') pct = child.percent;
                        if (pct != null) {
                            const overall = start + Math.round((pct / 100) * (end - start));
                            onProgress({ percent: overall, message: 'Sync in progress...' });
                        } else {
                            onProgress({ message: 'Sync in progress...' });
                        }
                    };
                }

                // Upload to Supabase (5-step process handles it internally)
                const result = await window.DatabaseQueries.uploadSavingsToDb(poData, loanData, mapChildProgress(rangeStart, rangeEnd));

                // Store last sync time in localStorage
                const now = new Date().toISOString();
                localStorage.setItem('last_sync_to_db', now);

                // finalize as complete
                onProgress && onProgress({ percent: 100, message: 'Sync complete' });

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
        async syncFromDb(optionsOrCallback, onProgress) {
            try {
                if (!window.SavingsStore || !window.LoansStore || !window.DatabaseQueries) {
                    throw new Error('Dependencies not loaded. Please refresh the page.');
                }
                // Backwards-compat: allow calling with only a callback
                let options = {};
                if (typeof optionsOrCallback === 'function') {
                    onProgress = optionsOrCallback;
                } else if (typeof optionsOrCallback === 'object' && optionsOrCallback !== null) {
                    options = optionsOrCallback;
                }

                // Default behavior: replace local data and push cloud unless explicitly overridden
                const replaceLocal = options.hasOwnProperty('replaceLocal') ? !!options.replaceLocal : true;
                const pushCloud = options.hasOwnProperty('pushCloud') ? !!options.pushCloud : true;

                // indicate download start using generic message
                onProgress && onProgress({ percent: 2, message: 'Sync in progress...' });

                // Map internal DB download progress to overall range (2-80)
                function mapChildProgress(start, end) {
                    return function(child) {
                        if (!onProgress) return;
                        let pct = null;
                        if (typeof child === 'number') pct = child;
                        else if (child && typeof child === 'object' && typeof child.percent === 'number') pct = child.percent;
                        if (pct != null) {
                            const overall = start + Math.round((pct / 100) * (end - start));
                            onProgress({ percent: overall, message: 'Sync in progress...' });
                        } else {
                            onProgress({ message: 'Sync in progress...' });
                        }
                    };
                }

                // Download from Supabase (download reports progress via callback)
                const result = await window.DatabaseQueries.downloadSavingsFromDb(mapChildProgress(2, 80));

                if (!result.success) {
                    throw new Error(result.message || 'Failed to download data');
                }

                if (result.recordsDownloaded === 0) {
                    onProgress && onProgress({ percent: 100, message: 'No data found in cloud' });
                    return {
                        success: true,
                        message: 'No data found in cloud for this device',
                        recordsDownloaded: 0
                    };
                }

                // show a single-stage step as overall progress for merging/saving
                onProgress && onProgress({ percent: 86, message: 'Sync in progress...' });
                onProgress && onProgress({ percent: 92, message: replaceLocal ? 'Replacing local PO data with cloud copy...' : 'Merging PO investment data with local...' });

                // PO data handling
                const localPoData = window.SavingsStore.getSavings ? window.SavingsStore.getSavings() : [];
                const cloudPoData = result.poData || [];
                let mergedPoData;
                if (replaceLocal) {
                    mergedPoData = cloudPoData.slice();
                } else {
                    // Create map of local PO IDs for deduplication
                    const localPoIds = new Set(localPoData.map(item => item.id));
                    const newPoRecords = cloudPoData.filter(item => !localPoIds.has(item.id));
                    mergedPoData = [...localPoData, ...newPoRecords];
                }

                onProgress && onProgress(replaceLocal ? 'Replacing local loans with cloud copy...' : 'Merging loan data with local...');

                // Loans data handling
                const localLoanData = window.LoansStore.getLoans ? window.LoansStore.getLoans() : [];
                const cloudLoanData = result.loanData || [];
                let mergedLoanData;
                if (replaceLocal) {
                    mergedLoanData = cloudLoanData.slice();
                } else {
                    const localLoanIds = new Set(localLoanData.map(item => item.id));
                    const newLoanRecords = cloudLoanData.filter(item => !localLoanIds.has(item.id));
                    mergedLoanData = [...localLoanData, ...newLoanRecords];
                }


                // If replacing local data, clear existing local keys first
                if (replaceLocal) {
                    onProgress && onProgress('Clearing local data...');
                    try {
                        if (window.SavingsStore && window.SavingsStore.clearSavings) {
                            window.SavingsStore.clearSavings();
                        } else {
                            localStorage.removeItem('po-investment');
                        }
                    } catch (e) { console.warn('Could not clear savings store', e); }
                    try {
                        if (window.LoansStore && window.LoansStore.clearLoans) {
                            window.LoansStore.clearLoans();
                        } else {
                            localStorage.removeItem('loan_table_data');
                        }
                    } catch (e) { console.warn('Could not clear loans store', e); }

                    // also clear interest/closed loan history
                    try { localStorage.removeItem('interest_history'); } catch (e) {}
                    try { localStorage.removeItem('closed_loans'); } catch (e) {}
                }

                onProgress && onProgress('Saving data to local storage...');

                // Update local storage with merged or replaced data
                if (window.SavingsStore.setAllSavings) {
                    window.SavingsStore.setAllSavings(mergedPoData);
                } else {
                    localStorage.setItem('po-investment', JSON.stringify(mergedPoData));
                }

                if (window.LoansStore.upsertMany) {
                    // If replacing, clear existing loans first in store if possible
                    if (replaceLocal && window.LoansStore.clearLoans) window.LoansStore.clearLoans();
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

                        if (replaceLocal) {
                            // Replace interest and closed loan history with cloud copies
                            try { localStorage.setItem('interest_history', JSON.stringify(cloudInterest)); } catch (e) { console.warn('Could not save interest_history', e); }
                            try { localStorage.setItem('closed_loans', JSON.stringify(cloudClosed)); } catch (e) { console.warn('Could not save closed_loans', e); }
                        } else {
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
                        }
                    } catch (e) { console.warn('Merging closed/interest data failed', e); }

                // If requested, push local data back to cloud after download
                if (pushCloud) {
                    onProgress && onProgress('Uploading updated local data to cloud...');
                    try {
                        // Map the push-to-cloud upload to the final 92-100 range so progress is monotonic
                        const uploadResult = await this.syncToDb(onProgress, { rangeStart: 92, rangeEnd: 100 });
                        if (!uploadResult || !uploadResult.success) {
                            console.warn('Push to cloud after download failed', uploadResult);
                        }
                    } catch (e) {
                        console.warn('Push to cloud after download failed', e);
                    }
                }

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
                console.warn('Error getting sync info (DatabaseQueries may not be loaded):', error);
                return {
                    lastSyncToDb: localStorage.getItem('last_sync_to_db'),
                    lastSyncFromDb: localStorage.getItem('last_sync_from_db'),
                    error: error && error.message ? error.message : String(error)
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
