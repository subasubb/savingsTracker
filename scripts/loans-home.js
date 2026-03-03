; (function () {
    const tableBody = document.querySelector('#current-month-interest-table tbody');
    const modal = document.getElementById('record-payment-modal');
    const paymentDateInput = document.getElementById('payment-date');
    const paymentInterestInput = document.getElementById('payment-interest');
    const modalSave = document.getElementById('modal-save');
    const modalCancel = document.getElementById('modal-cancel');
    const modalUndo = document.getElementById('modal-undo');

    // NOTE: Undo button is now enabled strictly based on paid status; stored lastPaymentData
    // is kept only for possible backward compatibility.
    let lastPaymentData = null;

    // Custom confirmation dialog returns a promise so we can avoid built-in alert/confirm
    function showConfirmation(message) {
        return new Promise(resolve => {
            const overlay = document.createElement('div');
            overlay.className = 'confirm-overlay';
            overlay.innerHTML = `
                <div class="confirm-box">
                    <p>${message}</p>
                    <div class="confirm-actions">
                        <button class="primary-btn" id="confirm-yes">Yes</button>
                        <button class="secondary-btn" id="confirm-no">No</button>
                    </div>
                </div>`;
            document.body.appendChild(overlay);
            overlay.querySelector('#confirm-yes').addEventListener('click', () => { resolve(true); overlay.remove(); });
            overlay.querySelector('#confirm-no').addEventListener('click', () => { resolve(false); overlay.remove(); });
        });
    }

    // persistence helpers (still defined but not needed for button visibility)
    function loadUndoData() {
        try {
            const json = localStorage.getItem('loansLastPayment');
            if (json) {
                lastPaymentData = JSON.parse(json);
            }
        } catch (e) {
            console.warn('Failed to load undo data', e);
            lastPaymentData = null;
        }
    }
    function saveUndoData() {
        try {
            if (lastPaymentData) {
                localStorage.setItem('loansLastPayment', JSON.stringify(lastPaymentData));
            } else {
                localStorage.removeItem('loansLastPayment');
            }
        } catch (e) {
            console.warn('Failed to save undo data', e);
        }
    }

    loadUndoData();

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
        const [y, m] = dateStr.split('-');
        return `${y}-${m}`;
    }

    function buildGroupsForPrevMonth() {
        // We show interest for the last completed month (previous month)
        const now = new Date();
        const prev = new Date(now.getFullYear(), now.getMonth() - 1);
        const monthKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
        const loans = LoansStore.getLoans();
        const history = LoansStore.getInterestHistory() || [];

        const groups = {};
        // helper: returns remaining principal for loan at the end of given monthEnd date
        function getRemainingPrincipalAt(loan, monthEnd) {
            const orig = Number(loan.amount || 0);
            if (!orig) return 0;
            try {
                const closed = LoansStore.getClosedLoans() || [];
                const reductions = closed
                    .filter(c => c && c.loanId === loan.id && c.closedOn)
                    .map(c => ({ amt: Number(c.closedAmount || 0), on: new Date(c.closedOn + 'T00:00:00') }))
                    .filter(c => c.on <= monthEnd)
                    .reduce((s, c) => s + (Number(c.amt) || 0), 0);
                const rem = orig - reductions;
                return rem > 0 ? rem : 0;
            } catch (e) { return orig; }
        }
        for (let i = 0; i < loans.length; i++) {
            const loan = loans[i];
            // Only include loans that originated in or before the previous month
            // This ensures Aug 10 loan shows interest starting Sep (not Aug)
            if (!loan.loanDate) continue;
            const loanDate = new Date(loan.loanDate);
            const loanMonthKey = `${loanDate.getFullYear()}-${String(loanDate.getMonth() + 1).padStart(2, '0')}`;
            if (loanMonthKey > monthKey) continue;

            // If loan is closed, only include it for months up to and including its closed month
            if (loan.closed) {
                const closedMonth = loan.closedOn ? loan.closedOn.substring(0,7) : null;
                // If closedOn is missing or the loan was closed before this month, skip
                if (!closedMonth || monthKey > closedMonth) continue;
            }

            const person = loan.person || 'Unknown';
            if (!groups[person]) groups[person] = { interestSum: 0, loans: [] };
            const payment = history.find(h => h.loanId === loan.id && h.month === monthKey && h.action === 'payment');
            let interestVal = 0;
            if (payment) {
                interestVal = Number(payment.interestAmount || 0);
            } else {
                // Compute prorated interest for the target month (previous month)
                // loan.interest in storage is the annual interest amount (amount * percent / 100).
                const amount = Number(loan.amount || 0);
                // compute remaining principal at month end to handle partial closures
                const remainingPrincipal = getRemainingPrincipalAt(loan, monthEnd);
                let monthlyInterest = 0;
                if (Number(loan.interest)) {
                    // loan.interest is stored as absolute monthly interest for the original principal
                    // scale it proportionally to remaining principal
                    monthlyInterest = Number(loan.interest) * (remainingPrincipal / (amount || 1));
                } else {
                    // compute from interest percent on remaining principal
                    monthlyInterest = (Number(loan.interestPercent) || 0) * remainingPrincipal / 100;
                }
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
                    const daysHeld = Math.max(0, Math.ceil((monthEnd - heldStart) / (1000 * 60 * 60 * 24)) + 1);
                        // prorate monthly interest
                        interestVal = Math.round((monthlyInterest * (daysHeld / daysInMonth) + Number.EPSILON) * 100) / 100;
                }
            }
            groups[person].interestSum += interestVal;
            groups[person].loans.push(loan);
        };

        return groups;
    }


    function getMonthKeyForOffset(offset) {
        const now = new Date();
        const target = new Date(now.getFullYear(), now.getMonth() + offset);
        return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
    }

    function buildGroupsForMonth(offset) {
        const monthKey = getMonthKeyForOffset(offset);
        const loans = LoansStore.getLoans();
        const history = LoansStore.getInterestHistory() || [];
        const groups = {};

        loans.forEach(loan => {
            if (!loan.loanDate) return;
            const loanDate = new Date(loan.loanDate);
            const loanMonthKey = `${loanDate.getFullYear()}-${String(loanDate.getMonth() + 1).padStart(2, '0')}`;
            // If loan starts after the month, skip
            const [y, m] = monthKey.split('-').map(Number);
            const monthStart = new Date(y, m - 1, 1);
            const monthEnd = new Date(y, m, 0);
            const loanStart = new Date(loan.loanDate + 'T00:00:00');
            if (loanStart > monthEnd) return;

            // If loan is closed, only include it for months up to and including its closed month
            if (loan.closed) {
                const closedMonth = loan.closedOn ? loan.closedOn.substring(0,7) : null;
                // If closedOn is missing or the target month is after the closed month, skip this loan
                if (!closedMonth || monthKey >= closedMonth) return;
            }

            const person = loan.person || 'Unknown';
            if (!groups[person]) groups[person] = { interestSum: 0, unpaidSum: 0, loans: [] };

            // Determine interest value for this month (prorated similar to prev logic)
            const amount = Number(loan.amount || 0);
            const remainingPrincipal = (function(){
                try {
                    const closed = LoansStore.getClosedLoans() || [];
                    const reductions = closed
                        .filter(c => c && c.loanId === loan.id && c.closedOn)
                        .map(c => ({ amt: Number(c.closedAmount || 0), on: new Date(c.closedOn + 'T00:00:00') }))
                        .filter(c => c.on <= monthEnd)
                        .reduce((s, c) => s + (Number(c.amt) || 0), 0);
                    const rem = amount - reductions;
                    return rem > 0 ? rem : 0;
                } catch (e) { return amount; }
            })();
            let monthlyInterest = 0;
            if (Number(loan.interest)) {
                monthlyInterest = Number(loan.interest) * (remainingPrincipal / (amount || 1));
            } else {
                monthlyInterest = (Number(loan.interestPercent) || 0) * remainingPrincipal / 100;
            }
            const daysInMonth = monthEnd.getDate();
            const heldStart = loanStart < monthStart ? monthStart : loanStart;
            const daysHeld = Math.max(0, Math.ceil((monthEnd - heldStart) / (1000 * 60 * 60 * 24)) + 1);
            let interestVal = 0;
            if (heldStart <= monthEnd) {
                interestVal = Math.round((monthlyInterest * (daysHeld / daysInMonth) + Number.EPSILON) * 100) / 100;
            }

            // If a payment was recorded for this loan/month, prefer the recorded amount (supports edits)
            const payment = history.find(h => h.loanId === loan.id && h.month === monthKey && h.action === 'payment');
            if (payment) {
                interestVal = Number(payment.interestAmount || interestVal);
            }

            groups[person].interestSum += interestVal;
            groups[person].loans.push(loan);

            // unpaid check: if there's a payment history record for this loan+month, consider paid

            const paid = history.some(h => h.loanId === loan.id && h.month === monthKey && h.action === 'payment');
            if (!paid) {
                groups[person].unpaidSum += interestVal;
            }
        });

        return groups;
    }

    function renderMonthPanels() {
        // Previous month (offset -1)
        const prevGroups = buildGroupsForMonth(viewingOffset - 1);
        const prevPersons = Object.keys(prevGroups);
        let prevTotal = 0, prevUnpaidCount = 0, prevUnpaidSum = 0;
        prevPersons.forEach(p => { prevTotal += prevGroups[p].interestSum || 0; if ((prevGroups[p].unpaidSum || 0) > 0) { prevUnpaidCount++; prevUnpaidSum += prevGroups[p].unpaidSum || 0; } });
        const prevAmountEl = document.getElementById('prev-month-amount');
        const prevCountEl = document.getElementById('prev-month-unpaid-count');
        if (prevAmountEl) prevAmountEl.textContent = formatCurrencyINRNoDecimals(prevTotal || 0);
        if (prevCountEl) prevCountEl.textContent = prevUnpaidCount > 0 ? `${prevUnpaidCount} person(s) unpaid: ₹${formatCurrencyINRNoDecimals(prevUnpaidSum)}` : 'All paid';

        // Next month (offset +1)
        const nextGroups = buildGroupsForMonth(viewingOffset + 1);
        const nextPersons = Object.keys(nextGroups);
        let nextTotal = 0;
        nextPersons.forEach(p => { nextTotal += nextGroups[p].interestSum || 0; });
        const nextAmountEl = document.getElementById('next-month-amount');
        if (nextAmountEl) nextAmountEl.textContent = formatCurrencyINRNoDecimals(nextTotal || 0);

        // Attach click handler for previous month to show detailed banner
        const prevPanel = document.getElementById('prev-month-interest');
        const nextPanel = document.getElementById('next-month-interest');

        if (prevPanel) {
            prevPanel.onclick = function () {
                // move one month backward from current view
                selectMonth(viewingOffset - 1);
            };
        }
        if (nextPanel) {
            nextPanel.onclick = function () {
                // move one month forward from current view
                selectMonth(viewingOffset + 1);
            };
        }
    }

    function formatMonthLabel(monthKey) {
        const [y, m] = monthKey.split('-').map(Number);
        const d = new Date(y, m - 1, 1);
        return d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
    }

    function selectMonth(offset) {
        viewingOffset = offset;
        formatMonthHeading(viewingOffset);
        renderTable(viewingOffset);
        const prevPanel = document.getElementById('prev-month-interest');
        const nextPanel = document.getElementById('next-month-interest');
        if (prevPanel) prevPanel.classList.toggle('active', viewingOffset < 0);
        if (nextPanel) nextPanel.classList.toggle('active', viewingOffset > 0);
        renderMonthPanels();
        // Unpaid-interest alert removed (no banner to display).
    }

    // Previous-month unpaid banner removed as part of the unpaid-interest-alert UX change.

    let activePersonForModal = null;
    let isEditMode = false;
    // current viewing offset: -1 = previous month (default), 0 = current, +1 = next
    let viewingOffset = -1;
    // store offset associated with modal when opened
    let activeModalMonthOffset = null;

    // Table sorting state (default: sort by name asc)
    let sortKey = 'name';
    let sortDir = 1; // 1 = asc, -1 = desc

    let _sortHandlersAttached = false;
    function attachTableSortHandlers() {
        if (_sortHandlersAttached) return;
        const ths = Array.from(document.querySelectorAll('#current-month-interest-table thead th.sortable'));
        if (!ths || ths.length === 0) return;
        _sortHandlersAttached = true;
        // Initialize header classes based on current sort state
        ths.forEach(th => th.classList.remove('sort-asc', 'sort-desc'));
        const active = ths.find(t => t.dataset.key === sortKey);
        if (active) active.classList.add(sortDir === 1 ? 'sort-asc' : 'sort-desc');

        ths.forEach(th => {
            const key = th.dataset.key;
            th.style.cursor = 'pointer';
            th.addEventListener('click', (ev) => {
                ev.preventDefault();
                // If same column, toggle direction; otherwise set to ascending by default
                if (sortKey === key) {
                    sortDir = -sortDir;
                } else {
                    sortKey = key;
                    sortDir = 1;
                }
                // Update classes
                ths.forEach(t => t.classList.remove('sort-asc', 'sort-desc'));
                const active2 = ths.find(t => t.dataset.key === sortKey);
                if (active2) active2.classList.add(sortDir === 1 ? 'sort-asc' : 'sort-desc');
                renderTable(viewingOffset);
            }, { passive: false });
        });
    }

    function openModalForPerson(person, editMode = false, offset = viewingOffset) {
        activePersonForModal = person;
        isEditMode = editMode;
        activeModalMonthOffset = offset;
        // use flex so the modal centers (CSS uses flex)
        modal.style.display = 'flex';
        // Prevent interaction with main content using inert
        const main = document.querySelector('main');
        if (main) main.inert = true;

        const monthKey = getMonthKeyForOffset(offset);
        const groups = buildGroupsForMonth(offset);
        const group = groups[person];

        if (editMode) {
            // retrieve the paidOn date and interest for this person for the previous month
            if (group && group.loans.length > 0) {
                const history = LoansStore.getInterestHistory() || [];
                const dates = group.loans
                    .map(l => {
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
        // decide whether undo button should be visible: if the person has a paid status for this month
        if (modalUndo) {
            if (group && group.loans && group.loans.length > 0) {
                const history = LoansStore.getInterestHistory() || [];
                const allPaid = group.loans.every(l => history.some(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment'));
                if (allPaid) {
                    modalUndo.style.display = 'inline-flex';
                    modalUndo.disabled = false;
                } else {
                    modalUndo.style.display = 'none';
                }
            } else {
                modalUndo.style.display = 'none';
            }
        }
    }

    function closeModal() {
        modal.style.display = 'none';
        const main = document.querySelector('main');
        if (main) main.inert = false;
        activePersonForModal = null;
        isEditMode = false;
        activeModalMonthOffset = null;
    }

    // Close modal on overlay click
    modal.addEventListener('click', function (e) {
        if (e.target === modal) {
            closeModal();
        }
    });

    // Close modal on Escape key
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modal.style.display === 'flex') {
            closeModal();
        }
    });

    // Unpaid-interest toast alerts removed as per UX change; previous-month banner handling is disabled elsewhere.

    function renderTable(offset = viewingOffset) {
        const groups = buildGroupsForMonth(offset);
        const monthKey = getMonthKeyForOffset(offset);
        const history = LoansStore.getInterestHistory() || [];

        // Build array of person entries with metadata for sorting
        const personsArr = Object.keys(groups).map(person => {
            const g = groups[person];
            const allPaid = g.loans.every(l => history.some(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment'));
            // compute raw paidOn date (most recent ISO) if any
            let paidOnRaw = '';
            if (allPaid) {
                const dates = g.loans
                    .map(l => {
                        const payment = history.find(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment');
                        return payment ? payment.paidOn : null;
                    })
                    .filter(Boolean);
                if (dates.length) paidOnRaw = dates.sort().reverse()[0];
            }

            // statusKey: 'paid', 'overdue', 'due'
            let statusKey = 'due';
            if (allPaid) statusKey = 'paid';
            else {
                const currentMonthKey = getMonthKeyForOffset(-1);
                if(monthKey == currentMonthKey || monthKey > currentMonthKey){
                    statusKey = 'due';
                } else{
                     statusKey = 'overdue';
                }
            }

            return {
                person,
                interestNum: Number(groups[person].interestSum || 0),
                interestDisplay: formatCurrencyINRNoDecimals(groups[person].interestSum || 0),
                unpaidSum: Number(groups[person].unpaidSum || 0),
                loans: groups[person].loans,
                allPaid,
                statusKey,
                paidOnRaw
            };
        });

        // Apply sorting
        if (sortKey) {
            const statusRank = { 'overdue': 2, 'due': 1, 'paid': 0 };
            personsArr.sort((a, b) => {
                let cmp = 0;
                if (sortKey === 'name') cmp = a.person.localeCompare(b.person);
                else if (sortKey === 'interest') cmp = a.interestNum - b.interestNum;
                else if (sortKey === 'status') cmp = (statusRank[a.statusKey] || 0) - (statusRank[b.statusKey] || 0);
                else if (sortKey === 'paidOn') {
                    const da = a.paidOnRaw ? new Date(a.paidOnRaw).getTime() : 0;
                    const db = b.paidOnRaw ? new Date(b.paidOnRaw).getTime() : 0;
                    cmp = da - db;
                }
                return cmp * sortDir;
            });
        } else {
            personsArr.sort((a, b) => a.person.localeCompare(b.person));
        }

        if (personsArr.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--color-muted);">No interest records for selected month.</td></tr>';
            return;
        }

        let totalPaidSum = 0;
        let totalUnpaidSum = 0;

        tableBody.innerHTML = personsArr.map((g, idx) => {
            if (g.allPaid) totalPaidSum += g.interestNum; else totalUnpaidSum += g.interestNum;

            let statusHtml = '';
            let rowClass = '';
            if (g.allPaid) {
                statusHtml = `<span class="status-chip paid"><span class="dot"></span> Paid</span>`;
                rowClass = 'paid';
            } else if (g.statusKey === 'overdue') {
                statusHtml = `<span class="status-chip overdue"><span class="dot"></span> Overdue</span>`;
                rowClass = 'overdue';
            } else {
                statusHtml = `<span class="status-chip due"><span class="dot"></span> Due</span>`;
                rowClass = 'due';
            }

            const paidOn = g.paidOnRaw ? formatDateLocal(g.paidOnRaw) : '';
            const actionBtn = g.allPaid ? `<button class="secondary-btn" data-person="${encodeURIComponent(g.person)}" data-action="edit">Edit</button>` : `<button class="secondary-btn" data-person="${encodeURIComponent(g.person)}">Record Payment</button>`;

            return `
                <tr class="${rowClass}">
                    <td style="text-align:center">${idx + 1}</td>
                    <td style="text-align:center">${g.person}</td>
                    <td style="text-align:center">${g.interestDisplay}</td>
                    <td style="text-align:center">${statusHtml}</td>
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
                    openModalForPerson(person, true, offset); // true = edit mode
                } else {
                    openModalForPerson(person, false, offset); // false = new payment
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

    modalCancel.addEventListener('click', function () {
        closeModal();
    });

    modalUndo.addEventListener('click', async function () {
        // prepare undo by checking payment entries for the current person/month
        const person = activePersonForModal;
        const monthKey = getMonthKeyForOffset(activeModalMonthOffset != null ? activeModalMonthOffset : viewingOffset);
        const history = LoansStore.getInterestHistory() || [];
        const group = buildGroupsForMonth(activeModalMonthOffset != null ? activeModalMonthOffset : viewingOffset)[person];
        const hasPayment = group && group.loans.some(l => history.some(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment'));
        if (!hasPayment) {
            await showConfirmation('There is no recorded payment to undo.');
            return;
        }

        const ok = await showConfirmation('Undo the last recorded payment?');
        if (!ok) return;
        try {
            // remove all payment entries for this person's loans in this month
            const newHist = history.filter(h => {
                if (h.month !== monthKey || h.action !== 'payment') return true;
                return !group.loans.some(l => l.id === h.loanId);
            });
            localStorage.setItem('interest_history', JSON.stringify(newHist));
            if (typeof LoansStore.computeAndStoreCurrentMonthInterest === 'function') {
                LoansStore.computeAndStoreCurrentMonthInterest();
            }
            try { window.dispatchEvent(new CustomEvent('loans:history-updated', { detail: { person: person, month: monthKey, action: 'undo' } })); } catch (e) {}
            lastPaymentData = null;
            saveUndoData();
            renderTable(viewingOffset);
            closeModal();
        } catch (e) {
            console.error('Undo failed', e);
            await showConfirmation('Could not undo payment');
        }
    });

    modalSave.addEventListener('click', function () {
        if (!activePersonForModal) return closeModal();
        const paidOn = paymentDateInput.value || new Date().toISOString().split('T')[0];

        const interestAmount = parseFloat(paymentInterestInput.value) || 0;

        const groups = buildGroupsForMonth(activeModalMonthOffset != null ? activeModalMonthOffset : viewingOffset);
        const group = groups[activePersonForModal];
        if (!group) return closeModal();

        // Record for the selected month
        const monthKey = getMonthKeyForOffset(activeModalMonthOffset != null ? activeModalMonthOffset : viewingOffset);

        // Save current history state for undo before making changes
        const historyBefore = JSON.parse(JSON.stringify(LoansStore.getInterestHistory() || []));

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
            } else {
                LoansStore.recordMonthlyInterestPayment(it.loan.id, monthKey, share, paidOn);
            }
        });

        // Store undo data (only for new payments, not edits)
        if (!isEditMode) {
            lastPaymentData = {
                person: activePersonForModal,
                monthKey: monthKey,
                historyBefore: historyBefore,
                loans: group.loans
            };
            saveUndoData();
        }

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
        renderTable(viewingOffset);
        closeModal();
    });

    function formatMonthHeading(offset = viewingOffset) {
        const el = document.getElementById('current-month-interest-heading');
        if (!el) return;
        // show previous (completed) month in heading
        const now = new Date();
        const target = new Date(now.getFullYear(), now.getMonth() + offset);
        const month = target.toLocaleString('en-US', { month: 'long' });
        const yearShort = String(target.getFullYear()).slice(-2);
        el.textContent = `${month}-${yearShort} Interest`;
    }

    function init() {
        formatMonthHeading(viewingOffset);
        renderTable(viewingOffset);
        renderMonthPanels();
        // Initialize active panel according to viewingOffset
        selectMonth(viewingOffset);
        // Attach table sorting handlers (safe to call now)
        attachTableSortHandlers();
        LoansStore.listenToStorageChanges(() => {
            renderTable(viewingOffset);
            renderMonthPanels();
        });
        document.addEventListener('DOMContentLoaded', () => {
            renderTable(viewingOffset);
            renderMonthPanels();
            attachTableSortHandlers();
        });
    }

    // Initialize
    init();
})();
