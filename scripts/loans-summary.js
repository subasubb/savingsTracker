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
        loans.forEach(l => {
            const p = l.person || 'Unknown';
            if (!byPerson[p]) byPerson[p] = { totalActive:0, totalInterest:0, count:0 };
            // active if not paid - be tolerant of string values like 'true'/'1'
            const paidVal = l.closed;
            const isPaid = (paidVal === true || paidVal === 'true' || paidVal === '1' || paidVal === 1);
            if (!isPaid) byPerson[p].totalActive += Number(l.amount||0);    
            byPerson[p].interestPercent = l.interestPercent || 0;
            byPerson[p].count++;
        });

        const rows = Object.keys(byPerson).sort().map((p, i) => {
            const info = byPerson[p];
            // subtract closed amounts/interest for this person
            const closedEntries = LoansStore.getClosedLoansByPerson(p) || [];
            const closedAmountSum = closedEntries.reduce((s, c) => s + (Number(c.closedAmount) || 0), 0);
            const closedInterestSum = closedEntries.reduce((s, c) => s + (Number(c.interestAmount) || 0), 0);
            const activeAdjusted = Math.max(0, Number(info.totalActive) - closedAmountSum);
            const interestAdjusted = info.interestPercent * activeAdjusted / 100;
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
    }

    render();
    LoansStore.listenToStorageChanges(render);
})();
