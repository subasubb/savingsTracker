// Database Queries and SQL operations for Supabase
;(function(global) {
    /**
     * Database schema and operations for Savings Tracker
     */

    const DatabaseQueries = {
        /**
         * SQL query to create the savings_data table
         * This should be run once in Supabase dashboard
         */
        CREATE_SAVINGS_TABLE: `
            CREATE TABLE IF NOT EXISTS savings_data (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_device_id TEXT NOT NULL,
                savings_id TEXT NOT NULL UNIQUE,
                investment_date DATE NOT NULL,
                saving_type TEXT NOT NULL,
                amount NUMERIC NOT NULL,
                interest NUMERIC,
                maturity_date DATE,
                person TEXT,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_device_id, savings_id)
            );

            CREATE INDEX IF NOT EXISTS idx_savings_user_device ON savings_data(user_device_id);
            CREATE INDEX IF NOT EXISTS idx_savings_created_at ON savings_data(created_at);
        `,

        /**
         * SQL query to create the sync_metadata table
         */
        CREATE_SYNC_TABLE: `
            CREATE TABLE IF NOT EXISTS sync_metadata (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                last_sync_from_db TIMESTAMP,
                last_sync_to_db TIMESTAMP,
                last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `,

        /**
         * Get or create device ID (stored in localStorage)
         */
        getDeviceId() {
            let deviceId = localStorage.getItem('device_id');
            if (!deviceId) {
                deviceId = `device-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
                localStorage.setItem('device_id', deviceId);
            }
            return deviceId;
        },

        generateId() {
            return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
        },

        /**
         * Upload PO and Loans data to Supabase (global delete/insert)
         * @param {Array} poData
         * @param {Array} loansData
         */
        async uploadSavingsToDb(poData = [], loansData = []) {
            if (!window.SupabaseClient) throw new Error('SupabaseClient not initialized');
            const ts = window.SupabaseClient.getCurrentTimestamp();

            try {
                // 1. Delete all PO records (safe delete: fetch ids then delete)
                await this.deleteAllRows('po_investment');

                // 2. Insert PO records (if any)
                if (poData && poData.length > 0) {
                    const poRecords = poData.map(item => ({
                        id: item.id,
                        investmentDate: item.investmentDate,
                        savingType: item.savingType,
                        amount: parseFloat(item.amount),
                        interest: item.interest != null ? parseFloat(item.interest) : null,
                        interestType: item.interestType || null,
                        maturityDate: item.maturityDate,
                        person: item.person,
                        createdAt: item.createdAt || ts,
                        updatedAt: ts
                    }));

                    await window.SupabaseClient.request('POST', '/rest/v1/po_investment', poRecords, {
                        headers: { 'Prefer': 'resolution=merge-duplicates' }
                    });
                }

                // 3. Delete all loan records (safe delete: fetch ids then delete)
                await this.deleteAllRows('loan_table_data');

                // 4. Insert loan records (if any)
                if (loansData && loansData.length > 0) {
                    const loanRecords = loansData.map(item => ({
                        id: item.id,
                        person: item.person,
                        amount: parseFloat(item.amount),
                        interestPercent: item.interestPercent != null ? parseFloat(item.interestPercent) : null,
                        interest: item.interest != null ? parseFloat(item.interest) : null,
                        loanDate: item.loanDate,
                        hasDocument: item.hasDocument,
                        documentDetails: item.documentDetails,
                        remarks: item.remarks || '',
                        closed: item.closed || false,
                        closedOn: item.closedOn || null,
                        monthlyInterestPayments: item.monthlyInterestPayments || null,
                        createdAt: item.createdAt || ts,
                        updatedAt: ts
                    }));

                    await window.SupabaseClient.request('POST', '/rest/v1/loan_table_data', loanRecords, {
                        headers: { 'Prefer': 'resolution=merge-duplicates' }
                    });
                }

                // 5. Delete and insert interest history and closed loans
                const interestHistory = (window.LoansStore && window.LoansStore.getInterestHistory) ? window.LoansStore.getInterestHistory() : (JSON.parse(localStorage.getItem('interest_history') || '[]'));
                const closedLoans = (window.LoansStore && window.LoansStore.getClosedLoans) ? window.LoansStore.getClosedLoans() : (JSON.parse(localStorage.getItem('closed_loans') || '[]'));

                await this.deleteAllRows('interest_history');
                if (interestHistory && interestHistory.length > 0) {
                    const interestRecords = interestHistory.map(item => ({
                        id: item.id || this.generateId(),
                        loanId: item.loanId || null,
                        name: item.name || '',
                        interestAmount: item.interestAmount != null ? parseFloat(item.interestAmount) : null,
                        paidOn: item.paidOn || null,
                        month: item.month || null,
                        createdAt: item.createdAt || ts,
                        note: item.note || null,
                        action: item.action || 'payment'
                    }));

                    await window.SupabaseClient.request('POST', '/rest/v1/interest_history', interestRecords, {
                        headers: { 'Prefer': 'resolution=merge-duplicates' }
                    });
                }

                await this.deleteAllRows('closed_loans');
                if (closedLoans && closedLoans.length > 0) {
                    const closedRecords = closedLoans.map(item => ({
                        id: item.id || this.generateId(),
                        loanId: item.loanId || null,
                        person: item.person || '',
                        closedAmount: item.closedAmount != null ? parseFloat(item.closedAmount) : null,
                        closedOn: item.closedOn || null,
                        interestAmount: item.interestAmount != null ? parseFloat(item.interestAmount) : null,
                        createdAt: item.createdAt || ts,
                        note: item.note || null
                    }));

                    await window.SupabaseClient.request('POST', '/rest/v1/closed_loans', closedRecords, {
                        headers: { 'Prefer': 'resolution=merge-duplicates' }
                    });
                }

                // 6. Replace sync metadata with the new timestamp
                const timestamp = window.SupabaseClient.getCurrentTimestamp();
                await this.deleteAllRows('sync_metadata');
                await window.SupabaseClient.request('POST', '/rest/v1/sync_metadata', {
                    lastSyncToDb: timestamp,
                    lastModified: timestamp
                });

                return {
                    success: true,
                    poRecordsUploaded: poData ? poData.length : 0,
                    loanRecordsUploaded: loansData ? loansData.length : 0,
                    interestRecordsUploaded: interestHistory ? interestHistory.length : 0,
                    closedRecordsUploaded: closedLoans ? closedLoans.length : 0,
                    timestamp: timestamp
                };
            } catch (err) {
                console.error('Error uploading to DB', err);
                throw err;
            }
        },

        /**
         * Download PO and Loans data from Supabase (global)
         */
        async downloadSavingsFromDb() {
            if (!window.SupabaseClient) throw new Error('SupabaseClient not initialized');

            try {
                const poResponse = await window.SupabaseClient.request('GET', '/rest/v1/po_investment', null, { params: { select: '*' } });
                const loanResponse = await window.SupabaseClient.request('GET', '/rest/v1/loan_table_data', null, { params: { select: '*' } });
                const interestResponse = await window.SupabaseClient.request('GET', '/rest/v1/interest_history', null, { params: { select: '*' } });
                const closedResponse = await window.SupabaseClient.request('GET', '/rest/v1/closed_loans', null, { params: { select: '*' } });

                const poData = (poResponse || []).map(item => ({
                    id: item.id,
                    investmentDate: item.investmentDate,
                    savingType: item.savingType,
                    amount: item.amount,
                    interest: item.interest,
                    interestType: item.interestType,
                    maturityDate: item.maturityDate,
                    person: item.person,
                    createdAt: item.createdAt
                }));

                const loanData = (loanResponse || []).map(item => ({
                    id: item.id,
                    person: item.person,
                    amount: item.amount,
                    interestPercent: item.interestPercent,
                    interest: item.interest,
                    loanDate: item.loanDate,
                    hasDocument: item.hasDocument,
                    documentDetails: item.documentDetails,
                    remarks: item.remarks,
                    closed: item.closed,
                    closedOn: item.closedOn,
                    monthlyInterestPayments: item.monthlyInterestPayments,
                    createdAt: item.createdAt
                }));

                const interestData = (interestResponse || []).map(item => ({
                    id: item.id,
                    loanId: item.loanId,
                    name: item.name,
                    interestAmount: item.interestAmount,
                    paidOn: item.paidOn,
                    month: item.month,
                    createdAt: item.createdAt,
                    note: item.note,
                    action: item.action
                }));

                const closedData = (closedResponse || []).map(item => ({
                    id: item.id,
                    loanId: item.loanId,
                    person: item.person,
                    closedAmount: item.closedAmount,
                    closedOn: item.closedOn,
                    interestAmount: item.interestAmount,
                    createdAt: item.createdAt,
                    note: item.note
                }));

                // update metadata (lastSyncFromDb)
                const timestamp = window.SupabaseClient.getCurrentTimestamp();
                await this.deleteAllRows('sync_metadata');
                await window.SupabaseClient.request('POST', '/rest/v1/sync_metadata', {
                    lastSyncFromDb: timestamp,
                    lastModified: timestamp
                });

                return {
                    success: true,
                    poData: poData,
                    loanData: loanData,
                    interestData: interestData,
                    closedData: closedData,
                    recordsDownloaded: poData.length + loanData.length + interestData.length + closedData.length,
                    timestamp: timestamp
                };
            } catch (err) {
                console.error('Error downloading from DB', err);
                throw err;
            }
        },

        /**
         * Get last sync timestamps
         */
        async getLastSyncInfo() {
            try {
                const response = await window.SupabaseClient.request('GET', '/rest/v1/sync_metadata', null, { params: { select: 'lastSyncToDb,lastSyncFromDb' } });
                if (response && response.length > 0) return response[0];
                return { lastSyncToDb: null, lastSyncFromDb: null };
            } catch (err) {
                console.error('Error getting last sync info', err);
                return { lastSyncToDb: null, lastSyncFromDb: null, error: err.message };
            }
        },

        /**
         * Delete all sync data (global reset)
         */
        async deleteDeviceData() {
            try {
                await this.deleteAllRows('po_investment');
                await this.deleteAllRows('loan_table_data');
                await this.deleteAllRows('sync_metadata');
                return { success: true };
            } catch (err) {
                console.error('Error deleting device data', err);
                throw err;
            }
        },


        /**
         * Delete all rows from a table safely by fetching ids first
         */
        async deleteAllRows(tableName) {
            if (!window.SupabaseClient) throw new Error('SupabaseClient not initialized');
            try {
                const resp = await window.SupabaseClient.request('GET', `/rest/v1/${tableName}`, null, { params: { select: 'id' } });
                const ids = (resp || []).map(r => r.id).filter(Boolean);
                if (!ids.length) return { deleted: 0 };
                // Build PostgREST in.("a","b") list for text ids
                const quoted = ids.map(id => '"' + String(id).replace(/"/g, '\\"') + '"').join(',');
                await window.SupabaseClient.request('DELETE', `/rest/v1/${tableName}`, null, { params: { id: `in.(${quoted})` } });
                return { deleted: ids.length };
            } catch (err) {
                console.error('deleteAllRows error', err);
                throw err;
            }
        }
    };

    global.DatabaseQueries = DatabaseQueries;

})(window);
