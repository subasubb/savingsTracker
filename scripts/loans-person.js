    // Helper to recalculate interest in modal for a given amount
    function recalcInterestForAmount(loan, amount, dateStr) {
        if (!loan || !amount) return 0;
        const closeDate = dateStr || (closeDateInput && closeDateInput.value) || new Date().toISOString().split('T')[0];
        const monthStart = new Date(closeDate.slice(0,7) + '-01');
        const closeDateObj = new Date(closeDate);
        const start = new Date(Math.max(new Date(loan.loanDate), monthStart));
        if (closeDateObj < start) return 0;
        const daysHeld = Math.ceil((closeDateObj - start) / (1000 * 60 * 60 * 24)) + 1;
        const dailyRate = (parseFloat(loan.interestPercent) || 0) / 30;
        const proratedInterest = (parseFloat(amount) || 0) * dailyRate * daysHeld / 100;
        return Math.max(0, proratedInterest);
    }
    // ...existing code... (DOM-dependent listeners are attached inside module)
;(function(){
    // Single consolidated person loans module with proper focus/aria handling
    function qs(name){
        const params = new URLSearchParams(window.location.search);
        return params.get(name);
    }

    const person = qs('person') || '';
    const nameEl = document.getElementById('person-name');
    const tbody = document.querySelector('#person-loans-table tbody');
    const personSummaryAmountEl = document.getElementById('active-loan-amount');
    const personSummaryInterestEl = document.getElementById('active-interest-amount');
    const closedTableBody = document.querySelector('#closed-loans-table tbody');
    const closedTotalEl = document.getElementById('closed-total');
    const closedInterestTotalEl = document.getElementById('closed-interest-total');
    const historyList = document.getElementById('history-list');
    const modal = document.getElementById('close-loan-modal');
    const closeDateInput = document.getElementById('close-date');
    const interestInput = document.getElementById('close-interest');
    const interestPaidBtn = document.getElementById('interest-paid-btn');
    const monthDisplay = document.getElementById('interest-month-display');
    const closeCancel = document.getElementById('close-cancel');
    const closeSave = document.getElementById('close-save');
    let activeLoanId = null;
    let lastOpener = null;
    let isInterestPaid = false;
    let currentMonth = null;

    function formatDateLocal(v){ 
        if(!v) return '-'; 
        try{ 
            const date = new Date(v);
            const day = String(date.getDate()).padStart(2, '0');
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const year = date.getFullYear();
            return `${day}-${month}-${year}`;
        }catch(e){return v;} 
    }
    
    // Calculate prorated interest based on days held
    function calculateProratedInterest(loan, closeDate){
        // Legacy full-period calculation (kept for reference) - compute total interest from loan start to close
        const loanDate = new Date(loan.loanDate);
        const closeDateObj = new Date(closeDate);
        const daysHeld = Math.ceil((closeDateObj - loanDate) / (1000 * 60 * 60 * 24)) + 1;
        const dailyRate = (parseFloat(loan.interestPercent) || 0) / 30;
        const proratedInterest = (parseFloat(loan.amount) || 0) * dailyRate * daysHeld / 100;
        return Math.max(0, proratedInterest);
    }

    // Calculate prorated interest for the month that contains `dateStr`.
    // This computes interest for the days the loan was active within that month only.
    function calculateProratedInterestForMonth(loan, dateStr){
        if (!loan || !loan.loanDate) return 0;
        const loanDate = new Date(loan.loanDate);
        const closeDate = new Date(dateStr);
        // Month window
        const monthStart = new Date(closeDate.getFullYear(), closeDate.getMonth(), 1);
        // use closeDate as the end (inclusive)
        const start = loanDate > monthStart ? loanDate : monthStart;
        if (closeDate < start) return 0;
        const daysHeld = Math.ceil((closeDate - start) / (1000 * 60 * 60 * 24)) + 1;
        const dailyRate = (parseFloat(loan.interestPercent) || 0) / 30;
        const proratedInterest = (parseFloat(loan.amount) || 0) * dailyRate * daysHeld / 100;
        return Math.max(0, proratedInterest);
    }

    // Validate modal inputs and enable/disable save button accordingly
    function updateModalValidation() {
        const closeAmountEl = document.getElementById('close-amount');
        const amt = closeAmountEl ? (parseFloat(String(closeAmountEl.value).replace(/,/g,'')) || 0) : 0;
        const paidOn = closeDateInput.value;
        const loan = activeLoanId ? LoansStore.getLoanById(activeLoanId) : null;
        let remaining = 0;
        if (loan) {
            const closedForThisLoan = (LoansStore.getClosedLoans() || []).filter(c => c.loanId === loan.id).reduce((s,c) => s + (Number(c.closedAmount)||0), 0);
            remaining = Math.max(0, (Number(loan.amount)||0) - closedForThisLoan);
        }
        // Basic checks: loan selected, paidOn present, amt > 0 and <= remaining, interest confirmed
        const valid = !!loan && !!paidOn && amt > 0 && amt <= remaining && isInterestPaid;
        closeSave.disabled = !valid;
        closeSave.style.opacity = valid ? '1' : '0.5';
        return { valid, amt, remaining, paidOn, loan };
    }

    let modalMode = 'record'; // 'record' or 'close'

    function openModal(opener, mode){
        lastOpener = opener || null;
        modalMode = mode || 'record';
        isInterestPaid = false;
        interestPaidBtn.textContent = 'Mark Paid';
        interestPaidBtn.classList.remove('paid-confirmed');
        // In 'record' mode interest is readonly; in 'close' mode it is editable
        interestInput.readOnly = modalMode !== 'close';
        interestInput.style.opacity = modalMode === 'close' ? '1' : '0.6';
        // loan amount field editable only in close mode
        const closeAmountEl = document.getElementById('close-amount');
        if (closeAmountEl) {
            closeAmountEl.readOnly = modalMode !== 'close';
            closeAmountEl.style.opacity = modalMode === 'close' ? '1' : '0.6';
        }
        closeSave.disabled = true;
        closeSave.style.opacity = '0.5';
        // Set current month display - show PREVIOUS month since that's what we're recording interest for
        const now = new Date();
        currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        if (monthDisplay) {
            // Show previous month
            const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1);
            const monthName = prevMonthDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
            monthDisplay.textContent = monthName;
        }
        // Update modal title/button text depending on mode
        const titleEl = modal.querySelector('h3');
        if (titleEl) titleEl.textContent = modalMode === 'close' ? 'Close Loan' : 'Record Monthly Interest Payment';
        closeSave.textContent = modalMode === 'close' ? 'Close Loan' : 'Record Payment';

        // make modal visible and focus first control
        modal.style.display = 'flex';
        // Prevent interaction with main content using inert (accessible alternative to aria-hidden)
        const main = document.querySelector('main');
        if (main) main.inert = true;
        // focus the date input
        setTimeout(() => { closeDateInput.focus(); }, 50);
    }

    function closeModal(){
        // before hiding, move focus back to opener (if any)
        if (lastOpener && typeof lastOpener.focus === 'function') lastOpener.focus();
        modal.style.display = 'none';
        const main = document.querySelector('main');
        if (main) main.inert = false;
        activeLoanId = null;
        lastOpener = null;
        isInterestPaid = false;
    }


    function render(){
        if (nameEl) nameEl.textContent = person || 'Unknown';
        const loans = LoansStore.getLoansByPerson(person) || [];
        if (!loans.length){
            tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No loans for this person.</td></tr>';
            historyList.textContent = 'No payments recorded.';
            return;
        }

        // Compute totals and closed sums
        const activeLoansTable = loans.filter(l => !(l.closed === true || l.closed === 'true' || l.closed === 1));
        const activeLoanAmount = activeLoansTable.reduce((s,l) => s + (Number(l.amount)||0), 0);

        // Get closed entries for this person (used to compute remaining per-loan amounts)
        const closedEntries = LoansStore.getClosedLoansByPerson(person) || [];
        const closedAmountSum = closedEntries.reduce((s, c) => s + (Number(c.closedAmount) || 0), 0);
        const closedInterestSum = closedEntries.reduce((s, c) => s + (Number(c.interestAmount) || 0), 0);

        // Build a closed-sum map for per-loan remaining calculations (single source)
        const allClosedEntries = LoansStore.getClosedLoans() || [];
        const closedSumMap = allClosedEntries.reduce((map, c) => {
            map[c.loanId] = (map[c.loanId] || 0) + (Number(c.closedAmount) || 0);
            return map;
        }, {});

        // Compute total interest for active loans as sum of (remaining_amount * interestPercent / 100)
        const totalActiveInterest = activeLoansTable.reduce((sum, l) => {
            const closedForLoan = closedSumMap[l.id] || 0;
            const remaining = Math.max(0, (Number(l.amount) || 0) - closedForLoan);
            const perLoanInterest = remaining * (Number(l.interestPercent) || 0) / 100;
            return sum + perLoanInterest;
        }, 0);

        // Update top summary
        if (personSummaryAmountEl) personSummaryAmountEl.textContent = activeLoanAmount == 0 ? 0 : Number(activeLoanAmount - closedAmountSum).toLocaleString('en-IN', { maximumFractionDigits: 2 });
        if (personSummaryInterestEl) personSummaryInterestEl.textContent = activeLoanAmount == 0 ? 0 : Number(totalActiveInterest).toLocaleString('en-IN', { maximumFractionDigits: 2 });

        // closedSumMap already available above

        // Render all loans; for each loan compute remaining amount (amount - closedSum)
        const rows = loans.map((l, i) => {
            const closedForLoan = closedSumMap[l.id] || 0;
            const remaining = Math.max(0, (Number(l.amount) || 0) - closedForLoan);
            const isFullyClosed = remaining <= 0 || l.closed === true || l.closed === 'true';
            const actionHtml = isFullyClosed ? `<button class="danger-btn" disabled style="opacity:1;">Closed</button>` : `<button class="primary-btn loan-close-btn" data-loan-id="${l.id}">Close</button>`;
            return `
                <tr>
                    <td style="text-align:center">${i+1}</td>
                    <td style="text-align:center">${Number(l.amount||0).toLocaleString('en-IN',{maximumFractionDigits:2})}</td>
                    <td style="text-align:center">${Number(l.interestPercent||0).toFixed(2)}</td>
                    <td style="text-align:center">${Number(l.interest||0).toLocaleString('en-IN',{maximumFractionDigits:2})}</td>
                    <td style="text-align:center">${formatDateLocal(l.loanDate)}</td>
                    <td style="text-align:center"><span class="status-${l.hasDocument === 'Yes' ? 'active' : 'inactive'}">${l.hasDocument}</span></td>
                    <td>${l.documentDetails || '-'}</td>
                    <td>${l.remarks || '-'}</td>
                </tr>`;
        }).join('');

        tbody.innerHTML = rows;

        // Attach click handlers for per-loan close buttons
        document.querySelectorAll('.loan-close-btn').forEach(btn => {
            btn.addEventListener('click', function(e){
                const loanId = this.getAttribute('data-loan-id');
                const loan = LoansStore.getLoanById(loanId);
                if (!loan) return showNotify('Loan not found', 'error');
                activeLoanId = loanId;
                // default date
                closeDateInput.value = new Date().toISOString().split('T')[0];
                // compute remaining for this loan
                const closedForThisLoan = allClosedEntries.filter(c => c.loanId === loanId).reduce((s,c) => s + (Number(c.closedAmount)||0), 0);
                const remainingAmount = Math.max(0, (Number(loan.amount)||0) - closedForThisLoan);
                const closeAmountEl = document.getElementById('close-amount');
                if (closeAmountEl) {
                    closeAmountEl.value = remainingAmount || 0;
                    closeAmountEl.readOnly = false;
                    closeAmountEl.style.opacity = '1';
                    // ensure blur handler attached only once (remove previous listeners by cloning)
                    const newEl = closeAmountEl.cloneNode(true);
                    closeAmountEl.parentNode.replaceChild(newEl, closeAmountEl);
                    newEl.addEventListener('blur', function() {
                        if (!activeLoanId) return;
                        const l = LoansStore.getLoanById(activeLoanId);
                        if (!l) return;
                        const newAmount = parseFloat(newEl.value) || 0;
                        const newInterest = recalcInterestForAmount(l, newAmount, closeDateInput.value);
                        interestInput.value = Math.round(newInterest).toLocaleString('en-IN', {maximumFractionDigits:2});
                        updateModalValidation();
                    });
                }
                // set interest field based on remaining
                const proratedInterest = recalcInterestForAmount(loan, remainingAmount, closeDateInput.value);
                interestInput.value = Math.round(proratedInterest).toLocaleString('en-IN', {maximumFractionDigits:2});
                // reset interest-paid state
                isInterestPaid = false;
                interestPaidBtn.textContent = 'Mark Paid';
                interestPaidBtn.classList.remove('paid-confirmed');
                closeSave.disabled = true; closeSave.style.opacity = '0.5';
                openModal(btn, 'close');
                updateModalValidation();
            });
        });

        // No custom tfoot: handled in HTML, only Close button present

        // Wire up Close/Closed button in top card. If there are active loans show actionable 'Close',
        // otherwise show disabled 'Closed'. When actionable, open modal for first active loan.
        const closeAllBtn = document.getElementById('close-all-btn');
        if (closeAllBtn) {
            if (!activeLoansTable || activeLoansTable.length === 0) {
                closeAllBtn.textContent = 'Closed';
                closeAllBtn.className = 'danger-btn';
                closeAllBtn.disabled = true;
                closeAllBtn.style.opacity = '1';
                closeAllBtn.onclick = null;
            } else {
                closeAllBtn.textContent = 'Close';
                closeAllBtn.className = 'primary-btn';
                closeAllBtn.disabled = false;
                closeAllBtn.style.opacity = '1';
                closeAllBtn.onclick = function() {
                    // default to first active loan
                    const firstLoan = activeLoansTable[0];
                    if (!firstLoan) return;
                    activeLoanId = firstLoan.id;
                    // set default date to today
                    closeDateInput.value = new Date().toISOString().split('T')[0];

                    // compute remaining (active) amount for this loan by subtracting any closed entries for this loan
                    const allClosed = LoansStore.getClosedLoans() || [];
                    const closedForThisLoan = allClosed.filter(c => c.loanId === firstLoan.id);
                    const closedSumForLoan = closedForThisLoan.reduce((s,c) => s + (Number(c.closedAmount) || 0), 0);
                    const remainingAmount = Math.max(0, (Number(firstLoan.amount) || 0) - closedSumForLoan);

                    // Calculate interest based on the remaining (active) amount using recalcInterestForAmount helper
                    const proratedInterest = recalcInterestForAmount(firstLoan, remainingAmount, closeDateInput.value);
                    interestInput.value = Math.round(proratedInterest).toLocaleString('en-IN', {maximumFractionDigits:2});
                    const closeAmountEl = document.getElementById('close-amount');
                    if (closeAmountEl) {
                        // default close amount input should show the active remaining amount (user can edit)
                        closeAmountEl.value = remainingAmount || 0;
                        closeAmountEl.readOnly = false;
                        closeAmountEl.style.opacity = '1';

                        // attach blur listener for amount to recalc interest (ensure listener attached only once)
                        const newEl = closeAmountEl.cloneNode(true);
                        closeAmountEl.parentNode.replaceChild(newEl, closeAmountEl);
                        newEl.addEventListener('blur', function() {
                            if (!activeLoanId) return;
                            const loan = LoansStore.getLoanById(activeLoanId);
                            if (!loan) return;
                            const newAmount = parseFloat(newEl.value) || 0;
                            // recalc interest based on the active amount entered by user
                            const newInterest = recalcInterestForAmount(loan, newAmount, closeDateInput.value);
                            interestInput.value = Math.round(newInterest).toLocaleString('en-IN', {maximumFractionDigits:2});
                            updateModalValidation();
                        });
                    }

                    updateModalValidation();
                    openModal(closeAllBtn, 'close');
                };
            }
        }

        // payment history: aggregate monthly interest payments (one entry per month summing across loans)
        const paymentsMap = new Map();
        const history = LoansStore.getInterestHistory() || [];
        // Build a set of loan ids for this person to filter history
        const loanIds = new Set(loans.map(l => l.id));
        history.forEach(p => {
            if (!p || !p.month) return;
            if (!loanIds.has(p.loanId)) return; // only include payments for this person's loans
            const key = p.month;
            const existing = paymentsMap.get(key) || { month: key, interest: 0, paidOn: null };
            existing.interest += Number(p.interestAmount || 0);
            if (p.paidOn) {
                if (!existing.paidOn || new Date(p.paidOn) > new Date(existing.paidOn)) {
                    existing.paidOn = p.paidOn;
                }
            }
            paymentsMap.set(key, existing);
        });

        const aggregated = Array.from(paymentsMap.values());
        if (aggregated.length === 0) {
            historyList.textContent = 'No monthly interest payments recorded.';
        } else {
            aggregated.sort((a,b) => b.month.localeCompare(a.month));
            // compute total interest paid across displayed months
            const totalPaid = aggregated.reduce((s, mp) => s + (Number(mp.interest) || 0), 0);
            historyList.innerHTML = '<div class="responsive-table"><table><thead><tr><th>#</th><th>Month</th><th>Paid On</th><th>Interest Paid</th></tr></thead><tbody>' +
                aggregated.map((mp, idx) => {
                    const monthDate = new Date(mp.month + '-01');
                    const monthName = monthDate.toLocaleString('en-US', { month: 'short', year: 'numeric' });
                    return `<tr><td style="text-align:center">${idx+1}</td><td style="text-align:center">${monthName}</td><td style="text-align:center">${formatDateLocal(mp.paidOn)}</td><td style="text-align:center">${Number(mp.interest||0).toLocaleString('en-IN',{maximumFractionDigits:2})}</td></tr>`;
                }).join('') +
                `</tbody><tfoot><tr><th colspan="3" style="text-align:right">Total Interest Paid</th><th style="text-align:center">₹ ${Number(totalPaid).toLocaleString('en-IN',{maximumFractionDigits:2})}</th></tr></tfoot></table></div>`;
        }

        // Render closed loans table and totals
        if (closedTableBody) {
            closedTableBody.innerHTML = '';
            if (closedEntries.length === 0) {
                closedTableBody.innerHTML = '<tr class="empty-row"><td colspan="4">No closed/partial closure records.</td></tr>';
            } else {
                closedEntries.sort((a,b)=> b.closedOn.localeCompare(a.closedOn));
                closedEntries.forEach((c, idx) => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `<td style="text-align:center">${idx+1}</td><td style="text-align:center">₹ ${Number(c.closedAmount||0).toLocaleString('en-IN',{maximumFractionDigits:2})}</td><td style="text-align:center">₹ ${Number(c.interestAmount||0).toLocaleString('en-IN',{maximumFractionDigits:2})}</td><td style="text-align:center">${formatDateLocal(c.closedOn)}</td>`;
                    closedTableBody.appendChild(tr);
                });
            }
            if (closedTotalEl) closedTotalEl.textContent = Number(closedAmountSum).toLocaleString('en-IN',{maximumFractionDigits:2});
            if (closedInterestTotalEl) closedInterestTotalEl.textContent = Number(closedInterestSum).toLocaleString('en-IN',{maximumFractionDigits:2});
        }
    }

    // close modal handlers
    closeCancel.addEventListener('click', ()=>{ closeModal(); });

    // Mark interest paid button
    interestPaidBtn.addEventListener('click', ()=>{
        isInterestPaid = !isInterestPaid;
        if (isInterestPaid) {
            interestPaidBtn.textContent = 'Interest Confirmed ✓';
            interestPaidBtn.classList.add('paid-confirmed');
            interestInput.readOnly = true;
            interestInput.style.opacity = '0.6';
            closeSave.disabled = false;
            closeSave.style.opacity = '1';
        } else {
            interestPaidBtn.textContent = 'Mark Paid';
            interestPaidBtn.classList.remove('paid-confirmed');
            closeSave.disabled = true;
            closeSave.style.opacity = '0.5';
        }
        updateModalValidation();
    });

    // Update interest when close date changes
    closeDateInput.addEventListener('change', ()=>{
        if (!isInterestPaid && activeLoanId) {
            const loan = LoansStore.getLoanById(activeLoanId);
            if (loan) {
                if (modalMode === 'close') {
                    // compute remaining active amount for this loan and recalc interest for that amount
                    const allClosed = LoansStore.getClosedLoans() || [];
                    const closedForThisLoan = allClosed.filter(c => c.loanId === activeLoanId);
                    const closedSumForLoan = closedForThisLoan.reduce((s,c) => s + (Number(c.closedAmount) || 0), 0);
                    const remainingAmount = Math.max(0, (Number(loan.amount) || 0) - closedSumForLoan);
                    const proratedInterest = recalcInterestForAmount(loan, remainingAmount, closeDateInput.value);
                    interestInput.value = proratedInterest.toLocaleString('en-IN', {maximumFractionDigits:2});
                } else {
                    const proratedInterest = calculateProratedInterest(loan, closeDateInput.value);
                    interestInput.value = proratedInterest.toLocaleString('en-IN', {maximumFractionDigits:2});
                }
                updateModalValidation();
            }
        }
    });

    closeSave.addEventListener('click', ()=>{
        const { valid, amt, remaining, paidOn, loan } = updateModalValidation();
        if (!loan) { showNotify('No loan selected', 'error'); return; }
        if (!paidOn) { showNotify('Please choose a date', 'error'); return; }
        if (amt <= 0) { showNotify('Please enter a valid close amount', 'error'); return; }
        if (amt > remaining) { showNotify('Close amount exceeds remaining active amount', 'error'); return; }
        if (!isInterestPaid) { showNotify('Please confirm interest payment before saving', 'error'); return; }
        const paidOnFinal = paidOn || closeDateInput.value || new Date().toISOString().split('T')[0];
        const interestAmount = parseFloat(interestInput.value.replace(/,/g, '')) || 0;
        // Determine monthKey based on the paidOn date - record for PREVIOUS month
        let monthKey = currentMonth;
        if (paidOnFinal && paidOnFinal.length >= 7) {
            const [year, month] = paidOnFinal.substring(0,7).split('-').map(Number);
            const paidDate = new Date(year, month - 1, 1);
            // Go back one month from the paid date
            paidDate.setMonth(paidDate.getMonth() - 1);
            monthKey = `${paidDate.getFullYear()}-${String(paidDate.getMonth() + 1).padStart(2, '0')}`;
        }
        if (modalMode === 'record') {
            LoansStore.recordMonthlyInterestPayment(activeLoanId, monthKey, interestAmount, paidOnFinal, 'payment');
            // update UI on this page
            closeModal();
            render();
            return;
        }

        if (modalMode === 'close') {
            // Save monthly payment for the PREVIOUS month and record a 'close' action in history
            LoansStore.recordMonthlyInterestPayment(activeLoanId, monthKey, interestAmount, paidOnFinal, 'close');

            // Do NOT mutate original loan entry. Instead only persist a closed_loans record
            let closedAmount = 0;
            try {
                const closeAmountEl = document.getElementById('close-amount');
                closedAmount = closeAmountEl ? (parseFloat(String(closeAmountEl.value).replace(/,/g,'')) || 0) : 0;
                LoansStore.addClosedLoan({ loanId: activeLoanId, person: person, closedAmount: closedAmount, closedOn: paidOnFinal, interestAmount: interestAmount });
            } catch (e) { console.warn('Could not persist closed loan record', e); }

            if(remaining == closedAmount) {
                // Mark loan as fully closed only if entire remaining amount is closed
                LoansStore.updateLoan(activeLoanId, {closed: true, closedOn: paidOnFinal});
            }
            // Close modal, refresh UI (history and closed table). Do not update loan rows.
            closeModal();

            if(remaining == closedAmount) {
                showPopup(`<strong>Loan closed fully.</strong>`, 'Loan Closed');
            } else {
                showPopup(`<strong>Loan closed Partially.</strong>`, 'Partial Closure Recorded');
         
            }

            render();
            return;
        }
    });

    // Simple flash/notify utility (keeps parity with savings index notify style)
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
        // Prevent duplicate messages with identical text (simple dedupe)
        const existing = Array.from(notifyContainer.children).find(n => n.textContent && n.textContent.indexOf(message) !== -1);
        if (existing) {
            // bump visibility timer by removing and re-adding
            existing.remove();
        }
        const el = document.createElement('div');
        el.className = 'notify';
        el.innerHTML = `${message}<button type="button" class="notify-close" aria-label="Close">&times;</button>`;
        const btn = el.querySelector('.notify-close');
        btn.onclick = () => el.remove();
        notifyContainer.appendChild(el);
        setTimeout(()=>{ if (el.isConnected) el.remove(); }, 6000);
    }

    // Simple centered popup for important messages (modal-like)
    function showPopup(message, title) {
        // Create overlay
        const overlay = document.createElement('div');
        overlay.style.position = 'fixed';
        overlay.style.left = '0';
        overlay.style.top = '0';
        overlay.style.right = '0';
        overlay.style.bottom = '0';
        overlay.style.background = 'rgba(0,0,0,0.5)';
        overlay.style.display = 'flex';
        overlay.style.alignItems = 'center';
        overlay.style.justifyContent = 'center';
        overlay.style.zIndex = 9999;

        const box = document.createElement('div');
        box.style.background = 'var(--bg, #fff)';
        box.style.color = 'var(--fg, #000)';
        box.style.padding = '1.2rem';
        box.style.borderRadius = '8px';
        box.style.maxWidth = '480px';
        box.style.width = '90%';
        box.style.boxShadow = '0 8px 24px rgba(0,0,0,0.2)';

        if (title) {
            const h = document.createElement('h3');
            h.textContent = title;
            h.style.marginTop = '0';
            box.appendChild(h);
        }

        const p = document.createElement('div');
        p.innerHTML = message;
        p.style.margin = '0.6rem 0 1rem 0';
        box.appendChild(p);

        const ok = document.createElement('button');
        ok.textContent = 'OK';
        ok.className = 'primary-btn';
        ok.style.marginLeft = 'auto';
        ok.onclick = () => { overlay.remove(); };
        box.appendChild(ok);

        overlay.appendChild(box);
        document.body.appendChild(overlay);
    }

    // close modal on overlay click
    modal.addEventListener('click', function(e){ if (e.target === modal) { closeModal(); } });

    // close on ESC key when modal open
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && modal.style.display === 'flex') { closeModal(); } });

    // init
    render();
    LoansStore.listenToStorageChanges(render);
})();
