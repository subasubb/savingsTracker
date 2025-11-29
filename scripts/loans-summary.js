;(function(){
    const tbody = document.querySelector('#loan-summary-table tbody');
    if (!tbody) return;

    function formatCurr(v){ return (Number(v)||0).toLocaleString('en-IN',{maximumFractionDigits:2}); }

    function render(){
        const loans = LoansStore.getLoans();
        if (!loans || loans.length===0) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="5">No loans available.</td></tr>';
            return;
        }

        const byPerson = {};
        // Build closed sums map so we can compute remaining per loan accurately
        const allClosed = LoansStore.getClosedLoans() || [];
        const closedSumMap = allClosed.reduce((map, c) => { map[c.loanId] = (map[c.loanId] || 0) + (Number(c.closedAmount) || 0); return map; }, {});

        loans.forEach(l => {
            const p = l.person || 'Unknown';
            if (!byPerson[p]) byPerson[p] = { totalActive:0, totalInterest:0, count:0 };
            // Determine remaining amount for this loan after any closed entries
            const closedForLoan = closedSumMap[l.id] || 0;
            const baseAmount = Number(l.amount || 0);
            const remaining = Math.max(0, baseAmount - closedForLoan);
            // Only include remaining if loan not marked fully closed (be tolerant of string values)
            const paidVal = l.closed;
            const isPaid = (paidVal === true || paidVal === 'true' || paidVal === '1' || paidVal === 1);
            if (!isPaid && remaining > 0) {
                byPerson[p].totalActive += remaining;
                byPerson[p].totalInterest += remaining * (Number(l.interestPercent || 0) / 100);
            }
            byPerson[p].count++;
        });

        // compute totals across all persons
        const totalLoansAll = Object.keys(byPerson).reduce((s, k) => s + (Number(byPerson[k].totalActive) || 0), 0);
        const totalInterestAll = Object.keys(byPerson).reduce((s, k) => s + (Number(byPerson[k].totalInterest) || 0), 0);

        // render per-person rows
        const rows = Object.keys(byPerson).sort().map((p, i) => {
            const info = byPerson[p];
            // subtract closed amounts/interest for this person
            const closedEntries = LoansStore.getClosedLoansByPerson(p) || [];
            const closedAmountSum = closedEntries.reduce((s, c) => s + (Number(c.closedAmount) || 0), 0);
            const closedInterestSum = closedEntries.reduce((s, c) => s + (Number(c.interestAmount) || 0), 0);
            const activeAdjusted = Math.max(0, Number(info.totalActive));
            const interestAdjusted = Number(info.totalInterest || 0);
            return `
                <tr>
                    <td>${i+1}</td>
                    <td>${p}</td>
                    <td style="text-align:center;">${formatCurr(activeAdjusted)}</td>
                    <td style="text-align:center;">${formatCurr(interestAdjusted)}</td>
                    <td style="text-align:center;"><a class="link-button" href="loans-person.html?person=${encodeURIComponent(p)}">View</a></td>
                </tr>`;
        }).join('');

        tbody.innerHTML = rows;

        // Render totals-summary similar to PO totals-summary box if present
        const totalsBox = document.getElementById('totals-summary');
        if (totalsBox) {
            totalsBox.innerHTML = `
                <span><b>Total Loan (Active)</b> ${formatCurr(totalLoansAll)}</span>
                <span><b>Total Interest</b> ${formatCurr(totalInterestAll)}</span>
            `;
        }
    }

    render();
    LoansStore.listenToStorageChanges(render);
})();
