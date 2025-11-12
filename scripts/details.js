(function(){
const { formatCurrency, formatDate, sortSavingsByMaturity } = window.Utils;
const { getSavingsByPerson } = window.SavingsStore;
const FY = window.InterestFY;
const NAMES = ["Abi", "Banumathi", "Subash", "Subbaian"];
const SAVINGS_COLS = ["sno", "savingType", "amount", "interest", "interestType", "investmentDate", "maturityDate", "status"];
const FY_COLS = ["date", "savingType", "interestType", "interest"];

function createSection(person) {
    const outer = document.createElement("section");
    outer.className = "table-section";
    outer.style.marginBottom = '2.8em';
    outer.innerHTML = `
        <div class="section-header">
            <h2>Name Details • ${person}</h2>
        </div>
        <div class="responsive-table" style="margin-bottom:1.2em;">
            <table id="person-table-${person}">
                <thead>
                    <tr>
                        <th class="sortable" data-sort="sno">S.No</th>
                        <th class="sortable" data-sort="savingType">Saving Type</th>
                        <th class="sortable" data-sort="amount">Amount</th>
                        <th class="sortable" data-sort="interest">Interest amount</th>
                        <th class="sortable" data-sort="interestType">Interest Type</th>
                        <th class="sortable" data-sort="investmentDate">Investment Date</th>
                        <th class="sortable" data-sort="maturityDate">Maturity Date</th>
                        <th class="sortable" data-sort="status">Status</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
        <div class="table-actions" style="margin-top: 1.0em;">
            <label>
                <span>Financial Year</span>
                <select id="fy-select-${person}"></select>
            </label>
        </div>
        <h3 id="fy-events-title-${person}" style="margin-top: 1.1em; margin-bottom: 0.4em"></h3>
        <div class="responsive-table" style="margin-bottom:0.6em;">
            <table id="fy-events-table-${person}">
                <thead>
                    <tr>
                        <th class="sortable" data-sort="date">Date</th>
                        <th class="sortable" data-sort="savingType">Saving Type</th>
                        <th class="sortable" data-sort="interest">Interest Amount</th>
                    </tr>
                </thead>
                <tbody></tbody>
                <tfoot>
                    <tr><th colspan="2">Total Interest</th>
                        <td id="fy-total-${person}"></td></tr>
                </tfoot>
            </table>
        </div>`;
    return outer;
}

function renderSection(person) {
    const section = document.getElementById(`section-${person}`);
    const savings = sortSavingsByMaturity(getSavingsByPerson(person));
    const today = new Date().toISOString().slice(0,10);
    let savingsSort = {col:0,dir:1};
    let fySort = {col:0,dir:1};
    // Default sort by investmentDate desc
    savingsSort = { col: SAVINGS_COLS.indexOf('investmentDate'), dir: -1 };

    function renderSavingsTable() {
        const tbody = section.querySelector(`#person-table-${person} tbody`);
        tbody.innerHTML = "";
        let augmented = savings.map((s, idx) => ({
            ...s, __ix: idx, status: (s.maturityDate && s.maturityDate >= today) ? 'Active' : 'Inactive'
        }));
        const colKey = SAVINGS_COLS[savingsSort.col];
        if (colKey && colKey !== "sno") {
            augmented.sort((a,b) => {
                let av,bv;
                if (colKey==="amount"||colKey==="interest") { av=Number(a[colKey]||0); bv=Number(bv||0); }
                else if (colKey==="maturityDate" || colKey==="investmentDate") { av=a[colKey]||""; bv=b[colKey]||""; }
                else if (colKey==="status") { av=a.status; bv=b.status; }
                else av=(a[colKey]||""); bv=(b[colKey]||"");
                if (typeof av === "number") return (av-bv)*savingsSort.dir;
                return String(av).localeCompare(String(bv))*savingsSort.dir;
            });
        }
        if (!augmented.length) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No savings for this person.</td></tr>';
        } else {
            const rows = augmented.map((s, index) => {
                const status = s.status === 'Active'
                    ? '<span class="status-active">Active</span>'
                    : '<span class="status-inactive">Inactive</span>';
                return `<tr>
                    <td>${index+1}</td>
                    <td>${s.savingType || '-'}</td>
                    <td>${formatCurrency(s.amount)}</td>
                    <td>${formatCurrency(s.interest)}</td>
                    <td>${s.interestType || '-'}</td>
                    <td>${formatDate(s.investmentDate)}</td>
                    <td>${formatDate(s.maturityDate)}</td>
                    <td>${status}</td>
                </tr>`;
            }).join("");
            tbody.insertAdjacentHTML("beforeend", rows);
        }
        // Header click
        const theadRow = section.querySelector(`#person-table-${person} thead tr`);
        if (theadRow) {
            theadRow.querySelectorAll('th.sortable').forEach((th,ix)=>{
                th.onclick=function(){
                    if(savingsSort.col===ix) savingsSort.dir *= -1;
                    else {savingsSort.col=ix;savingsSort.dir=1;}
                    theadRow.querySelectorAll('th').forEach(t=>t.classList.remove('sort-asc','sort-desc'));
                    th.classList.add(savingsSort.dir===1?'sort-asc':'sort-desc');
                    renderSavingsTable();
                };
                th.classList.remove('sort-asc','sort-desc');
                if (ix===savingsSort.col) th.classList.add(savingsSort.dir===1?'sort-asc':'sort-desc');
            });
        }
    }

    function renderFyEventsTable() {
        const allEvents = FY.generateAllInterestEvents(savings);
        const fySel = section.querySelector(`#fy-select-${person}`);
        const title = section.querySelector(`#fy-events-title-${person}`);
        if (!fySel.dataset.userSelected) fySel.dataset.userSelected = '0';
        const userSelected = fySel.dataset.userSelected === '1';
        const previousRaw = fySel.value;
        // Fill dropdown
        let labels = FY.listFyLabelsForEvents(allEvents);
        const currentFY = FY.getCurrentFyLabel();
        if (!labels.includes(currentFY)) labels = [currentFY, ...labels];
        const options = ["<option value=__all__>All</option>", ...labels.map(l=>`<option value="${l}">${l}</option>`)];
        fySel.innerHTML = options.join('');
        let nextValue;
        if (userSelected && previousRaw && (previousRaw === '__all__' || labels.includes(previousRaw))) {
            nextValue = previousRaw;
        } else if (labels.includes(currentFY)) {
            nextValue = currentFY;
        } else {
            nextValue = "__all__";
        }
        fySel.value = nextValue;
        fySel.onchange = ()=>{ fySel.dataset.userSelected = '1'; renderFyEventsTable(); };
        // Heading
        const selected = fySel.value;
        if (title) {
            if (selected==='__all__') title.textContent = 'All Years Interest - Savings';
            else title.textContent = `${selected} Savings`;
        }
        // Data
        let filtered = selected==='__all__' ? allEvents : allEvents.filter(ev=>FY.getFyBoundsForDate(ev.date).label===selected);
        let augmented = filtered.map((ev, idx) => {
            const saving = savings.find(s=>s.id===ev.savingId);
            const isQuarterly = saving && saving.interestType === 'Quarterly';
            const normalizedAmount = Number(ev.amount || 0) * (isQuarterly ? 4 : 1);
            return {
                ...ev,
                __ix: idx,
                savingType: ev.savingType||'-',
                displayDate: formatDate(ev.date),
                displayAmount: formatCurrency(normalizedAmount),
                _normalizedAmount: normalizedAmount,
            };
        });
        // Sorting
        const colKey = FY_COLS[fySort.col];
        if (colKey && colKey!=="date") {
            augmented.sort((a,b) => {
                let av = a[colKey]||''; let bv = b[colKey]||'';
                if (colKey==='interest') { av=Number(av||0); bv=Number(bv||0); }
                return (typeof av==='number'? (av-bv)*fySort.dir : av.localeCompare(bv)*fySort.dir);
            });
        }
        const tbody = section.querySelector(`#fy-events-table-${person} tbody`);
        if (!augmented.length) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="3">No interest events for this selection.</td></tr>';
        } else {
            tbody.innerHTML = augmented.map(ev=>
                `<tr><td>${ev.displayDate}</td><td>${ev.savingType}</td><td>${ev.displayAmount}</td></tr>`
            ).join("");
        }
        // Header click
        const theadRow = section.querySelector(`#fy-events-table-${person} thead tr`);
        if (theadRow) {
            theadRow.querySelectorAll('th.sortable').forEach((th,ix)=>{
                th.onclick=function(){
                    if(fySort.col===ix) fySort.dir *= -1;
                    else {fySort.col=ix; fySort.dir=1;}
                    theadRow.querySelectorAll('th').forEach(t=>t.classList.remove('sort-asc','sort-desc'));
                    th.classList.add(fySort.dir===1?'sort-asc':'sort-desc');
                    renderFyEventsTable();
                };
                th.classList.remove('sort-asc','sort-desc');
                if (ix===fySort.col) th.classList.add(fySort.dir===1?'sort-asc':'sort-desc');
            });
        }
        // Total
        section.querySelector(`#fy-total-${person}`).textContent = formatCurrency(augmented.reduce((s, ev) => s + Number(ev._normalizedAmount||0),0));
    }

    renderSavingsTable();
    renderFyEventsTable();

    // Also: re-render on storage changes
    window.SavingsStore.listenToStorageChanges(() => {
        renderSavingsTable();
        renderFyEventsTable();
    });
}

function renderFamilyTotals() {
    const todayISO = new Date().toISOString().slice(0,10);
    let totalInvestment = 0, totalAnnualInterest = 0;
    NAMES.forEach(name => {
        const savings = getSavingsByPerson(name);
        savings.forEach(s => {
            if (s.maturityDate >= todayISO) {
                totalInvestment += Number(s.amount || 0);
            }
        });
        FY.generateAllInterestEvents(savings).forEach(ev => {
            const s = savings.find(x => x.id === ev.savingId);
            if (s && s.maturityDate >= todayISO) {
                let amt = Number(ev.amount || 0);
                if (s.interestType === 'Quarterly') amt *= 4;
                totalAnnualInterest += amt;
            }
        });
    });
    const box = document.getElementById('totals-summary');
    if (!box) return;
    box.innerHTML = `
        <div style="background:#f3f6fa;padding:1.6em 2.2em 1.6em 2.2em;border-radius:1.5em;box-shadow:0 5px 22px -9px #dbeeff1a;max-width: 510px; margin: auto auto 1.4em auto;font-size:1.18em;">
            <div><span style="font-weight:600;color:#0ea5e9">Total Active Investment:</span> <span>${formatCurrency(totalInvestment)}</span></div>
            <div style="margin-top:0.6em;"><span style="font-weight:600;color:#16a34a">Total Annualized Interest (Active):</span> <span>${formatCurrency(totalAnnualInterest)}</span></div>
        </div>
    `;
}

// Mount all sections
const root = document.getElementById('summary-root');
renderFamilyTotals();
[...NAMES].sort((a,b)=>a.localeCompare(b)).forEach(person => {
    const sec = createSection(person);
    sec.id = `section-${person}`;
    root.appendChild(sec);
    renderSection(person);
});
// copyright year
const yearEl = document.getElementById("copyright-year");
if (yearEl) yearEl.textContent = new Date().getFullYear();
window.SavingsStore.listenToStorageChanges(()=>renderFamilyTotals());
})();
