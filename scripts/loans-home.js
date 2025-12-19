; (function () {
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
        for (let i = 0; i < loans.length; i++) {
            const loan = loans[i];
            // Only include loans that originated in or before the previous month
            // This ensures Aug 10 loan shows interest starting Sep (not Aug)
            if (!loan.loanDate) continue;
            const loanDate = new Date(loan.loanDate);
            const loanMonthKey = `${loanDate.getFullYear()}-${String(loanDate.getMonth() + 1).padStart(2, '0')}`;
            if (loanMonthKey > monthKey) continue;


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

            const person = loan.person || 'Unknown';
            if (!groups[person]) groups[person] = { interestSum: 0, unpaidSum: 0, loans: [] };

            // Determine interest value for this month (prorated similar to prev logic)
            const amount = Number(loan.amount || 0);
            const monthlyInterest = Number(loan.interest) || ((Number(loan.interestPercent) || 0) * amount / 100);
            const daysInMonth = monthEnd.getDate();
            const heldStart = loanStart < monthStart ? monthStart : loanStart;
            const daysHeld = Math.max(0, Math.ceil((monthEnd - heldStart) / (1000 * 60 * 60 * 24)) + 1);
            let interestVal = 0;
            if (heldStart <= monthEnd) {
                interestVal = Math.round((monthlyInterest * (daysHeld / daysInMonth) + Number.EPSILON) * 100) / 100;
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

    function showPrevMonthUnpaidBanner() {
        // Convenience wrapper for showing unpaid banner for the immediately previous month
        showPrevMonthUnpaidBannerForOffset(-1);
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
        const banner = document.getElementById('unpaid-interest-alert');
        if (prevPanel) prevPanel.classList.toggle('active', viewingOffset < 0);
        if (nextPanel) nextPanel.classList.toggle('active', viewingOffset > 0);
        renderMonthPanels();
        // Show banner for previous months only
        if (banner) {
            if (viewingOffset < 0) {
                // show specific unpaid details for the selected previous month
                showPrevMonthUnpaidBannerForOffset(viewingOffset);
            } else {
                banner.style.display = 'none';
            }
        }
    }

    function showPrevMonthUnpaidBannerForOffset(offset) {
        const monthKey = getMonthKeyForOffset(offset);
        const groups = buildGroupsForMonth(offset);
        const unpaidPeople = Object.keys(groups).filter(p => (groups[p].unpaidSum || 0) > 0);
        const banner = document.getElementById('unpaid-interest-alert');
        const msgEl = document.getElementById('unpaid-interest-message');
        if (!banner || !msgEl) return;
        if (unpaidPeople.length === 0) {
            msgEl.textContent = `All interest payments were made for ${formatMonthLabel(monthKey)}.`;
            banner.style.display = 'block';
            return;
        }
        const parts = unpaidPeople.map(p => `${p}: ₹${formatCurrencyINRNoDecimals(groups[p].unpaidSum)}`);
        msgEl.textContent = `Unpaid for ${formatMonthLabel(monthKey)} — ${parts.join('; ')}`;
        banner.style.display = 'block';
    }

    let activePersonForModal = null;
    let isEditMode = false;
    // current viewing offset: -1 = previous month (default), 0 = current, +1 = next
    let viewingOffset = -1;
    // store offset associated with modal when opened
    let activeModalMonthOffset = null;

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
        const persons = Array.from(new Set(loansWithUnpaid.map(l => l.person))).slice(0, 4);
        ensureNotifyContainer();
        persons.forEach(personName => {
            const related = loansWithUnpaid.filter(l => l.person === personName);
            const months = new Set();
            const now = new Date();
            const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            related.forEach(loan => {
                // Only include unpaid months that are before the current month (we don't alert for the current month)
                LoansStore.getUnpaidInterestMonths(loan.id).forEach(m => { if (m < currentMonth) months.add(m); });
            });
            const monthsArray = Array.from(months).sort().slice(0, 3);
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
    function ensureNotifyContainer() {
        let notifyContainer = document.getElementById('notify-container');
        if (!notifyContainer) {
            notifyContainer = document.createElement('div');
            notifyContainer.id = 'notify-container';
            notifyContainer.className = 'notify-container';
            document.body.appendChild(notifyContainer);
        }
        return notifyContainer;
    }

    function showNotify(message, type) {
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
        setTimeout(() => { if (el.isConnected) el.remove(); }, 7000);
    }

    function renderTable(offset = viewingOffset) {
        const groups = buildGroupsForMonth(offset);
        const persons = Object.keys(groups).sort();

        if (persons.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--color-muted);">No interest records for current month.</td></tr>';
            return;
        }

        let totalPaidSum = 0;
        let totalUnpaidSum = 0;
        tableBody.innerHTML = persons.map((person, idx) => {
            const g = groups[person];
            const monthKey = getMonthKeyForOffset(offset);
            const history = LoansStore.getInterestHistory() || [];
            const allPaid = g.loans.every(l => history.some(h => h.loanId === l.id && h.month === monthKey && h.action === 'payment'));
            const interest = formatCurrencyINRNoDecimals(g.interestSum);
            if (allPaid) totalPaidSum += Number((g.interestSum || 0));
            else totalUnpaidSum += Number((g.interestSum || 0));
            // Render a compact, colored status chip and set row class for subtle highlighting
            let statusHtml = '';
            let rowClass = '';
            if (allPaid) {
                statusHtml = `<span class="status-chip paid"><span class="dot"></span> Paid</span>`;
                rowClass = 'paid';
            } else {
                // classify unpaid as 'overdue' if viewing a previous month (offset < 0), else 'due'
                const isOverdue = (offset < 0);
                if (isOverdue) {
                    statusHtml = `<span class="status-chip overdue"><span class="dot"></span> Overdue</span>`;
                    rowClass = 'overdue';
                } else {
                    statusHtml = `<span class="status-chip due"><span class="dot"></span> Due</span>`;
                    rowClass = 'due';
                }
            }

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
                <tr class="${rowClass}">
                    <td style="text-align:center">${idx + 1}</td>
                    <td style="text-align:center">${person}</td>
                    <td style="text-align:center">${interest}</td>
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

    modalSave.addEventListener('click', function () {
        if (!activePersonForModal) return closeModal();
        const paidOn = paymentDateInput.value || new Date().toISOString().split('T')[0];

        const interestAmount = parseFloat(paymentInterestInput.value) || 0;

        const groups = buildGroupsForMonth(activeModalMonthOffset != null ? activeModalMonthOffset : viewingOffset);
        const group = groups[activePersonForModal];
        if (!group) return closeModal();

        // Record for the selected month
        const monthKey = getMonthKeyForOffset(activeModalMonthOffset != null ? activeModalMonthOffset : viewingOffset);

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
        renderUnpaidInterestAlert();
        renderTable(viewingOffset);
        renderMonthPanels();
        // Initialize active panel and banner according to viewingOffset
        selectMonth(viewingOffset);
        LoansStore.listenToStorageChanges(() => {
            renderUnpaidInterestAlert();
            renderTable(viewingOffset);
            renderMonthPanels();
        });
        document.addEventListener('DOMContentLoaded', () => {
            renderUnpaidInterestAlert();
            renderTable(viewingOffset);
            renderMonthPanels();
        });

        // Allow clicking the banner or the close button to dismiss
        const banner = document.getElementById('unpaid-interest-alert');
        if (banner) {
            banner.addEventListener('click', () => { banner.style.display = 'none'; });
            const btn = document.getElementById('unpaid-alert-close');
            if (btn) {
                btn.addEventListener('click', (ev) => { ev.stopPropagation(); banner.style.display = 'none'; });
            }
        }
    }

    // Initialize
    init();
})();
