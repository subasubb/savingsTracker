(function(){
    function formatCurrency(value) {
        return parseFloat(value).toLocaleString('en-IN', {
            style: 'currency',
            currency: 'INR'
        });
    }

    function formatDate(dateString) {
        const date = new Date(dateString + 'T00:00:00');
        return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: '2-digit' });
    }

    function toCsv(rows) {
        if (!rows || !rows.length) return '';
        const headers = ['S.No', 'Name', 'Loan Amount', 'Interest %', 'Interest Amount', 'Loan Date', 'Document'];
        const escape = (v) => String(v ?? '').replace(/"/g,'""');
        const lines = [headers.join(',')];
        rows.forEach((r, idx) => {
            lines.push([
                idx + 1,
                escape(r.person),
                formatCurrency(r.amount).replace(/₹/g, ''),
                r.interestPercent.toFixed(2),
                formatCurrency(r.interest).replace(/₹/g, ''),
                formatDate(r.loanDate),
                escape(r.hasDocument || 'No')
            ].map(v => '"' + v + '"').join(','));
        });
        return lines.join('\n');
    }

    function download(filename, content) {
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    function renderPreview() {
        const loans = LoansStore.getLoans();
        const tbody = document.querySelector('#export-table tbody');
        
        if (!loans || loans.length === 0) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No loans to export yet.</td></tr>';
            return;
        }

        tbody.innerHTML = loans.map((loan, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td>${loan.person}</td>
                <td>₹ ${formatCurrency(loan.amount)}</td>
                <td>${loan.interestPercent.toFixed(2)}%</td>
                <td>${formatCurrency(loan.interest)}</td>
                <td>${formatDate(loan.loanDate)}</td>
                <td>${loan.hasDocument}</td>
            </tr>
        `).join('');
    }

    document.addEventListener('DOMContentLoaded', function(){
        renderPreview();
        
        const btn = document.getElementById('download-csv');
        btn.addEventListener('click', function(){
            const loans = LoansStore.getLoans();
            if (!loans || loans.length === 0) {
                alert('No loans to export.');
                return;
            }
            const csv = toCsv(loans);
            const timestamp = new Date().toISOString().split('T')[0];
            download('loans-' + timestamp + '.csv', csv);
        });
    });
})();

