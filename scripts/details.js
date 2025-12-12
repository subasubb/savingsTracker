(function(){
const { formatDate, sortSavingsByMaturity } = window.Utils;
const { getSavingsByPerson } = window.SavingsStore;
const FY = window.InterestFY;
const NAMES = ["Abi", "Banumathi", "Subash", "Subbaian"];
const SAVINGS_COLS = ["sno", "savingType", "amount", "interest", "interestType", "investmentDate", "maturityDate", "status"];
const FY_COLS = ["date", "savingType", "interestType", "interest"];
let currentPersonOrder = [];

function formatCurrency(v){ return (Number(v)||0).toLocaleString('en-IN',{maximumFractionDigits:2}); }

function safeId(name) {
    if (!name) return '';
    return String(name).trim().replace(/[^a-z0-9_-]/gi, '_');
}

function getPersonNames() {
    if (window.SavingsStore && typeof window.SavingsStore.getUniquePeople === 'function') {
        const unique = window.SavingsStore.getUniquePeople();
        if (Array.isArray(unique) && unique.length) {
            return [...unique].sort((a, b) => a.localeCompare(b));
        }
    }
    return [...NAMES].sort((a, b) => a.localeCompare(b));
}

function createSection(person) {
    const outer = document.createElement("section");
    outer.className = "table-section";
    outer.style.marginBottom = '2.8em';
    const pid = safeId(person);
    outer.innerHTML = `
        <div class="section-header">
            <h2>Name Details • ${person}</h2>
        </div>
        <div class="responsive-table" style="margin-bottom:1.2em;">
            <table id="person-table-${pid}">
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
                <select id="fy-select-${pid}"></select>
            </label>
        </div>
        <h3 id="fy-events-title-${pid}" style="margin-top: 1.1em; margin-bottom: 0.4em"></h3>
        <div class="responsive-table" style="margin-bottom:0.6em;">
            <table id="fy-events-table-${pid}">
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
                        <td id="fy-total-${pid}"></td></tr>
                </tfoot>
            </table>
        </div>`;
    return outer;
}

function renderSection(person) {
    const pid = safeId(person);
    const section = document.getElementById(`section-${pid}`);
    if (!section) {
        console.warn(`Section not found for person: ${person} (safe id: ${pid})`);
        return;
    }
    const savings = sortSavingsByMaturity(getSavingsByPerson(person));
    const today = new Date().toISOString().slice(0,10);
    let savingsSort = {col:0,dir:1};
    let fySort = {col:0,dir:1};
    // Default sort by investmentDate desc
    savingsSort = { col: SAVINGS_COLS.indexOf('investmentDate'), dir: -1 };

    function renderSavingsTable() {
        const tbody = section.querySelector(`#person-table-${pid} tbody`);
        if (!tbody) {
            console.warn(`Table tbody not found for person: ${person} (selector: #person-table-${pid} tbody)`);
            return;
        }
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
                    ? '<span class="status-active"><i class="fa-solid fa-unlock"></i> Active</span>'
                    : '<span class="status-inactive"><i class="fa-solid fa-lock"></i> Inactive</span>';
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
        const theadRow = section.querySelector(`#person-table-${pid} thead tr`);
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
        const fySel = section.querySelector(`#fy-select-${pid}`);
        const title = section.querySelector(`#fy-events-title-${pid}`);
        if (!fySel) {
            console.warn(`FY select not found for person: ${person} (selector: #fy-select-${pid})`);
            return;
        }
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
        const tbody = section.querySelector(`#fy-events-table-${pid} tbody`);
        if (!tbody) {
            console.warn(`FY events tbody not found for person: ${person} (selector: #fy-events-table-${pid} tbody)`);
            return;
        }
        if (!augmented.length) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="3">No interest events for this selection.</td></tr>';
        } else {
            tbody.innerHTML = augmented.map(ev=>
                `<tr><td>${ev.displayDate}</td><td>${ev.savingType}</td><td>${ev.displayAmount}</td></tr>`
            ).join("");
        }
        // Header click
        const theadRow = section.querySelector(`#fy-events-table-${pid} thead tr`);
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
        const totalEl = section.querySelector(`#fy-total-${pid}`);
        if (totalEl) totalEl.textContent = formatCurrency(augmented.reduce((s, ev) => s + Number(ev._normalizedAmount||0),0));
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
    const box = document.getElementById('totals-summary');
    if (!box) return;
    const todayISO = new Date().toISOString().slice(0,10);
    let totalInvestment = 0;
    let totalAnnualInterest = 0;
    let totalCurrentFyInterest = 0;
    const people = getPersonNames();
    const currentFY = FY.getCurrentFyLabel();

    people.forEach(name => {
        const savings = getSavingsByPerson(name);
        savings.forEach(s => {
            const amount = Number(s.amount || 0);
            if (!s.maturityDate || s.maturityDate >= todayISO) {
                totalInvestment += amount;
            }
        });
        const events = FY.generateAllInterestEvents(savings);
        events.forEach(ev => {
            const saving = savings.find(x => x.id === ev.savingId);
            if (!saving) return;
            if (!saving.maturityDate || saving.maturityDate >= todayISO) {
                let amt = Number(ev.amount || 0);
                if ((saving.interestType || '').toLowerCase() === 'quarterly') {
                    amt *= 4;
                }
                totalAnnualInterest += amt;
                // Check if event belongs to current FY
                const fyBounds = FY.getFyBoundsForDate(ev.date);
                if (fyBounds.label === currentFY) {
                    totalCurrentFyInterest += amt;
                }
            }
        });
    });

    box.innerHTML = `
        <span><b>Active Principal</b> ${formatCurrency(totalInvestment)}</span>
        <span><b>Current FY Interest</b> ${formatCurrency(totalCurrentFyInterest)}</span>
    `;
    
    // Initialize totals masking UI
    initTotalsMasking(box);
}

function buildPersonAccordions() {
    const list = document.getElementById('summary-person-list');
    if (!list) return;
    list.innerHTML = '';
    const people = getPersonNames();

    people.forEach(person => {
        const li = document.createElement('li');
        li.className = 'person-summary-accordion';
        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'person-summary-header';
        head.innerHTML = `<span class="person-name-label"><i class="fa-solid fa-user"></i> ${person}</span><i class="fa-solid fa-chevron-down accordion-icon"></i>`;
        head.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            li.classList.toggle('open');
        });
        li.appendChild(head);

        const details = document.createElement('div');
        details.className = 'person-summary-details';
        const sec = createSection(person);
        sec.id = `section-${safeId(person)}`;
        details.appendChild(sec);
        li.appendChild(details);
        list.appendChild(li);

        renderSection(person);
    });
    currentPersonOrder = people.slice();
}

function initScrollTopButton() {
    const btn = document.getElementById('scroll-top-btn');
    if (!btn) return;
    btn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    window.addEventListener('scroll', () => {
        if (window.scrollY > 320) {
            btn.classList.add('show');
        } else {
            btn.classList.remove('show');
        }
    });
}

renderFamilyTotals();
buildPersonAccordions();
initScrollTopButton();

window.SavingsStore.listenToStorageChanges(()=>{
    renderFamilyTotals();
    const names = getPersonNames();
    if (names.length !== currentPersonOrder.length || names.some((n, idx) => n !== currentPersonOrder[idx])) {
        buildPersonAccordions();
    } else {
        names.forEach(renderSection);
    }
});
})();
