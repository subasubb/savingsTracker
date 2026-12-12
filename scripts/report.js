;(function(global) {
    'use strict';

    const personSelect = document.getElementById('report-person');
    const reportTypeSelect = document.getElementById('report-type');
    const previewBtn = document.getElementById('preview-report');
    const csvBtn = document.getElementById('export-csv');
    const excelBtn = document.getElementById('export-excel');
    const pdfBtn = document.getElementById('export-pdf');
    const feedback = document.getElementById('report-feedback');
    const previewContainer = document.getElementById('report-preview-container');
    const previewContent = document.getElementById('report-preview-content');

    /**
     * Get all unique persons from both savings and loans
     */
    function getAllPersons() {
        const persons = new Set();
        
        // Add persons from PO investments
        if (window.SavingsStore && typeof window.SavingsStore.getSavings === 'function') {
            try {
                const savings = window.SavingsStore.getSavings();
                savings.forEach(s => {
                    if (s.person) persons.add(s.person);
                });
            } catch (e) {
                console.error('Error getting savings persons:', e);
            }
        }

        // Add persons from loans
        if (window.LoansStore && typeof window.LoansStore.getLoans === 'function') {
            try {
                const loans = window.LoansStore.getLoans();
                loans.forEach(l => {
                    if (l.person) persons.add(l.person);
                });
            } catch (e) {
                console.error('Error getting loans persons:', e);
            }
        }

        return Array.from(persons).sort();
    }

    /**
     * Populate person dropdown
     */
    function populatePersons() {
        const persons = getAllPersons();
        const currentValue = personSelect.value;
        
        // Keep "All People" option
        const options = personSelect.querySelectorAll('option');
        const optionsToRemove = [];
        for (let i = 1; i < options.length; i++) {
            optionsToRemove.push(options[i]);
        }
        optionsToRemove.forEach(opt => opt.remove());

        // Add persons
        persons.forEach(person => {
            const option = document.createElement('option');
            option.value = person;
            option.textContent = person;
            personSelect.appendChild(option);
        });

        personSelect.value = currentValue || '';
    }

    /**
     * Format currency value (with symbol for preview/PDF)
     */
    function formatCurrency(value) {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(value);
    }

    /**
     * Format plain number (no currency symbol) for CSV/Excel
     */
    function formatNumber(value) {
        return new Intl.NumberFormat('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(Number(value) || 0);
    }

    /**
     * Format date
     */
    function formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr + 'T00:00:00');
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
    }

    /**
     * Get loan closure data
     */
    function getClosedLoans() {
        try {
            const raw = localStorage.getItem('closed_loans');
            if (!raw) return [];
            const data = JSON.parse(raw);
            return Array.isArray(data) ? data : [];
        } catch (e) {
            console.error('Error reading closed loans:', e);
            return [];
        }
    }

    /**
     * Get interest history data
     */
    function getInterestHistory() {
        try {
            const raw = localStorage.getItem('interest_history');
            if (!raw) return [];
            const data = JSON.parse(raw);
            return Array.isArray(data) ? data : [];
        } catch (e) {
            console.error('Error reading interest history:', e);
            return [];
        }
    }

    /**
     * Get active loans for a person
     */
    function getActiveLoansForPerson(person) {
        if (!window.LoansStore || typeof window.LoansStore.getLoans !== 'function') return [];
        
        const loans = window.LoansStore.getLoans();
        const closedLoans = getClosedLoans();
        const closedMap = {};
        closedLoans.forEach(c => {
            if (!closedMap[c.loanId]) closedMap[c.loanId] = 0;
            closedMap[c.loanId] += Number(c.closedAmount) || 0;
        });

        return loans.filter(l => {
            if (person && l.person !== person) return false;
            const closed = closedMap[l.id] || 0;
            const remaining = Math.max(0, (Number(l.amount) || 0) - closed);
            return remaining > 0;
        });
    }

    /**
     * Get closed loans for a person
     */
    function getClosedLoansForPerson(person) {
        if (!window.LoansStore || typeof window.LoansStore.getLoans !== 'function') return [];
        
        const loans = window.LoansStore.getLoans();
        const closedLoans = getClosedLoans();
        const closedMap = {};
        closedLoans.forEach(c => {
            if (!closedMap[c.loanId]) closedMap[c.loanId] = 0;
            closedMap[c.loanId] += Number(c.closedAmount) || 0;
        });

        return loans.filter(l => {
            if (person && l.person !== person) return false;
            const closed = closedMap[l.id] || 0;
            const remaining = Math.max(0, (Number(l.amount) || 0) - closed);
            return remaining === 0;
        });
    }

    /**
     * Get all investments for a person
     */
    function getInvestmentsForPerson(person) {
        if (!window.SavingsStore || typeof window.SavingsStore.getSavings !== 'function') return [];
        
        try {
            const savings = window.SavingsStore.getSavings();
            return savings.filter(s => !person || s.person === person);
        } catch (e) {
            console.error('Error getting investments:', e);
            return [];
        }
    }

    /**
     * Generate Loan Summary report
     */
    function generateLoanSummary() {
        const person = personSelect.value;
        if (!window.LoansStore || typeof window.LoansStore.getLoans !== 'function') {
            return { title: 'Loan Summary', rows: [] };
        }
        
        const loans = person ? 
            window.LoansStore.getLoans().filter(l => l.person === person) : 
            window.LoansStore.getLoans();
        
        const closedLoans = getClosedLoans();
        const closedMap = {};
        closedLoans.forEach(c => {
            if (!closedMap[c.loanId]) closedMap[c.loanId] = 0;
            closedMap[c.loanId] += Number(c.closedAmount) || 0;
        });

        const rows = loans.map(loan => {
            const closed = closedMap[loan.id] || 0;
            const remaining = Math.max(0, (Number(loan.amount) || 0) - closed);
            const monthlyInterest = remaining * (Number(loan.interestPercent) || 0) / 100;
            
            return {
                Person: loan.person || 'N/A',
                'Loan Date': formatDate(loan.loanDate),
                'Loan Amount': formatNumber(Number(loan.amount) || 0),
                'Interest %': (Number(loan.interestPercent) || 0).toFixed(2),
                'Remaining': formatNumber(remaining),
                'Monthly Interest': formatNumber(monthlyInterest),
                'Status': remaining === 0 ? 'Closed' : 'Active'
            };
        });

        return {
            title: person ? `Loan Summary - ${person}` : 'Loan Summary - All',
            rows: rows
        };
    }

    /**
     * Generate Loan Closure History report
     */
    function generateLoanClosure() {
        const person = personSelect.value;
        const closedLoans = getClosedLoans();
        if (!window.LoansStore || typeof window.LoansStore.getLoans !== 'function') {
            return { title: 'Loan Closure History', rows: [] };
        }
        
        const allLoans = window.LoansStore.getLoans();
        const loanMap = {};
        allLoans.forEach(l => loanMap[l.id] = l);

        const rows = closedLoans
            .filter(c => !person || loanMap[c.loanId]?.person === person)
            .map(closure => {
                const loan = loanMap[closure.loanId] || {};
                return {
                    Person: loan.person || 'N/A',
                    'Loan ID': closure.loanId,
                    'Closed Date': formatDate(closure.closedDate),
                    'Closed Amount': formatNumber(Number(closure.closedAmount) || 0)
                };
            });

        return {
            title: person ? `Loan Closure History - ${person}` : 'Loan Closure History',
            rows: rows
        };
    }

    /**
     * Generate Active Loans report
     */
    function generateActiveLoansSummary() {
        const person = personSelect.value;
        const loans = getActiveLoansForPerson(person);

        const rows = loans.map(loan => ({
            Person: loan.person || 'N/A',
            'Loan Date': formatDate(loan.loanDate),
            'Amount': formatCurrency(Number(loan.amount) || 0),
            'Interest %': (Number(loan.interestPercent) || 0).toFixed(2),
            'Status': loan.status || 'Active'
        }));

        return {
            title: person ? `Active Loans - ${person}` : 'Active Loans',
            rows: rows
        };
    }

    /**
     * Generate Closed Loans report
     */
    function generateClosedLoansSummary() {
        const person = personSelect.value;
        const loans = getClosedLoansForPerson(person);

        const rows = loans.map(loan => ({
            Person: loan.person || 'N/A',
            'Loan Date': formatDate(loan.loanDate),
            'Amount': formatCurrency(Number(loan.amount) || 0),
            'Interest %': (Number(loan.interestPercent) || 0).toFixed(2),
            'Status': 'Closed'
        }));

        return {
            title: person ? `Closed Loans - ${person}` : 'Closed Loans',
            rows: rows
        };
    }

    /**
     * Generate Investment Summary report
     */
    function generateInvestmentSummary() {
        const person = personSelect.value;
        const investments = getInvestmentsForPerson(person);

        const rows = investments.map(inv => ({
            Person: inv.person || 'N/A',
            'Saving Type': inv.savingType || 'N/A',
            'Amount': formatNumber(Number(inv.amount) || 0),
            'Interest': formatNumber(Number(inv.interest) || 0),
            'Investment Date': formatDate(inv.investmentDate),
            'Maturity Date': formatDate(inv.maturityDate)
        }));

        return {
            title: person ? `Investment Summary - ${person}` : 'Investment Summary',
            rows: rows
        };
    }

    /**
     * Generate Investment Maturity Schedule report
     */
    function generateMaturitySchedule() {
        const person = personSelect.value;
        const investments = getInvestmentsForPerson(person);

        const rows = investments
            .sort((a, b) => new Date(a.maturityDate) - new Date(b.maturityDate))
            .map(inv => ({
                Person: inv.person || 'N/A',
                'Saving Type': inv.savingType || 'N/A',
                'Amount': formatNumber(Number(inv.amount) || 0),
                'Maturity Date': formatDate(inv.maturityDate),
                'Days Remaining': Math.max(0, Math.floor((new Date(inv.maturityDate) - new Date()) / (1000 * 60 * 60 * 24)))
            }));

        return {
            title: person ? `Maturity Schedule - ${person}` : 'Maturity Schedule',
            rows: rows
        };
    }

    /**
     * Generate Interest Payment History report
     */
    function generateInterestHistory() {
        const person = personSelect.value;
        
        // Use LoansStore method to get interest history
        let history = [];
        if (window.LoansStore && typeof window.LoansStore.getInterestHistory === 'function') {
            try {
                history = window.LoansStore.getInterestHistory() || [];
            } catch (e) {
                console.error('Error getting interest history from LoansStore:', e);
            }
        }
        
        // If no data from LoansStore, try localStorage
        if (!history || history.length === 0) {
            history = getInterestHistory();
        }

        const rows = history
            .filter(h => !person || h.name === person)
            .map(h => ({
                Person: h.name || 'N/A',
                'Month': h.month || '',
                'Amount': formatNumber(Number(h.amount || h.interestAmount) || 0),
                'Payment Date': formatDate(h.paidOn)
            }));

        return {
            title: person ? `Interest Payment History - ${person}` : 'Interest Payment History',
            rows: rows
        };
    }

    // Investment (PO) Interest Schedule using InterestFY events
    function generateInvestmentInterestSchedule() {
        const person = personSelect.value;
        if (!window.SavingsStore || typeof window.SavingsStore.getSavings !== 'function') {
            // fallback to existing interest_history grouping (loans)
            return generateInterestScheduleFallback();
        }

        const allSavings = window.SavingsStore.getSavings() || [];
        const savings = person ? allSavings.filter(s => s.person === person) : allSavings;

        // generate interest events using InterestFY module if available; otherwise build FY events roughly
        let events = [];
        if (window.InterestFY && typeof window.InterestFY.generateAllInterestEvents === 'function') {
            events = window.InterestFY.generateAllInterestEvents(savings);
        } else {
            // simple FY label helper (FY starts Apr 1)
            function fyLabelFromDate(dateStr) {
                const d = new Date(dateStr);
                const year = d.getFullYear();
                const month = d.getMonth(); // 0-based
                const fyStartYear = month < 3 ? year - 1 : year;
                const short = String((fyStartYear + 1) % 100).padStart(2, '0');
                return `FY ${fyStartYear}-${short}`;
            }

            savings.forEach(s => {
                const invest = s.investmentDate || (s.createdAt ? String(s.createdAt).slice(0,10) : null);
                const mat = s.maturityDate;
                if (!invest || !mat) return;
                const start = new Date(invest);
                const end = new Date(mat);
                // iterate FYs overlapping the saving period
                let cur = new Date(start.getFullYear() - 1, 3, 1); // Apr 1 of year before start
                while (cur <= end) {
                    const fyStart = new Date(cur.getFullYear(), 3, 1);
                    const fyEnd = new Date(cur.getFullYear() + 1, 2, 31, 23, 59, 59, 999);
                    if (fyEnd < start) {
                        cur = new Date(cur.getFullYear() + 1, 3, 1);
                        continue;
                    }
                    if (fyStart > end) break;
                    const label = fyLabelFromDate(fyStart.toISOString().slice(0,10));
                    // approximate interest amount: if quarterly, divide interest into 4; else use annual interest value
                    const interestVal = Number(s.interest) || 0;
                    const amount = s.interestType === 'Quarterly' ? Math.round(interestVal/4) : interestVal;
                    // use fyEnd or mat whichever is earlier as date
                    const evtDate = (fyEnd < end) ? fyEnd.toISOString().slice(0,10) : end.toISOString().slice(0,10);
                    events.push({ date: evtDate, amount, savingId: s.id, savingType: s.savingType });
                    cur = new Date(cur.getFullYear() + 1, 3, 1);
                }
            });
            // sort events by date
            events.sort((a,b) => new Date(a.date) - new Date(b.date));
        }

        // map savingId -> person & savingType
        const savingMap = {};
        savings.forEach(s => { savingMap[s.id] = s; });

        // Group events by FY using InterestFY if available, otherwise fallback
        function fyLabelFromDateGlobal(dateStr) {
            if (window.InterestFY && typeof window.InterestFY.getFyBoundsForDate === 'function') {
                try {
                    return window.InterestFY.getFyBoundsForDate(dateStr).label;
                } catch (e) {
                    // fallthrough to local calculation
                }
            }
            const d = new Date(dateStr);
            const year = d.getFullYear();
            const month = d.getMonth();
            const fyStartYear = month < 3 ? year - 1 : year;
            const short = String((fyStartYear + 1) % 100).padStart(2, '0');
            return `FY ${fyStartYear}-${short}`;
        }

        let grouped;
        if (window.InterestFY && typeof window.InterestFY.groupEventsByFy === 'function') {
            grouped = window.InterestFY.groupEventsByFy(events);
        } else {
            grouped = new Map();
            events.forEach(ev => {
                const label = fyLabelFromDateGlobal(ev.date);
                const arr = grouped.get(label) || [];
                arr.push(ev);
                grouped.set(label, arr);
            });
        }

        // detail rows (per event)
        const detailRows = [];
        for (const [fy, evs] of grouped.entries()) {
            evs.forEach(ev => {
                const s = savingMap[ev.savingId] || {};
                detailRows.push({
                    'Person': s.person || '',
                    'FY': fy,
                    'Date': ev.date,
                    'Saving Type': ev.savingType || s.savingType || '',
                    'Interest': formatNumber(Number(ev.amount) || 0)
                });
            });
        }

        // FY totals (kept as summaryRows) but primary preview/export will be the full detail
        const summaryRows = [];
        for (const [fy, evs] of grouped.entries()) {
            const total = evs.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
            summaryRows.push({ 'Financial Year': fy, 'Count': String(evs.length), 'Total Amount': formatNumber(total) });
        }

        // Pivot: person x FY totals
        const pivotMap = {}; // { person: { fy: total } }
        detailRows.forEach(r => {
            const p = r.Person || 'Unknown';
            pivotMap[p] = pivotMap[p] || {};
            pivotMap[p][r.FY] = (pivotMap[p][r.FY] || 0) + Number(r.Interest.replace(/,/g,''));
        });
        const pivotRows = [];
        Object.keys(pivotMap).forEach(personName => {
            Object.keys(pivotMap[personName]).forEach(fy => {
                pivotRows.push({ Person: personName, FY: fy, Total: formatNumber(pivotMap[personName][fy]) });
            });
        });

        // Return detailRows as primary `rows` so preview/CSV/Excel use the full FY event list in a single sheet.
        return { title: person ? `Investment Interest Schedule - ${person}` : 'Investment Interest Schedule', rows: detailRows, detailRows, pivotRows, summaryRows };
    }

    function generateInterestScheduleFallback() {
        // fallback groups interest_history by fy (used earlier)
        const person = personSelect.value;
        let history = [];
        if (window.LoansStore && typeof window.LoansStore.getInterestHistory === 'function') {
            try { history = window.LoansStore.getInterestHistory() || []; } catch(e) { history = []; }
        }
        if (!history || history.length === 0) history = getInterestHistory();
        const grouped = {};
        history.filter(h => !person || h.person === person).forEach(h => {
            const fy = h.fy || h.month?.substring(0,7) || 'N/A';
            grouped[fy] = grouped[fy] || [];
            grouped[fy].push(h);
        });
        const rows = Object.keys(grouped).sort().map(fy => {
            const entries = grouped[fy];
            const total = entries.reduce((sum, e) => sum + (Number(e.amount || e.interestAmount) || 0), 0);
            return { 'Financial Year': fy, 'Count': String(entries.length), 'Total Amount': formatNumber(total) };
        });
        return { title: person ? `Interest Schedule - ${person}` : 'Interest Schedule', rows };
    }

    /**
     * Get report data based on selected type
     */
    function getReportData() {
        const type = reportTypeSelect.value;
        
        switch (type) {
            case 'loan-summary':
                return generateLoanSummary();
            case 'loan-closure':
                return generateLoanClosure();
            case 'active-loans':
                return generateActiveLoansSummary();
            case 'closed-loans':
                return generateClosedLoansSummary();
            case 'investment-summary':
                return generateInvestmentSummary();
            case 'investment-maturity':
                return generateMaturitySchedule();
            case 'interest-history':
                return generateInterestHistory();
            case 'interest-schedule':
                return generateInvestmentInterestSchedule();
            default:
                return { title: 'Unknown Report', rows: [] };
        }
    }

    /**
     * Display report preview
     */
    function showPreview() {
        const reportType = reportTypeSelect.value;
        if (!reportType) {
            feedback.textContent = 'Please select a report type';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        const { title, rows } = getReportData();

        if (!rows || rows.length === 0) {
            previewContent.innerHTML = '<div class="no-data-message">No data available for this report.</div>';
            previewContainer.style.display = 'block';
            feedback.textContent = '';
            return;
        }

        const headers = Object.keys(rows[0]);
        let html = `<table><thead><tr>`;
        headers.forEach(h => {
            html += `<th>${h}</th>`;
        });
        html += '</tr></thead><tbody>';

        rows.forEach(row => {
            html += '<tr>';
            headers.forEach(h => {
                const val = row[h];
                // Format for display: add rupee symbol if it's a number without space/special chars
                let displayVal = val;
                if (typeof val === 'string' && /^\d+[.,]\d{2}$/.test(val)) {
                    displayVal = '₹ ' + val;
                }
                html += `<td>${displayVal}</td>`;
            });
            html += '</tr>';
        });

        html += '</tbody></table>';
        previewContent.innerHTML = html;
        previewContainer.style.display = 'block';
        feedback.textContent = `Preview: ${rows.length} records`;
        feedback.style.color = 'var(--color-success, #22c55e)';
    }

    /**
     * Export to CSV
     */
    function exportCSV() {
        const reportType = reportTypeSelect.value;
        if (!reportType) {
            feedback.textContent = 'Please select a report type';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        const { title, rows } = getReportData();

        if (!rows || rows.length === 0) {
            feedback.textContent = 'No data to export';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        const headers = Object.keys(rows[0]);
        const csv = [headers.join(',')];
        
        rows.forEach(row => {
            const values = headers.map(h => {
                const val = row[h];
                const str = String(val || '').replace(/"/g, '""');
                return `"${str}"`;
            });
            csv.push(values.join(','));
        });

        const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.download = `${reportType}-${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
        URL.revokeObjectURL(url);

        feedback.textContent = 'CSV exported successfully!';
        feedback.style.color = 'var(--color-success, #22c55e)';
        setTimeout(() => { feedback.textContent = ''; }, 3000);
    }

    /**
     * Export to Excel
     */
    function exportExcel() {
        const reportType = reportTypeSelect.value;
        if (!reportType) {
            feedback.textContent = 'Please select a report type';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        if (!window.XLSX) {
            feedback.textContent = 'Excel library not loaded. Please refresh the page.';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        const result = getReportData();

        // Support investment interest schedule which returns detailRows and pivotRows
        if ((result.rows && result.rows.length === 0) && !(result.detailRows && result.detailRows.length)) {
            feedback.textContent = 'No data to export';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        const workbook = window.XLSX.utils.book_new();

        // If investment schedule returned detailRows, export the full detail as a single sheet
        if (result.detailRows && result.detailRows.length) {
            const rowsForSheet = result.rows && result.rows.length ? result.rows : result.detailRows;
            const worksheet = window.XLSX.utils.json_to_sheet(rowsForSheet);
            const maxWidth = 30;
            worksheet['!cols'] = Object.keys(rowsForSheet[0] || {}).map(k => ({ wch: Math.min(maxWidth, k.length + 4) }));
            window.XLSX.utils.book_append_sheet(workbook, worksheet, 'Interest Schedule');
        } else {
            const rows = result.rows || [];
            const worksheet = window.XLSX.utils.json_to_sheet(rows);
            const maxWidth = 20;
            worksheet['!cols'] = Object.keys(rows[0] || {}).map(k => ({ wch: Math.min(maxWidth, k.length + 2) }));
            window.XLSX.utils.book_append_sheet(workbook, worksheet, 'Report');
        }

        window.XLSX.writeFile(workbook, `${reportType}-${new Date().toISOString().split('T')[0]}.xlsx`);

        feedback.textContent = 'Excel file exported successfully!';
        feedback.style.color = 'var(--color-success, #22c55e)';
        setTimeout(() => { feedback.textContent = ''; }, 3000);
    }

    /**
     * Export to PDF
     */
    function exportPDF() {
        const reportType = reportTypeSelect.value;
        if (!reportType) {
            feedback.textContent = 'Please select a report type';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        if (!window.jspdf || !window.jspdf.jsPDF) {
            feedback.textContent = 'PDF library not loaded. Please refresh the page.';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        const { title, rows } = getReportData();

        if (!rows || rows.length === 0) {
            feedback.textContent = 'No data to export';
            feedback.style.color = 'var(--color-error, #ef4444)';
            return;
        }

        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            const headers = Object.keys(rows[0]);
            const data = rows.map(row => headers.map(h => row[h]));

            doc.text(title, 14, 15);
            doc.autoTable({
                head: [headers],
                body: data,
                startY: 25,
                theme: 'grid',
                styles: {
                    fontSize: 9,
                    cellPadding: 4
                },
                columnStyles: {
                    // Adjust column widths as needed
                }
            });

            doc.save(`${reportType}-${new Date().toISOString().split('T')[0]}.pdf`);

            feedback.textContent = 'PDF exported successfully!';
            feedback.style.color = 'var(--color-success, #22c55e)';
            setTimeout(() => { feedback.textContent = ''; }, 3000);
        } catch (error) {
            console.error('PDF export error:', error);
            feedback.textContent = 'Error exporting PDF: ' + error.message;
            feedback.style.color = 'var(--color-error, #ef4444)';
        }
    }

    /**
     * Initialize event listeners
     */
    function init() {
        // Ensure stores are available
        if (!window.SavingsStore || !window.LoansStore) {
            console.warn('Stores not yet loaded, deferring initialization');
            setTimeout(init, 100);
            return;
        }

        populatePersons();

        previewBtn.addEventListener('click', (e) => {
            e.preventDefault();
            showPreview();
        });

        csvBtn.addEventListener('click', (e) => {
            e.preventDefault();
            exportCSV();
        });

        excelBtn.addEventListener('click', (e) => {
            e.preventDefault();
            exportExcel();
        });

        pdfBtn.addEventListener('click', (e) => {
            e.preventDefault();
            exportPDF();
        });

        // Re-populate when returning to page
        window.addEventListener('focus', () => {
            populatePersons();
        });
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})(window);
