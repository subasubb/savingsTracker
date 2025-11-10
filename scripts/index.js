;(function(){
const { getUniquePeople, getActiveSavingsByPerson, getSavingsByPerson, listenToStorageChanges } = window.SavingsStore;
const { formatCurrency } = window.Utils;
const FY = window.InterestFY;

const tableBody = document.querySelector("#savings-table tbody");
const refreshButton = document.querySelector("#refresh-table");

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
        const events = FY.generateAllInterestEvents(active);
        const fyTotal = events
            .filter((ev) => FY.getFyBoundsForDate(ev.date).label === currentFy)
            .reduce((s, ev) => s + Number(ev.amount || 0), 0);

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
})();

