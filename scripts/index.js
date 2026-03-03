;(function(){
const { getUniquePeople, getActiveSavingsByPerson, getSavingsByPerson, listenToStorageChanges } = window.SavingsStore;
const { formatCurrency } = window.Utils;
const FY = window.InterestFY;

const tableBody = document.querySelector("#savings-table tbody");
const refreshButton = document.querySelector("#refresh-table");

// Config with localStorage overrides
const AlertConfig = {
  get maturityDays() {
    const s = (window.Utils && typeof window.Utils.loadAppSettings === 'function') ? window.Utils.loadAppSettings() : {};
    const v = s.maturity_alert_days !== undefined ? Number(s.maturity_alert_days) : Number(localStorage.getItem('maturity_alert_days'));
    if (Number.isFinite(v)) {
      // allow explicit 0 to disable maturity alerts
      return v >= 0 ? v : 30;
    }
    return 30;
  },
  get interestDays() {
    const s = (window.Utils && typeof window.Utils.loadAppSettings === 'function') ? window.Utils.loadAppSettings() : {};
    const v = s.interest_alert_days !== undefined ? Number(s.interest_alert_days) : Number(localStorage.getItem('interest_alert_days'));
    if (Number.isFinite(v)) {
      // allow explicit 0 to disable interest alerts
      return v >= 0 ? v : 30;
    }
    return 30;
  },
  get toastMs() {
    const s = (window.Utils && typeof window.Utils.loadAppSettings === 'function') ? window.Utils.loadAppSettings() : {};
    const v = s.alert_toast_s !== undefined ? Number(s.alert_toast_s) : Number(localStorage.getItem('alert_toast_s'));
    const ms = Number.isFinite(v) && v > 0 ? v*1000 : NaN;
    return Number.isFinite(ms) ? ms : 8000;
  },
  get maxToasts() {
    const s = (window.Utils && typeof window.Utils.loadAppSettings === 'function') ? window.Utils.loadAppSettings() : {};
    const v = s.alert_max !== undefined ? Number(s.alert_max) : Number(localStorage.getItem('alert_max'));
    return Number.isFinite(v) && v > 0 ? Math.min(10, Math.floor(v)) : 6;
  },
  get enabled() {
    const s = (window.Utils && typeof window.Utils.loadAppSettings === 'function') ? window.Utils.loadAppSettings() : {};
    const v = s.alerts_enabled !== undefined ? s.alerts_enabled : localStorage.getItem('alerts_enabled');
    return v === undefined || v === null ? true : (v === '1' || v === 'true' || v === true);
  },
  get scssQuarterly() {
    const s = (window.Utils && typeof window.Utils.loadAppSettings === 'function') ? window.Utils.loadAppSettings() : {};
    const v = s.scss_quarterly !== undefined ? s.scss_quarterly : localStorage.getItem('scss_quarterly');
    return v === undefined || v === null ? true : (v === '1' || v === 'true' || v === true);
  }
};

const flashArea = document.createElement('div');
flashArea.className = 'flash-area';
const container = document.querySelector('.content');
container.insertBefore(flashArea, container.querySelector('.table-section'));

// Create top-right notification container (once)
let notifyContainer = document.getElementById('notify-container');
if (!notifyContainer) {
  notifyContainer = document.createElement('div');
  notifyContainer.id = 'notify-container';
  notifyContainer.className = 'notify-container';
  document.body.appendChild(notifyContainer);
}

function showMaturityFlash() {
  // Check if alerts are globally enabled and savings alerts are specifically enabled
  if (!AlertConfig.enabled) { notifyContainer.innerHTML=''; return; }
  try {
    const settingsRaw = localStorage.getItem('settings');
    const settings = settingsRaw ? JSON.parse(settingsRaw) : {};
    if (settings.savings_alerts_enabled === false) { notifyContainer.innerHTML=''; return; }
  } catch (e) { console.warn('Could not read settings', e); }

  const { getSavings } = window.SavingsStore;
  const savings = getSavings ? getSavings() : [];
  const now = new Date();
  let alerts = [];
  for (const s of savings) {
    if (!s.maturityDate) continue;
    const diffDays = Math.ceil((new Date(s.maturityDate) - now) / (1000*60*60*24));
    if (diffDays >= 0 && diffDays < AlertConfig.maturityDays) {
      const amt = s.amount ? '₹' + Number(s.amount).toLocaleString() : '';
      const type = s.savingType || 'investment';
      const date = s.maturityDate;
      const who = s.person || '';
      let dayMsg = diffDays === 0 ? 'today!' : (diffDays === 1 ? 'tomorrow!' : diffDays + ' days left');
      alerts.push({
        id: ['maturity', amt, type, date, who].join('|'),
        msg: `A <b>${amt}</b> <b>${type}</b> is maturing on <b>${date}</b> <span class='flash-days'>(${dayMsg})</span> for <b>${who}</b>`
      });
    }
  }
  // Interest due within configured days
  const events = FY.generateAllInterestEvents(savings);
  for (const ev of events) {
    const evDate = new Date(ev.date);
    const diffDays = Math.ceil((evDate - now) / (1000*60*60*24));
    if (diffDays >= 0 && diffDays < AlertConfig.interestDays) {
      const saving = savings.find(x => x.id === ev.savingId);
      const who = saving?.person || '';
      const type = ev.savingType || saving?.savingType || 'investment';
      const date = ev.date;
      // Treat SCSS as quarterly if configured
      const isQuarterly = (saving && saving.interestType === 'Quarterly') || (AlertConfig.scssQuarterly && saving && saving.savingType === 'SCSS');
      let amount = Number(ev.amount || 0) * (isQuarterly ? 4 : 1);
      const amt = '₹' + amount.toLocaleString();
      let dayMsg = diffDays === 0 ? 'today!' : (diffDays === 1 ? 'tomorrow!' : diffDays + ' days left');
      alerts.push({
        id: ['interest', amt, type, date, who].join('|'),
        msg: `Interest of <b>${amt}</b> for <b>${type}</b> is due on <b>${date}</b> <span class='flash-days'>(${dayMsg})</span> for <b>${who}</b>`
      });
    }
  }
  // Render compact toasts
  notifyContainer.innerHTML = '';
  alerts.slice(0, AlertConfig.maxToasts).forEach((a) => {
    const el = document.createElement('div');
    el.className = 'notify';
    el.innerHTML = `${a.msg}<button type="button" class="notify-close" aria-label="Close">&times;</button>`;
    const btn = el.querySelector('.notify-close');
    btn.onclick = () => el.remove();
    notifyContainer.appendChild(el);
    setTimeout(() => { if (el.isConnected) el.remove(); }, AlertConfig.toastMs);
  });
}

showMaturityFlash();
window.SavingsStore.listenToStorageChanges(showMaturityFlash);

// Generate persistent notifications
if (typeof NotificationSystem !== 'undefined') {
  NotificationSystem.generateNotifications();
  window.SavingsStore.listenToStorageChanges(() => {
    NotificationSystem.generateNotifications();
  });
}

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
    // Encode JSON for safer export
    function b64EncodeUnicode(str) { return btoa(unescape(encodeURIComponent(str))); }
    const encoded = 'ENCODED:' + b64EncodeUnicode(JSON.stringify(toExport, null, 2));
    const blob = new Blob([encoded], {type: 'application/json'});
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
        let raw = evt.target.result;
        if (typeof raw === 'string' && raw.startsWith('ENCODED:')) {
            function b64DecodeUnicode(str) { return decodeURIComponent(escape(atob(str))); }
            raw = b64DecodeUnicode(raw.slice('ENCODED:'.length));
        }
        const data = JSON.parse(raw);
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

