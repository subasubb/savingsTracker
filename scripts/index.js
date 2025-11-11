;(function(){
const { getUniquePeople, getActiveSavingsByPerson, getSavingsByPerson, listenToStorageChanges } = window.SavingsStore;
const { formatCurrency } = window.Utils;
const FY = window.InterestFY;

const tableBody = document.querySelector("#savings-table tbody");
const refreshButton = document.querySelector("#refresh-table");

const flashArea = document.createElement('div');
flashArea.className = 'flash-area';
const container = document.querySelector('.content');
container.insertBefore(flashArea, container.querySelector('.table-section'));

function showMaturityFlash() {
    const { getSavings } = window.SavingsStore;
    const savings = getSavings ? getSavings() : [];
    const now = new Date();
    let alerts = [];
    for (const s of savings) {
        if (!s.maturityDate) continue;
        const diffDays = Math.ceil((new Date(s.maturityDate) - now) / (1000*60*60*24));
        if (diffDays >= 0 && diffDays < 30) {
            const amt = s.amount ? '₹' + Number(s.amount).toLocaleString() : '';
            const type = s.savingType || 'investment';
            const date = s.maturityDate;
            const who = s.person || '';
            let dayMsg = diffDays === 0 ? 'today!' : (diffDays === 1 ? 'tomorrow!' : diffDays + ' days left');
            alerts.push({
              id: [amt, type, date, who].join('|'),
              msg: `A <b>${amt}</b> <b>${type}</b> is maturing on <b>${date}</b> <span class='flash-days'>(${dayMsg})</span> for <b>${who}</b>`
            });
        }
    }
    let closed = new Set();
    function renderAlerts() {
      flashArea.innerHTML = alerts.filter(a => !closed.has(a.id)).map(a =>
        `<div class="flash-message flash-warning dismissible"><button type="button" aria-label="Close" class="flash-close" data-id="${a.id}">&times;</button> ${a.msg}</div>`
      ).join('');
      flashArea.querySelectorAll('.flash-close').forEach(btn => {
        btn.onclick = function() { closed.add(btn.dataset.id); renderAlerts(); };
      });
    }
    renderAlerts();
}

showMaturityFlash();
window.SavingsStore.listenToStorageChanges(showMaturityFlash);

function renderTable() {
    tableBody.innerHTML = "";

    const people = getUniquePeople();
    if (!people || people.length === 0) {
        tableBody.innerHTML = '<tr class="empty-row"><td colspan="4">No people to show.</td></tr>';
        return;
    }

    const todayISO = new Date().toISOString().slice(0,10);
    const currentFy = FY.getCurrentFyLabel();

    const rows = people.map((person) => {
        const active = getActiveSavingsByPerson(person, todayISO);
        const totalActive = active.reduce((s, a) => s + Number(a.amount || 0), 0);

        const personSavings = getSavingsByPerson(person);
        // Normalize interest for current FY
        const events = FY.generateAllInterestEvents(personSavings);
        const fyEvents = events.filter((ev) => FY.getFyBoundsForDate(ev.date).label === currentFy);
        const fyTotal = fyEvents.reduce((sum, ev) => {
            const saving = personSavings.find(s => s.id === ev.savingId);
            let interest = Number(ev.amount || 0);
            if (saving && saving.interestType === 'Quarterly') interest *= 4;
            return sum + interest;
        }, 0);

        const detailsUrl = `person.html?person=${encodeURIComponent(person)}`;

        return `<tr>
            <td>${person}</td>
            <td>${formatCurrency(totalActive)}</td>
            <td>${formatCurrency(fyTotal)}</td>
            <td><a class="link-button" href="${detailsUrl}">View details</a></td>
        </tr>`;
    }).join("");

    tableBody.insertAdjacentHTML("beforeend", rows);
}

refreshButton?.addEventListener("click", () => {
    renderTable();
    refreshButton.disabled = true;
    refreshButton.textContent = "Refreshed";
    setTimeout(() => {
        refreshButton.disabled = false;
        refreshButton.textContent = "Refresh";
    }, 1200);
});

listenToStorageChanges(() => {
    renderTable();
});

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        renderTable();
    }
});

document.addEventListener("DOMContentLoaded", () => {
    renderTable();
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) {
        yearEl.textContent = new Date().getFullYear();
    }
});

// --- Data Sync: Export/Import Feature ---
const exportBtn = document.getElementById('export-json');
const importInput = document.getElementById('import-json');
const importFeedback = document.getElementById('import-feedback');

exportBtn && exportBtn.addEventListener('click', () => {
    let toExport = {};
    // If there is a dedicated savings data key, use it. Fall back to dumping all localStorage.
    if (window.SavingsStore && window.SavingsStore.getSavings) {
        toExport['savings'] = window.SavingsStore.getSavings();
    } else {
        for (let i = 0; i < localStorage.length; ++i) {
            const key = localStorage.key(i);
            toExport[key] = localStorage.getItem(key);
        }
    }
    const blob = new Blob([JSON.stringify(toExport, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'savings-tracker-backup.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 150);
});

importInput && importInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
      try {
        const data = JSON.parse(evt.target.result);
        // Confirm import since this overwrites existing data
        if (confirm('Importing will replace your current savings data. Continue?')) {
            // If there is a savings property, set via SavingsStore (preferred)
            if (data.savings && window.SavingsStore && window.SavingsStore.setAllSavings) {
                window.SavingsStore.setAllSavings(Array.isArray(data.savings) ? data.savings : []);
            } else {
                // Else, fall back to importing into localStorage
                Object.keys(data).forEach(key => localStorage.setItem(key, typeof data[key]==='string'?data[key]:JSON.stringify(data[key])));
            }
            // Signal changes so UI updates
            if(window.SavingsStore && window.SavingsStore.listenToStorageChanges) {
              window.dispatchEvent(new Event('storage'));
            }
            importFeedback.textContent = 'Import successful!'; importFeedback.style.color = '#16a34a';
        } else { importFeedback.textContent=''; }
      } catch (err) {
        importFeedback.textContent = 'Failed to import: ' + err;
        importFeedback.style.color = '#b91c1c';
      }
    };
    reader.readAsText(file);
});
})();

