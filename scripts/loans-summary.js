;(function(){
    const tbody = document.querySelector('#loan-summary-table tbody');
    const thead = document.querySelector('#loan-summary-table thead');
    if (!tbody || !thead) return;

    let sortState = { col: 0, dir: 1 }; // Default sort by status (0 = default sorting)

    function formatCurr(v){ return (Number(v)||0).toLocaleString('en-IN',{maximumFractionDigits:2}); }

    function render(){
        const loans = LoansStore.getLoans();
        if (!loans || loans.length===0) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No loans available.</td></tr>';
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
        let rows = Object.keys(byPerson).map((p, i) => {
            const info = byPerson[p];
            // subtract closed amounts/interest for this person
            const closedEntries = LoansStore.getClosedLoansByPerson(p) || [];
            const closedAmountSum = closedEntries.reduce((s, c) => s + (Number(c.closedAmount) || 0), 0);
            const closedInterestSum = closedEntries.reduce((s, c) => s + (Number(c.interestAmount) || 0), 0);
            const activeAdjusted = Math.max(0, Number(info.totalActive));
            const interestAdjusted = Number(info.totalInterest || 0);
            const status = activeAdjusted === 0 ? 'inactive' : 'active';
            return {
                name: p,
                totalActive: activeAdjusted,
                totalInterest: interestAdjusted,
                status: status,
                html: `
                <tr>
                    <td>${i+1}</td>
                    <td>${p}</td>
                    <td style="text-align:center;">${formatCurr(activeAdjusted)}</td>
                    <td style="text-align:center;">${formatCurr(interestAdjusted)}</td>
                    <td style="text-align:center;"><span class="status-chip ${status}">${status}</span></td>
                    <td style="text-align:center;"><a class="link-button" href="loans-person.html?person=${encodeURIComponent(p)}">View</a></td>
                </tr>`
            };
        });

        // Apply sorting
        if (sortState.col === 0) {
            // Default sorting: Active loans first, then by name within active loans
            rows.sort((a, b) => {
                // First priority: status (active before inactive)
                if (a.status !== b.status) {
                    return a.status === 'active' ? -1 : 1;
                }
                // Within same status, sort by name
                return a.name.localeCompare(b.name);
            });
        } else {
            // Column-based sorting
            rows.sort((a, b) => {
                let aVal, bVal;
                if (sortState.col === 1) { // Name
                    aVal = a.name;
                    bVal = b.name;
                    return sortState.dir * aVal.localeCompare(bVal);
                } else if (sortState.col === 2) { // Total Loan (Active)
                    aVal = a.totalActive;
                    bVal = b.totalActive;
                    return sortState.dir * (aVal - bVal);
                } else if (sortState.col === 3) { // Total Interest
                    aVal = a.totalInterest;
                    bVal = b.totalInterest;
                    return sortState.dir * (aVal - bVal);
                }
                return 0;
            });
        }

        // Rebuild table with sorted rows, updating S.No
        tbody.innerHTML = rows.map((row, idx) => {
            const tr = row.html;
            return tr.replace('<td>placeholder</td>', `<td>${idx + 1}</td>`).replace(/(<tr>.*?<td>)\d+(<\/td>)/, `$1${idx + 1}$2`);
        }).join('');

        // Re-generate with correct indices
        tbody.innerHTML = rows.map((row, idx) => {
            const link = `href="loans-person.html?person=${encodeURIComponent(row.name)}"`;
            return `
                <tr>
                    <td>${idx+1}</td>
                    <td>${row.name}</td>
                    <td style="text-align:center;">${formatCurr(row.totalActive)}</td>
                    <td style="text-align:center;">${formatCurr(row.totalInterest)}</td>
                    <td style="text-align:center;"><span class="status-chip ${row.status}">${row.status}</span></td>
                    <td style="text-align:center;"><a class="link-button" ${link}>View</a></td>
                </tr>`;
        }).join('');

        // Render totals-summary similar to PO totals-summary box if present
        const totalsBox = document.getElementById('totals-summary');
        if (totalsBox) {
            totalsBox.innerHTML = `
                <span><b>Total Loan (Active)</b> ${formatCurr(totalLoansAll)}</span>
                <span><b>Total Interest</b> ${formatCurr(totalInterestAll)}</span>
            `;
            initTotalsMasking(totalsBox);
        }

        // Update header styling
        updateHeaderStyling();
    }

    function updateHeaderStyling() {
        const headers = thead.querySelectorAll('th');
        headers.forEach((th, idx) => {
            th.classList.remove('sort-asc', 'sort-desc');
            if (idx === sortState.col) {
                th.classList.add(sortState.dir === 1 ? 'sort-asc' : 'sort-desc');
            }
        });
    }

    function setupSortHandlers() {
        const headers = thead.querySelectorAll('th');
        headers.forEach((th, idx) => {
            if (idx === 0) {
                // Make # column clickable to reset to default sorting
                th.style.cursor = 'pointer';
                th.title = 'Click to reset to default sorting';
                th.addEventListener('click', () => {
                    sortState.col = 0;
                    sortState.dir = 1;
                    render();
                });
            } else if (idx >= 1 && idx <= 3) {
                // Make columns 1, 2, 3 sortable (Name, Total Loan, Total Interest) - Status column (4) is not sortable
                th.style.cursor = 'pointer';
                th.classList.add('sortable');
                th.addEventListener('click', () => {
                    if (sortState.col === idx) {
                        sortState.dir *= -1;
                    } else {
                        sortState.col = idx;
                        sortState.dir = 1;
                    }
                    render();
                });
            }
        });
    }

    render();
    setupSortHandlers();
    LoansStore.listenToStorageChanges(render);
})();
