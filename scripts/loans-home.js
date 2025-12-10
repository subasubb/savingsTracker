;(function() {
    const tableBody = document.querySelector('#current-month-interest-table tbody');
    const modal = document.getElementById('record-payment-modal');
    const paymentDateInput = document.getElementById('payment-date');
    const paymentInterestInput = document.getElementById('payment-interest');
    const modalSave = document.getElementById('modal-save');
    const modalCancel = document.getElementById('modal-cancel');

    function formatCurrencyINR(value) {
        const num = parseFloat(value) || 0;
        return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    }

    function formatCurrencyINRNoDecimals(value) {
        const num = Math.round(Number(value) || 0);
        return num.toLocaleString('en-IN');
    }

    function formatDateLocal(dateString) {
        if (!dateString) return '';
        try {
            const d = new Date(dateString + 'T00:00:00');
            return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        } catch (e) { return dateString; }
    }

    function getCurrentMonthKey(dateStr) {
        // dateStr expected as YYYY-MM-DD
        if (!dateStr) return null;
        const [y,m] = dateStr.split('-');
        return `${y}-${m}`;
    }

    function buildGroupsForPrevMonth() {
        // We show interest for the last completed month (previous month)
        const now = new Date();
        const prev = new Date(now.getFullYear(), now.getMonth() - 1);
        const monthKey = `${prev.getFullYear()}-${String(prev.getMonth()+1).padStart(2,'0')}`;
        const loans = LoansStore.getLoans();

        const groups = {};
        loans.forEach(loan => {
            // Only include loans that originated in or before the previous month
            // This ensures Aug 10 loan shows interest starting Sep (not Aug)
            if (!loan.loanDate) return;
            const loanDate = new Date(loan.loanDate);
            const loanMonthKey = `${loanDate.getFullYear()}-${String(loanDate.getMonth()+1).padStart(2,'0')}`;
            // Only include if loan originated in or before prev month
            if (loanMonthKey > monthKey) return;
            
            const person = loan.person || 'Unknown';
            if (!groups[person]) groups[person] = { interestSum: 0, loans: [] };
                const history = LoansStore.getInterestHistory() || [];
                const payment = history.find(h => h.loanId === loan.id && h.month === monthKey && h.action === 'payment');
                let interestVal = 0;
                if (payment) {
                    interestVal = Number(payment.interestAmount || 0);
                } else {
                    // Compute prorated interest for the target month (previous month)
                    // loan.interest in storage is the annual interest amount (amount * percent / 100).
                    const amount = Number(loan.amount || 0);
                    const monthlyInterest = Number(loan.interest) || ((Number(loan.interestPercent) || 0) * amount / 100);
                    // compute overlap days between loan.loanDate and the month window
                    const [y, m] = monthKey.split('-').map(Number);
                    const monthStart = new Date(y, m - 1, 1);
                    const monthEnd = new Date(y, m, 0); // last day of month
                    // loan start date
                    const loanStart = new Date(loan.loanDate + 'T00:00:00');
                    // If loan started after month end, no interest
                    if (loanStart > monthEnd) {
                        interestVal = 0;
                    } else {
                        // Days in month
                        const daysInMonth = monthEnd.getDate();
                        // Days held in this month: from max(loanStart, monthStart) to monthEnd (inclusive)
                        const heldStart = loanStart < monthStart ? monthStart : loanStart;
                        const daysHeld = Math.max(0, Math.ceil((monthEnd - heldStart) / (1000*60*60*24)) + 1);
                        // prorate monthly interest
                        interestVal = Math.round((monthlyInterest * (daysHeld / daysInMonth) + Number.EPSILON) * 100) / 100;
                    }
                }
            groups[person].interestSum += interestVal;
            groups[person].loans.push(loan);
        });

        return groups;
    }

    let activePersonForModal = null;
    let isEditMode = false;

    function openModalForPerson(person, editMode = false) {
        activePersonForModal = person;
        isEditMode = editMode;
        // use flex so the modal centers (CSS uses flex)
        modal.style.display = 'flex';
        // Prevent interaction with main content using inert
        const main = document.querySelector('main');
        if (main) main.inert = true;
        
        const now = new Date();
        const prev = new Date(now.getFullYear(), now.getMonth() - 1);
        const monthKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
        const groups = buildGroupsForPrevMonth();
        const group = groups[person];
        
        if (editMode) {
            // retrieve the paidOn date and interest for this person for the previous month
            if (group && group.loans.length > 0) {
                const dates = group.loans
                        .map(l => {
                            const history = LoansStore.getInterestHistory() || [];
                            const payment = history.find(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment');
                            return payment ? payment.paidOn : null;
                        })
                    .filter(Boolean);
                if (dates.length) {
                    paymentDateInput.value = dates.sort().reverse()[0];
                } else {
                    paymentDateInput.value = new Date().toISOString().split('T')[0];
                }
            }
            // Set interest to the sum of interest for this person for the month
            paymentInterestInput.value = group ? group.interestSum.toFixed(2) : '0.00';
        } else {
            const today = new Date().toISOString().split('T')[0];
            paymentDateInput.value = today;
            // Set interest to the sum of interest for this person for the month
            paymentInterestInput.value = group ? group.interestSum.toFixed(2) : '0.00';
        }
    }

    function closeModal() {
        modal.style.display = 'none';
        const main = document.querySelector('main');
        if (main) main.inert = false;
        activePersonForModal = null;
        isEditMode = false;
    }

    // Close modal on overlay click
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeModal();
        }
    });

    // Close modal on Escape key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && modal.style.display === 'flex') {
            closeModal();
        }
    });

    function renderUnpaidInterestAlert() {
        // Instead of rendering the large inline alert section, show brief flash/toast notifications
        const alertSection = document.getElementById('unpaid-interest-alert');
        if (alertSection) alertSection.style.display = 'none';
        // Check if loan alerts are enabled in settings
        try {
            const settingsRaw = localStorage.getItem('settings');
            const settings = settingsRaw ? JSON.parse(settingsRaw) : {};
            if (settings.loan_alerts_enabled === false) return;
        } catch (e) { console.warn('Could not read settings', e); }


        const loansWithUnpaid = LoansStore.getLoansWithUnpaidInterest();
        if (!loansWithUnpaid || loansWithUnpaid.length === 0) return;

        // Build compact messages per person (limit to first 4 persons)
        const persons = Array.from(new Set(loansWithUnpaid.map(l => l.person))).slice(0,4);
        ensureNotifyContainer();
        persons.forEach(personName => {
            const related = loansWithUnpaid.filter(l => l.person === personName);
            const months = new Set();
            const now = new Date();
            const currentMonth = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
            related.forEach(loan => {
                // Only include unpaid months that are before the current month (we don't alert for the current month)
                LoansStore.getUnpaidInterestMonths(loan.id).forEach(m => { if (m < currentMonth) months.add(m); });
            });
            const monthsArray = Array.from(months).sort().slice(0,3);
            const monthsText = monthsArray.map(m => {
                const [year, month] = m.split('-');
                const date = new Date(year, month - 1);
                return date.toLocaleString('en-US', { month: 'short', year: 'numeric' });
            }).join(', ');
            if (monthsText) {
                showNotify(`${personName} has unpaid interest for ${monthsText}.`, 'warning');
            }
        });
    }

    // Minimal notify helpers copied from savings index to keep UX consistent
    function ensureNotifyContainer(){
        let notifyContainer = document.getElementById('notify-container');
        if (!notifyContainer) {
            notifyContainer = document.createElement('div');
            notifyContainer.id = 'notify-container';
            notifyContainer.className = 'notify-container';
            document.body.appendChild(notifyContainer);
        }
        return notifyContainer;
    }

    function showNotify(message, type){
        const notifyContainer = ensureNotifyContainer();
        // Check if this exact message already exists (deduplicate)
        const existing = Array.from(notifyContainer.children).find(n => {
            const textContent = n.textContent || '';
            // Extract message text (removing close button "×" symbol)
            const msgOnly = textContent.replace(/\s*×\s*$/, '').trim();
            const incomingText = message.replace(/<[^>]*>/g, ''); // strip HTML for comparison
            return msgOnly === incomingText;
        });
        if (existing) {
            // Message already displayed, reset its timeout by removing and re-adding
            existing.remove();
        }
        const el = document.createElement('div');
        el.className = 'notify';
        el.innerHTML = `${message}<button type="button" class="notify-close" aria-label="Close">&times;</button>`;
        const btn = el.querySelector('.notify-close');
        btn.onclick = () => el.remove();
        notifyContainer.appendChild(el);
        setTimeout(()=>{ if (el.isConnected) el.remove(); }, 7000);
    }

    function renderTable() {
        const groups = buildGroupsForPrevMonth();
        const persons = Object.keys(groups).sort();

        if (persons.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--color-muted);">No interest records for current month.</td></tr>';
            return;
        }

        let totalPaidSum = 0;
        let totalUnpaidSum = 0;
        tableBody.innerHTML = persons.map((person, idx) => {
            const g = groups[person];
            const now = new Date();
            const prev = new Date(now.getFullYear(), now.getMonth() - 1);
            const monthKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
            const history = LoansStore.getInterestHistory() || [];
            const allPaid = g.loans.every(l => history.some(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment'));
            const interest = formatCurrencyINRNoDecimals(g.interestSum);
            if (allPaid) totalPaidSum += Number((g.interestSum || 0));
            else totalUnpaidSum += Number((g.interestSum || 0));
            const status = allPaid ? `<span class="status-active">Paid</span>` : `<span class="status-inactive">Unpaid</span>`;
            let paidOn = '';
            if (allPaid) {
                const dates = g.loans
                    .map(l => {
                        const payment = history.find(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment');
                        return payment ? payment.paidOn : null;
                    })
                    .filter(Boolean);
                if (dates.length) {
                    paidOn = dates.sort().reverse()[0];
                    paidOn = formatDateLocal(paidOn);
                }
            }
            const actionBtn = allPaid ? `<button class="secondary-btn" data-person="${encodeURIComponent(person)}" data-action="edit">Edit</button>` : `<button class="secondary-btn" data-person="${encodeURIComponent(person)}">Record Payment</button>`;
            return `
                <tr>
                    <td style="text-align:center">${idx+1}</td>
                    <td style="text-align:center">${person}</td>
                    <td style="text-align:center">${interest}</td>
                    <td style="text-align:center">${status}</td>
                    <td style="text-align:center">${paidOn || '-'}</td>
                    <td style="text-align:center">${actionBtn}</td>
                </tr>
            `;
        }).join('');

        // attach listeners for buttons
        tableBody.querySelectorAll('button[data-person]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const person = decodeURIComponent(btn.getAttribute('data-person'));
                const action = btn.getAttribute('data-action');
                if (action === 'edit') {
                    openModalForPerson(person, true); // true = edit mode
                } else {
                    openModalForPerson(person, false); // false = new payment
                }
            });
        });

        // Render or update table footer showing total paid/unpaid and total interest for the month (rounded values)
        const tableEl = document.getElementById('current-month-interest-table');
        if (tableEl) {
            // remove existing tfoot if present
            const existingFoot = tableEl.querySelector('tfoot');
            if (existingFoot) existingFoot.remove();
            const tfoot = document.createElement('tfoot');
            const tr = document.createElement('tr');
            // Use rounded integer values (no decimals)
            const paidRounded = Math.round(totalPaidSum || 0);
            const unpaidRounded = Math.round(totalUnpaidSum || 0);
            const totalRounded = Math.round((totalPaidSum || 0) + (totalUnpaidSum || 0));
            tr.innerHTML = `
                <td colspan="2" style="text-align:right;font-weight:700">Totals (Rounded)</td>
                <td style="text-align:center;font-weight:700">Paid: ${paidRounded.toLocaleString('en-IN')}<br>Unpaid: ${unpaidRounded.toLocaleString('en-IN')}<br>Total: ${totalRounded.toLocaleString('en-IN')}</td>
                <td colspan="3"></td>
            `;
            tfoot.appendChild(tr);
            tableEl.appendChild(tfoot);
        }
    }

    modalCancel.addEventListener('click', function() {
        closeModal();
    });

    modalSave.addEventListener('click', function() {
        if (!activePersonForModal) return closeModal();
        const paidOn = paymentDateInput.value || new Date().toISOString().split('T')[0];

        const interestAmount = parseFloat(paymentInterestInput.value) || 0;

        const groups = buildGroupsForPrevMonth();
        const group = groups[activePersonForModal];
        if (!group) return closeModal();

        // Record for the previous (completed) month
        const now = new Date();
        const prev = new Date(now.getFullYear(), now.getMonth() - 1);
        const monthKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;

        // Compute original per-loan interest values for proportional allocation
        const history = LoansStore.getInterestHistory() || [];
        const origPerLoan = group.loans.map(loan => {
            const p = history.find(x => x.loanId === loan.id && x.month === monthKey && x.action === 'payment');
            const val = p ? Number(p.interestAmount || 0) : (parseFloat(loan.interest) || 0);
            return { loan, orig: val };
        });
        const totalOrig = origPerLoan.reduce((s, it) => s + it.orig, 0);

        // Allocate interestAmount across loans proportionally to orig values (or equally if all zero)
        origPerLoan.forEach((it, idx) => {
            let share = 0;
            if (totalOrig > 0) {
                share = (it.orig / totalOrig) * interestAmount;
            } else {
                share = interestAmount / origPerLoan.length;
            }
            // round to 2 decimals
            share = Math.round((share + Number.EPSILON) * 100) / 100;
            // If editing existing payment, update existing history entries; otherwise append
            if (isEditMode) {
                const hist = LoansStore.getInterestHistory() || [];
                const existing = hist.find(h => h.loanId === it.loan.id && h.month === monthKey && h.action === 'payment');
                if (existing) {
                    existing.interestAmount = Number(share) || 0;
                    existing.paidOn = paidOn;
                } else {
                    LoansStore.addInterestHistoryEntry({ loanId: it.loan.id, interestAmount: share, paidOn: paidOn, month: monthKey, action: 'payment' });
                }
                // write back updated history
                try { localStorage.setItem('interest_history', JSON.stringify(hist)); } catch (e) { console.warn('Could not update interest_history', e); }
                try {
                    if (window.SUPABASE_URL && window.SUPABASE_ANON_KEY && window.SupabaseClient && typeof window.SupabaseClient.pushLocalToRemote === 'function') {
                        window.SupabaseClient.pushLocalToRemote('interest_history', 'interest_history').catch(e => console.warn('Supabase push interest_history failed', e));
                    }
                } catch (e) { /* ignore */ }
            } else {
                LoansStore.recordMonthlyInterestPayment(it.loan.id, monthKey, share, paidOn);
            }
        });

        // re-render
        // If we updated history directly (edit mode), recompute caches and notify listeners
        if (isEditMode) {
            try {
                if (typeof LoansStore.computeAndStoreCurrentMonthInterest === 'function') {
                    LoansStore.computeAndStoreCurrentMonthInterest();
                }
                try { window.dispatchEvent(new CustomEvent('loans:history-updated', { detail: { person: activePersonForModal, month: monthKey } })); } catch (e) { /* ignore */ }
            } catch (e) { /* ignore */ }
        }
        renderTable();
        closeModal();
    });

    function formatMonthHeading() {
        const el = document.getElementById('current-month-interest-heading');
        if (!el) return;
        // show previous (completed) month in heading
        const now = new Date();
        const prev = new Date(now.getFullYear(), now.getMonth() - 1);
        const month = prev.toLocaleString('en-US', { month: 'long' });
        const yearShort = String(prev.getFullYear()).slice(-2);
        el.textContent = `${month}-${yearShort} Interest`;
    }

    function init() {
        formatMonthHeading();
        renderUnpaidInterestAlert();
        renderTable();
        LoansStore.listenToStorageChanges(() => {
            renderUnpaidInterestAlert();
            renderTable();
        });
        document.addEventListener('DOMContentLoaded', () => {
            renderUnpaidInterestAlert();
            renderTable();
        });
    }

    // Initialize
    init();
})();
