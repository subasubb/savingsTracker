;(function(){
const { formatCurrency, formatDate } = window.Utils;
const { getSavings, listenToStorageChanges } = window.SavingsStore;
const FY = window.InterestFY;

const fySelect = document.getElementById("fy-select");
const tableBody = document.querySelector("#fy-table tbody");
const totalCell = document.getElementById("fy-total");

let allEvents = [];

function refreshEvents() {
    allEvents = FY.generateAllInterestEvents(getSavings());
}

function ensureFyOptions() {
    const labels = FY.listFyLabelsForEvents(allEvents);
    if (labels.length === 0) {
        // include current FY even if no events, for consistency
        labels.push(FY.getCurrentFyLabel());
    }
    fySelect.innerHTML = labels.map((l) => `<option value="${l}">${l}</option>`).join("");
    const current = FY.getCurrentFyLabel();
    const hasCurrent = labels.includes(current);
    fySelect.value = hasCurrent ? current : labels[0];
}

function renderTable() {
    const selected = fySelect.value;
    const filtered = allEvents.filter((ev) => FY.getFyBoundsForDate(ev.date).label === selected);
    tableBody.innerHTML = "";
    if (filtered.length === 0) {
        tableBody.innerHTML = '<tr class="empty-row"><td colspan="3">No interest events in this financial year.</td></tr>';
        totalCell.textContent = formatCurrency(0);
        return;
    }
    const rows = filtered
        .map((ev) => `<tr><td>${formatDate(ev.date)}</td><td>${ev.savingType || "-"}</td><td>${formatCurrency(ev.amount)}</td></tr>`)
        .join("");
    tableBody.insertAdjacentHTML("beforeend", rows);
    const total = filtered.reduce((s, ev) => s + Number(ev.amount || 0), 0);
    totalCell.textContent = formatCurrency(total);
}

fySelect?.addEventListener("change", renderTable);

listenToStorageChanges(() => {
    refreshEvents();
    ensureFyOptions();
    renderTable();
});

document.addEventListener("DOMContentLoaded", () => {
    refreshEvents();
    ensureFyOptions();
    renderTable();
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
})();


