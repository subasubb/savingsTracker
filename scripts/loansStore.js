;(function(global) {
    // Canonical loans storage key. Migrate legacy key if present.
    const STORAGE_KEY = "loan_table_data";
    try {
        const legacy = 'private_loans_data';
        if (!localStorage.getItem(STORAGE_KEY) && localStorage.getItem(legacy)) {
            localStorage.setItem(STORAGE_KEY, localStorage.getItem(legacy));
            // keep legacy key for safety
        }
    } catch (e) { console.warn('Loans storage migration failed', e); }

    /**
     * Generate a unique ID for loans
     * Falls back to random string if crypto API unavailable
     */
    function generateId() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return Math.random().toString(36).substr(2, 9);
    }

    /**
     * Read loans from localStorage
     */
    function readStore() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            if (!data) return [];
            
            const loans = JSON.parse(data);
            if (!Array.isArray(loans)) return [];
            // Backfill new fields for older records to maintain schema compatibility
            let changed = false;
            const normalized = loans.map(l => {
                let nl = l;
                if (nl.remarks === undefined) { nl = { ...nl, remarks: '' }; changed = true; }
                if (nl.monthlyInterestPayments === undefined) { nl = { ...nl, monthlyInterestPayments: nl.monthlyInterestPayments || [] }; changed = true; }
                return nl;
            });
            if (changed) {
                try { localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized)); } catch (e) { /* ignore */ }
            }
            return normalized;
        } catch (error) {
            console.error("Error reading loans from storage:", error);
            return [];
        }
    }

    /**
     * Write loans to localStorage
     */
    function writeStore(loans) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(loans));
        } catch (error) {
            console.error("Error writing loans to storage:", error);
        }
    }

    // If STORAGE_BACKEND is supabase, push local loans table to remote
    function maybePushLoansToRemote() {
        try {
            if (window.SUPABASE_URL && window.SUPABASE_ANON_KEY && window.SupabaseClient && typeof window.SupabaseClient.pushLocalToRemote === 'function') {
                // push loans table and related tables
                window.SupabaseClient.pushLocalToRemote('loan_table_data', STORAGE_KEY).catch(e => console.warn('Supabase push loans failed', e));
                window.SupabaseClient.pushLocalToRemote('interest_history', 'interest_history').catch(e => console.warn('Supabase push interest_history failed', e));
                window.SupabaseClient.pushLocalToRemote('closed_loans', 'closed_loans').catch(e => console.warn('Supabase push closed_loans failed', e));
            }
        } catch (e) { /* ignore */ }
    }

    /**
     * Main Loans Store API
     */
    const LoansStore = {
        /**
         * Get all loans
         */
        getLoans: function() {
            return readStore();
        },

        /**
         * Get a single loan by ID
         */
        getLoanById: function(id) {
            const loans = readStore();
            return loans.find(loan => loan.id === id);
        },

        /**
         * Get unique person names from all loans
         */
        getUniquePersons: function() {
            const loans = readStore();
            const persons = new Set();
            
            loans.forEach(loan => {
                if (loan.person) {
                    persons.add(loan.person);
                }
            });

            // Get custom persons from storage
            const customPersons = this.getCustomPersons();
            customPersons.forEach(person => persons.add(person));

            return Array.from(persons).sort();
        },

        /**
         * Get loans by person name
         */
        getLoansByPerson: function(person) {
            if (!person) return readStore();
            
            const loans = readStore();
            return loans.filter(loan => loan.person === person);
        },

        /**
         * Get custom person names from storage (for loans only)
         */
        getCustomPersons: function() {
            try {
                const data = localStorage.getItem("loan_person_names");
                return data ? JSON.parse(data) : [];
            } catch (err) {
                console.error("Error reading loan person names:", err);
                return [];
            }
        },

        /**
         * Get all person names for loans (from storage + derived from existing loans)
         */
        getAllLoanPersonNames: function() {
            const loans = readStore();
            const fromLoans = new Set(loans.map(l => l.person).filter(Boolean));
            const fromStorage = new Set(this.getCustomPersons());
            return Array.from(new Set([...fromLoans, ...fromStorage])).sort();
        },

        /**
         * Add a custom person name to loan storage
         */
        addCustomPerson: function(name) {
            if (!name) return;
            
            const trimmed = String(name).trim();
            const persons = this.getCustomPersons();
            if (!persons.includes(trimmed)) {
                persons.push(trimmed);
                persons.sort((a, b) => a.localeCompare(b));
                try { 
                    localStorage.setItem("loan_person_names", JSON.stringify(persons)); 
                } catch (e) { 
                    console.warn('Could not save loan person names', e); 
                }
            }
        },

        /**
         * Remove a custom person name from loan storage (only if no loans exist for this person)
         */
        removeCustomPerson: function(name) {
            if (!name) return;
            
            // Check if person has any loans
            const loans = readStore();
            const hasPerson = loans.some(l => l.person === String(name).trim());
            if (hasPerson) {
                console.warn(`Cannot remove person "${name}" - they have associated loans`);
                return;
            }

            const trimmed = String(name).trim();
            const persons = this.getCustomPersons();
            const filtered = persons.filter(p => p !== trimmed);
            try { 
                localStorage.setItem("loan_person_names", JSON.stringify(filtered)); 
            } catch (e) { 
                console.warn('Could not update loan person names', e); 
            }
        },

        /**
         * Add a new loan
         */
        addLoan: function(loanData) {
            const loans = readStore();
            const newLoan = {
                id: generateId(),
                person: loanData.person || "Person 1",
                amount: parseFloat(loanData.amount) || 0,
                interestPercent: parseFloat(loanData.interestPercent) || 0,
                interest: parseFloat(loanData.interest) || 0,
                loanDate: loanData.loanDate || new Date().toISOString().split('T')[0],
                hasDocument: loanData.hasDocument || "No",
                documentDetails: loanData.documentDetails || "",
                remarks: loanData.remarks || "",
                // canonical `closed` flag (do not persist legacy `paid` fields)
                closed: loanData.closed === true || false,
                closedOn: loanData.closedOn || null,
                monthlyInterestPayments: [], // Track monthly interest payments: [{month: 'YYYY-MM', amount: num, paidOn: date}, ...]
                createdAt: new Date().toISOString()
            };

            loans.push(newLoan);
            writeStore(loans);
            try { maybePushLoansToRemote(); } catch (e) {}
            
            // Add custom person if needed
            if (loanData.person) {
                this.addCustomPerson(loanData.person);
            }

            return newLoan;
        },

        /**
         * Update an existing loan
         */
        updateLoan: function(id, updates) {
            const loans = readStore();
            const loanIndex = loans.findIndex(loan => loan.id === id);
            
            if (loanIndex === -1) {
                console.error("Loan not found:", id);
                return null;
            }

            // Normalize updates: do not persist legacy `paid` fields. Map any provided `paid` values to `closed`.
            const normUpdates = { ...updates };
            if (updates.paid !== undefined) {
                normUpdates.closed = !!updates.paid;
                if (updates.paidOn && !normUpdates.closedOn) normUpdates.closedOn = updates.paidOn;
                delete normUpdates.paid;
                delete normUpdates.paidOn;
            }

            const updatedLoan = {
                ...loans[loanIndex],
                person: normUpdates.person || loans[loanIndex].person,
                amount: normUpdates.amount !== undefined ? parseFloat(normUpdates.amount) : loans[loanIndex].amount,
                interestPercent: normUpdates.interestPercent !== undefined ? parseFloat(normUpdates.interestPercent) : loans[loanIndex].interestPercent,
                interest: normUpdates.interest !== undefined ? parseFloat(normUpdates.interest) : loans[loanIndex].interest,
                loanDate: normUpdates.loanDate || loans[loanIndex].loanDate,
                hasDocument: normUpdates.hasDocument || loans[loanIndex].hasDocument,
                documentDetails: normUpdates.documentDetails || loans[loanIndex].documentDetails,
                remarks: normUpdates.remarks !== undefined ? normUpdates.remarks : (loans[loanIndex].remarks || ""),
                // canonical closed/closedOn only
                closed: normUpdates.closed !== undefined ? !!normUpdates.closed : (loans[loanIndex].closed || false),
                closedOn: normUpdates.closedOn !== undefined ? normUpdates.closedOn : (loans[loanIndex].closedOn || null),
                monthlyInterestPayments: normUpdates.monthlyInterestPayments !== undefined ? normUpdates.monthlyInterestPayments : (loans[loanIndex].monthlyInterestPayments || []),
                updatedAt: new Date().toISOString()
            };

            loans[loanIndex] = updatedLoan;
            writeStore(loans);
            try { maybePushLoansToRemote(); } catch (e) {}

            // Add custom person if needed
            if (updates.person) {
                this.addCustomPerson(updates.person);
            }

            return updatedLoan;
        },

        /**
         * Delete a loan
         */
        deleteLoan: function(id) {
            const loans = readStore();
            const loanToDelete = loans.find(loan => loan.id === id);
            const filtered = loans.filter(loan => loan.id !== id);
            writeStore(filtered);
            try { maybePushLoansToRemote(); } catch (e) {}

            // Remove any interest history entries tied to this loan
            try {
                const hist = this.getInterestHistory() || [];
                const remaining = hist.filter(h => h.loanId !== id);
                localStorage.setItem('interest_history', JSON.stringify(remaining));
                try { maybePushLoansToRemote(); } catch (err) { /* ignore */ }
            } catch (e) { console.warn('Could not remove interest_history entries for deleted loan', e); }

            // Remove any closed_loans entries tied to this loan
            try {
                const closed = this.getClosedLoans() || [];
                const remainingClosed = closed.filter(c => c.loanId !== id);
                localStorage.setItem('closed_loans', JSON.stringify(remainingClosed));
                try { maybePushLoansToRemote(); } catch (err) { /* ignore */ }
            } catch (e) { console.warn('Could not remove closed_loans entries for deleted loan', e); }

            // If this was the last loan for that person, remove their custom name entry
            try {
                const personName = loanToDelete && loanToDelete.person ? loanToDelete.person : null;
                if (personName) {
                    const remainingLoans = filtered;
                    const stillExists = remainingLoans.some(l => l.person === personName);
                    if (!stillExists) {
                        // remove from custom person names if present
                        try { this.removeCustomPerson(personName); } catch (e) { /* ignore */ }
                    }
                }
            } catch (e) { /* ignore */ }
        },

        /**
         * Clear all loans
         */
        clearLoans: function() {
            writeStore([]);
            try { maybePushLoansToRemote(); } catch (e) {}
        },

        /**
         * Bulk upsert loans (for sync operations)
         */
        upsertMany: function(entries) {
            const loans = readStore();
            
            entries.forEach(entry => {
                const existing = loans.find(l => l.id === entry.id);
                if (existing) {
                    const index = loans.indexOf(existing);
                    loans[index] = { ...existing, ...entry };
                } else {
                    loans.push(entry);
                }
            });

            writeStore(loans);
            try { maybePushLoansToRemote(); } catch (e) {}
        },

        /**
         * Get aggregated statistics
         */
        getStats: function() {
            const loans = readStore();
            
            const stats = {
                totalLoans: loans.length,
                totalAmount: 0,
                totalInterest: 0,
                byPerson: {}
            };

            loans.forEach(loan => {
                stats.totalAmount += parseFloat(loan.amount) || 0;
                stats.totalInterest += parseFloat(loan.interest) || 0;

                if (!stats.byPerson[loan.person]) {
                    stats.byPerson[loan.person] = {
                        count: 0,
                        totalAmount: 0,
                        totalInterest: 0
                    };
                }

                stats.byPerson[loan.person].count++;
                stats.byPerson[loan.person].totalAmount += parseFloat(loan.amount) || 0;
                stats.byPerson[loan.person].totalInterest += parseFloat(loan.interest) || 0;
            });

            return stats;
        },

        /**
         * Current month interest summary stored under 'current_month_interest'
         * Expected shape: [{ name, interestAmount, paidOn, month }, ...]
         */
        getCurrentMonthInterest: function() {
            try {
                const raw = localStorage.getItem('current_month_interest');
                return raw ? JSON.parse(raw) : [];
            } catch (e) {
                console.warn('Could not read current_month_interest', e);
                return [];
            }
        },

        setCurrentMonthInterest: function(arr) {
            try {
                localStorage.setItem('current_month_interest', JSON.stringify(Array.isArray(arr) ? arr : []));
            } catch (e) { console.warn('Could not write current_month_interest', e); }
        },

        /**
         * Interest history timeline stored under 'interest_history' as array of entries
         */
        getInterestHistory: function() {
            try {
                const raw = localStorage.getItem('interest_history');
                return raw ? JSON.parse(raw) : [];
            } catch (e) {
                console.warn('Could not read interest_history', e);
                return [];
            }
        },

        addInterestHistoryEntry: function(entry) {
            try {
                const hist = this.getInterestHistory() || [];
                // normalize entry shape; ensure id exists (Postgres PK)
                const e = {
                    id: entry.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2, 11)),
                    loanId: entry.loanId || entry.id || null,
                    name: entry.name || entry.person || '',
                    interestAmount: Number(entry.interestAmount || entry.amount || 0),
                    paidOn: entry.paidOn || null,
                    month: entry.month || (entry.paidOn ? (entry.paidOn.substring(0,7)) : null),
                    createdAt: new Date().toISOString(),
                    note: entry.note || null,
                    action: entry.action || 'payment'
                };
                hist.push(e);
                localStorage.setItem('interest_history', JSON.stringify(hist));
                try { maybePushLoansToRemote(); } catch (err) { /* ignore */ }
            } catch (e) { console.warn('Could not append interest_history', e); }
        },

        /**
         * Closed loans storage (partial/complete closures stored separately)
         * Key: 'closed_loans' -> array of { loanId, person, closedAmount, closedOn, interestAmount, createdAt }
         */
        getClosedLoans: function() {
            try {
                const raw = localStorage.getItem('closed_loans');
                return raw ? JSON.parse(raw) : [];
            } catch (e) {
                console.warn('Could not read closed_loans', e);
                return [];
            }
        },

        addClosedLoan: function(entry) {
            try {
                const list = this.getClosedLoans() || [];
                const e = {
                    id: entry.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2, 11)),
                    loanId: entry.loanId || null,
                    person: entry.person || '',
                    closedAmount: Number(entry.closedAmount || 0),
                    closedOn: entry.closedOn || (new Date().toISOString().slice(0,10)),
                    interestAmount: Number(entry.interestAmount || 0),
                    createdAt: new Date().toISOString(),
                    note: entry.note || null
                };
                list.push(e);
                localStorage.setItem('closed_loans', JSON.stringify(list));
                try { maybePushLoansToRemote(); } catch (err) { /* ignore */ }
                return e;
            } catch (e) { console.warn('Could not append closed_loans', e); return null; }
        },

        getClosedLoansByPerson: function(person) {
            if (!person) return [];
            try {
                const list = this.getClosedLoans() || [];
                return list.filter(c => c.person === person);
            } catch (e) { console.warn('Could not filter closed loans', e); return []; }
        },

        /**
         * Compute current month interest aggregate from loans' monthlyInterestPayments
         * and store under 'current_month_interest'. Also append aggregate to interest_history.
         */
        computeAndStoreCurrentMonthInterest: function() {
            try {
                const now = new Date();
                const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
                // derive current month interest from interest_history entries
                const hist = this.getInterestHistory() || [];
                const entries = hist
                    .filter(h => h && h.month === ym && h.action === 'payment')
                    .map(h => ({ loanId: h.loanId, name: h.name, interestAmount: Number(h.interestAmount || 0), paidOn: h.paidOn || null, month: h.month }));

                try { localStorage.setItem('current_month_interest', JSON.stringify(entries)); } catch (e) { console.warn('Could not write current_month_interest', e); }
                return entries;
            } catch (e) {
                console.warn('computeAndStoreCurrentMonthInterest failed', e);
                return [];
            }
        },

        /**
         * Return an array of month keys for which a payment is recorded for the given loan
         */
        getPaidMonthsForLoan: function(loanId) {
            try {
                const hist = this.getInterestHistory() || [];
                return Array.from(new Set(hist.filter(h => h && h.loanId === loanId && h.month).map(h => h.month)));
            } catch (e) { console.warn('Could not compute paid months', e); return []; }
        },

        /**
         * Mark a loan as closed (paid) and optionally set final interest amount
         */
        markLoanClosed: function(loanId, closedOn, finalInterestAmount) {
            try {
                const updates = { closed: true, closedOn: closedOn || new Date().toISOString() };
                if (finalInterestAmount !== undefined && finalInterestAmount !== null) {
                    updates.interest = Number(finalInterestAmount) || 0;
                }
                return this.updateLoan(loanId, updates);
            } catch (e) { console.warn('Could not mark loan closed', e); return null; }
        },

        /**
         * Listen to storage changes from other tabs
         */
        listenToStorageChanges: function(callback) {
            window.addEventListener('storage', function(event) {
                if (event.key === STORAGE_KEY && callback) {
                    callback(readStore());
                }
            });
        },

        /**
         * Record monthly interest payment for a loan
         */
        recordMonthlyInterestPayment: function(loanId, month, interestAmount, paidOn, action) {
            try {
                const loan = this.getLoanById(loanId);
                if (!loan) return null;
                const entry = {
                    loanId: loanId,
                    name: loan.person || '',
                    interestAmount: Number(interestAmount) || 0,
                    paidOn: paidOn || null,
                    month: month || (paidOn ? paidOn.substring(0,7) : null),
                    action: action || 'payment'
                };
                this.addInterestHistoryEntry(entry);
                // refresh current month cache
                this.computeAndStoreCurrentMonthInterest();
                // notify listeners via a custom event so UI can refresh if needed
                try { window.dispatchEvent(new CustomEvent('loans:history-updated', { detail: { loanId, month } })); } catch (e) { /* ignore */ }
                return entry;
            } catch (e) { console.warn('recordMonthlyInterestPayment failed', e); return null; }
        },

        /**
         * Get unpaid interest months for a loan (returns array of month keys like '2025-11')
         */
        getUnpaidInterestMonths: function(loanId) {
            const loan = this.getLoanById(loanId);
            if (!loan || loan.closed) return [];

            const loanMonth = loan.loanDate ? loan.loanDate.substring(0, 7) : null;
            if (!loanMonth) return [];

            const paidMonths = this.getPaidMonthsForLoan(loanId) || [];
            const unpaid = [];
            const [startYear, startMonth] = loanMonth.split('-').map(Number);
            const now = new Date();
            const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

            let year = startYear, month = startMonth;
            while (`${year}-${String(month).padStart(2, '0')}` <= currentMonth) {
                const monthKey = `${year}-${String(month).padStart(2, '0')}`;
                const isPaid = paidMonths.includes(monthKey);
                if (!isPaid) unpaid.push(monthKey);
                month++;
                if (month > 12) {
                    month = 1;
                    year++;
                }
            }

            return unpaid;
        },

        /**
         * Get all loans with unpaid interest
         */
        getLoansWithUnpaidInterest: function() {
            const loans = readStore();
            return loans.filter(loan => {
                if (loan.closed) return false; // Don't include fully closed loans
                return this.getUnpaidInterestMonths(loan.id).length > 0;
            });
        }
    };

    global.LoansStore = LoansStore;
    // Immediately compute and store current month interest snapshot on load
    try { LoansStore.computeAndStoreCurrentMonthInterest(); } catch (e) { /* ignore */ }
    // If Supabase is configured, push backfilled loans and start syncing
    (function(){
        const mapping = {
            'loan_table_data': 'loan_table_data',
            'interest_history': 'interest_history',
            'closed_loans': 'closed_loans'
        };
        if (window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
            if (!window.SupabaseClient) {
                const s = document.createElement('script');
                s.src = 'scripts/supabaseClient.js';
                s.onload = function() {
                    try {
                        // Push backfilled loans immediately on first load
                        window.SupabaseClient.pushLocalToRemote('loan_table_data', 'loan_table_data').catch(e => console.warn('Initial push failed', e));
                        window.SupabaseClient.startAutoSync(mapping);
                    } catch (e) { console.warn('Supabase start failed', e); }
                };
                document.head.appendChild(s);
            } else {
                try {
                    // Push backfilled loans immediately on first load
                    window.SupabaseClient.pushLocalToRemote('loan_table_data', 'loan_table_data').catch(e => console.warn('Initial push failed', e));
                    window.SupabaseClient.startAutoSync(mapping);
                } catch (e) { console.warn('Supabase start failed', e); }
            }
        }
    })();
})(window);
