;(function(){
const { formatCurrency, formatInterest, formatDate, sortSavingsByMaturity } = window.Utils;
const { getSavingsByPerson, getActiveSavingsByPerson, listenToStorageChanges } = window.SavingsStore;
const FY = window.InterestFY;

const heading = document.getElementById("person-heading");
const tableBody = document.querySelector("#person-table tbody");
const totalActiveCell = document.getElementById("person-total-active");
const nextMaturityEl = document.getElementById("person-next-maturity");
const fySelect = document.getElementById("fy-select");
const fyTableBody = document.querySelector("#fy-events-table tbody");
const fyTotalCell = document.getElementById("fy-total");
let fyInvestmentChart;
let fyInterestChart;

// Table sorting
let savingsSort = {col: 0, dir: 1};
let fySort = {col: 0, dir: 1};
const SAVINGS_COLS = ["sno", "savingType", "amount", "interest", "interestType", "investmentDate", "maturityDate", "status"];
const FY_COLS = ["date", "savingType", "interest"];
// Set default to sort by investmentDate desc
savingsSort = { col: SAVINGS_COLS.indexOf('investmentDate'), dir: -1 };

function getQueryPerson() {
    const params = new URLSearchParams(window.location.search);
    const person = params.get("person") || "";
    return person;
}

function refreshFyOptions(events, preserveSelection = true) {
    if (!fySelect) return;
    const prev = preserveSelection ? fySelect.value : null;
    const labels = FY.listFyLabelsForEvents(events);
    const current = FY.getCurrentFyLabel();
    const options = ['<option value="__all__">All</option>', ...labels.map((l) => `<option value="${l}">${l}</option>`)];
    fySelect.innerHTML = options.join("");
    if (prev && (prev === "__all__" || labels.includes(prev))) {
        fySelect.value = prev;
    } else {
        fySelect.value = labels.includes(current) ? current : "__all__";
    }
}

function renderSavings() {
    const person = getQueryPerson();
    if (heading) heading.textContent = person ? `Name Details • ${person}` : "Name Details";
    const savings = sortSavingsByMaturity(getSavingsByPerson(person));
    tableBody.innerHTML = "";
    const today = new Date().toISOString().slice(0,10);
    if (!savings || savings.length === 0) {
        tableBody.innerHTML = '<tr class="empty-row"><td colspan="8">No savings for this person.</td></tr>';
    } else {
        let augmented = savings.map((s, idx) => {
            return {
                ...s, __ix: idx,
                status: (s.maturityDate && s.maturityDate >= today) ? 'Active' : 'Inactive'
            }
        });
        // Sort
        const colKey = SAVINGS_COLS[savingsSort.col];
        if (colKey && colKey !== "sno") {
            augmented.sort((a,b) => {
                let av = a[colKey] || '';
                let bv = b[colKey] || '';
                if (colKey=="amount" || colKey=="interest") {
                    av = Number(av); bv = Number(bv);
                    return (av-bv)*savingsSort.dir;
                } else if (colKey==="maturityDate" || colKey==="investmentDate") {
                    return (String(av).localeCompare(String(bv)))*savingsSort.dir;
                } else if (colKey==="status") { av=a.status; bv=b.status; }
                else { av=(a[colKey]||""); bv=(b[colKey]||""); }
                if (typeof av === "number") return (av-bv)*savingsSort.dir;
                return String(av).localeCompare(String(bv))*savingsSort.dir;
            });
        }
        // Render
        const rows = augmented.map((s, index) => {
            const status = s.status === 'Active'
                ? '<span class="status-active"><i class="fa-solid fa-unlock"></i> Active</span>'
                : '<span class="status-inactive"><i class="fa-solid fa-lock"></i> Inactive</span>';
            return `<tr>
                <td>${index + 1}</td>
                <td>${s.savingType || '-'}</td>
                <td>${formatCurrency(s.amount)}</td>
                <td>${formatCurrency(s.interest)}</td>
                <td>${s.interestType || '-'}</td>
                <td>${formatDate(s.investmentDate)}</td>
                <td>${formatDate(s.maturityDate)}</td>
                <td>${status}</td>
            </tr>`;
        }).join("");
        tableBody.insertAdjacentHTML("beforeend", rows);
    }
    // Header click
    const theadRow = tableBody.parentElement.querySelector("thead tr");
    if (theadRow) {
        theadRow.querySelectorAll('th.sortable').forEach((th, ix) => {
            th.onclick = function() {
                if (savingsSort.col === ix) savingsSort.dir *= -1;
                else { savingsSort.col = ix; savingsSort.dir = 1; }
                theadRow.querySelectorAll('th').forEach(t=>t.classList.remove('sort-asc','sort-desc'));
                th.classList.add(savingsSort.dir===1?'sort-asc':'sort-desc');
                renderSavings();
            };
            th.classList.remove('sort-asc','sort-desc');
            if (ix === savingsSort.col) th.classList.add(savingsSort.dir===1?'sort-asc':'sort-desc');
        });
    }

    const active = getActiveSavingsByPerson(person);
    const totalActive = active.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    totalActiveCell.textContent = formatCurrency(totalActive);

    const nextMaturity = active
        .map((s) => new Date(s.maturityDate || 0))
        .filter((d) => !Number.isNaN(d.valueOf()))
        .sort((a, b) => a - b)[0] || null;
    nextMaturityEl.textContent = nextMaturity ? formatDate(nextMaturity) : "—";
}

function renderFyEvents(options = { rebuildOptions: false }) {
    const person = getQueryPerson();
    const personSavings = getSavingsByPerson(person);
    const allEvents = FY.generateAllInterestEvents(personSavings);

    if (options.rebuildOptions) {
        refreshFyOptions(allEvents, true);
    }

    const selected = fySelect?.value || "__all__";
    // Update FY subtitle
    const fyTitle = document.getElementById("fy-events-title");
    if (fyTitle) {
        if (selected === "__all__") fyTitle.textContent = "All Years Interest - Savings";
        else fyTitle.textContent = `${selected} Savings`;
    }
    const filtered = selected === "__all__"
        ? allEvents
        : allEvents.filter((ev) => FY.getFyBoundsForDate(ev.date).label === selected);

    fyTableBody.innerHTML = "";
    if (!filtered || filtered.length === 0) {
        fyTableBody.innerHTML = '<tr class="empty-row"><td colspan="4">No interest events for this selection.</td></tr>';
        fyTotalCell.textContent = formatCurrency(0);
        return;
    }

    let augmented = filtered.map((ev, idx) => {
        const saving = personSavings.find(s=>s.id===ev.savingId);
        const isQuarterly = saving && saving.interestType === 'Quarterly';
        const normalizedAmount = Number(ev.amount || 0) * (isQuarterly ? 4 : 1);
        return {
            ...ev,
            __ix: idx,
            savingType: ev.savingType || '-',
            displayDate: formatDate(ev.date),
            displayAmount: formatCurrency(normalizedAmount),
            _normalizedAmount: normalizedAmount,
        };
    });
    const colKey = FY_COLS[fySort.col];
    if (colKey && colKey!=="date") {
        augmented.sort((a,b) => {
            let av = a[colKey]||''; let bv = b[colKey]||'';
            if (colKey==='interest') { av=Number(av||0); bv=Number(bv||0); }
            return (typeof av==='number' ? (av-bv)*fySort.dir : av.localeCompare(bv)*fySort.dir);
        });
    }
    const rows = augmented.map(ev=>
        `<tr><td>${ev.displayDate}</td><td>${ev.savingType}</td><td>${ev.displayAmount}</td></tr>`
    ).join("");
    fyTableBody.insertAdjacentHTML("beforeend", rows);
    // Header click
    const theadRow = fyTableBody.parentElement.querySelector("thead tr");
    if (theadRow) {
        theadRow.querySelectorAll('th.sortable').forEach((th, ix) => {
            th.onclick = function() {
                if (fySort.col === ix) fySort.dir *= -1;
                else { fySort.col = ix; fySort.dir = 1; }
                theadRow.querySelectorAll('th').forEach(t=>t.classList.remove('sort-asc','sort-desc'));
                th.classList.add(fySort.dir===1?'sort-asc':'sort-desc');
                renderFyEvents();
            };
            th.classList.remove('sort-asc','sort-desc');
            if (ix === fySort.col) th.classList.add(fySort.dir===1?'sort-asc':'sort-desc');
        });
    }
    const total = augmented.reduce((s, ev) => s + Number(ev._normalizedAmount || 0), 0);
    fyTotalCell.textContent = formatCurrency(total);
    renderFyCharts();
}

function getChartConfig() {
    // Load unified settings object if present (with migration fallback handled in Utils)
    const s = (window.Utils && typeof window.Utils.loadAppSettings === 'function') ? window.Utils.loadAppSettings() : {};
    const typeInvest = (s && s.chart_type_invest) || localStorage.getItem('chart_type_invest') || 'bar';
    const typeInterest = (s && s.chart_type_interest) || localStorage.getItem('chart_type_interest') || 'bar';
    const color1 = (s && s.chart_color_1) || localStorage.getItem('chart_color_1') || '#2563eb';
    const color2 = (s && s.chart_color_2) || localStorage.getItem('chart_color_2') || '#22c55e';
    return { typeInvest, typeInterest, color1, color2 };
}

function renderFyCharts() {
    const person = getQueryPerson();
    const personSavings = getSavingsByPerson(person);
    const allEvents = FY.generateAllInterestEvents(personSavings);

    // Group by FY - Investment: based on investment date, Interest: based on interest event date
    const fyMap = new Map();

    // First, add investments by their investment date FY
    personSavings.forEach(saving => {
        if (saving.investmentDate) {
            const fyLabel = FY.getFyBoundsForDate(saving.investmentDate).label;
            if (!fyMap.has(fyLabel)) {
                fyMap.set(fyLabel, { investment: 0, interest: 0 });
            }
            fyMap.get(fyLabel).investment += Number(saving.amount || 0);
        }
    });

    // Then, add interest by interest event date FY
    allEvents.forEach(ev => {
        const fyLabel = FY.getFyBoundsForDate(ev.date).label;
        if (!fyMap.has(fyLabel)) {
            fyMap.set(fyLabel, { investment: 0, interest: 0 });
        }
        const saving = personSavings.find(s => s.id === ev.savingId);
        if (saving) {
            const entry = fyMap.get(fyLabel);
            // Interest: sum of interest amounts (normalize quarterly to annual)
            let interestAmt = Number(ev.amount || 0);
            if (saving.interestType === 'Quarterly') interestAmt *= 4;
            entry.interest += interestAmt;
        }
    });

    const fyLabels = Array.from(fyMap.keys()).sort();
    const investmentData = fyLabels.map(fy => fyMap.get(fy).investment);
    const interestData = fyLabels.map(fy => fyMap.get(fy).interest);

    const cfg = getChartConfig();

    // Render Investment Chart
    const invCanvas = document.getElementById("fy-investment-chart");
    if (invCanvas) {
        const invCtx = invCanvas.getContext("2d");
        const invData = {
            labels: fyLabels.length > 0 ? fyLabels : ["No data"],
            datasets: [{
                label: "Investment by FY",
                data: fyLabels.length > 0 ? investmentData : [0],
                backgroundColor: cfg.typeInvest === 'line' ? cfg.color1 + '33' : cfg.color1 + '88',
                borderColor: cfg.color1,
                borderWidth: 2,
                fill: cfg.typeInvest === 'line',
                tension: 0.3,
            }]
        };
        if (fyInvestmentChart) {
            fyInvestmentChart.destroy();
        }
        fyInvestmentChart = new Chart(invCtx, {
            type: cfg.typeInvest,
            data: invData,
            options: {
                responsive: true,
                scales: {
                    y: { ticks: { callback: (value) => formatCurrency(value) } }
                },
                plugins: {
                    tooltip: { callbacks: { label(context){ return formatCurrency(context.parsed.y ?? context.raw); } } },
                    legend: { display: cfg.typeInvest !== 'doughnut' && cfg.typeInvest !== 'pie' ? false : true }
                }
            },
        });
    }

    // Render Interest Chart
    const intCanvas = document.getElementById("fy-interest-chart");
    if (intCanvas) {
        const intCtx = intCanvas.getContext("2d");
        const intData = {
            labels: fyLabels.length > 0 ? fyLabels : ["No data"],
            datasets: [{
                label: "Interest by FY",
                data: fyLabels.length > 0 ? interestData : [0],
                backgroundColor: cfg.typeInterest === 'line' ? cfg.color2 + '33' : cfg.color2 + '88',
                borderColor: cfg.color2,
                borderWidth: 2,
                fill: cfg.typeInterest === 'line',
                tension: 0.3,
            }]
        };
        if (fyInterestChart) {
            fyInterestChart.destroy();
        }
        fyInterestChart = new Chart(intCtx, {
            type: cfg.typeInterest,
            data: intData,
            options: {
                responsive: true,
                scales: {
                    y: { ticks: { callback: (value) => formatCurrency(value) } }
                },
                plugins: {
                    tooltip: { callbacks: { label(context){ return formatCurrency(context.parsed.y ?? context.raw); } } },
                    legend: { display: cfg.typeInterest !== 'doughnut' && cfg.typeInterest !== 'pie' ? false : true }
                }
            },
        });
    }
}

fySelect?.addEventListener("change", () => {
    // Only re-render the events section on change
    renderFyEvents();
});

listenToStorageChanges(() => {
    renderSavings();
    renderFyEvents({ rebuildOptions: true });
    renderFyCharts();
});

document.addEventListener("DOMContentLoaded", () => {
    renderSavings();
    renderFyEvents({ rebuildOptions: true });
    renderFyCharts();
});
})();


