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
let typeChart;
let timelineChart;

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

    if (!savings || savings.length === 0) {
        tableBody.innerHTML = '<tr class="empty-row"><td colspan="5">No savings for this person.</td></tr>';
    } else {
        const rows = savings.map((s, index) => {
            return `<tr>
                <td>${index + 1}</td>
                <td>${s.savingType || "-"}</td>
                <td>${formatCurrency(s.amount)}</td>
                <td>${formatCurrency(s.interest)}</td>
                <td>${formatDate(s.maturityDate)}</td>
            </tr>`;
        }).join("");
        tableBody.insertAdjacentHTML("beforeend", rows);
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
    const filtered = selected === "__all__"
        ? allEvents
        : allEvents.filter((ev) => FY.getFyBoundsForDate(ev.date).label === selected);

    fyTableBody.innerHTML = "";
    if (!filtered || filtered.length === 0) {
        fyTableBody.innerHTML = '<tr class="empty-row"><td colspan="3">No interest events for this selection.</td></tr>';
        fyTotalCell.textContent = formatCurrency(0);
        return;
    }

    const rows = filtered.map((ev) => {
        return `<tr><td>${formatDate(ev.date)}</td><td>${ev.savingType || "-"}</td><td>${formatCurrency(ev.amount)}</td></tr>`;
    }).join("");
    fyTableBody.insertAdjacentHTML("beforeend", rows);
    const total = filtered.reduce((s, ev) => s + Number(ev.amount || 0), 0);
    fyTotalCell.textContent = formatCurrency(total);
}

function renderCharts() {
    const person = getQueryPerson();
    const savings = getSavingsByPerson(person);

    // Doughnut: amount by type
    const typeCanvas = document.getElementById("type-chart");
    if (typeCanvas && window.Chart) {
        const ctx = typeCanvas.getContext("2d");
        const grouped = groupByType(savings);
        const { guessColorPalette } = window.GraphUtils;
        const palette = guessColorPalette(grouped.labels.length);
        const data = {
            labels: grouped.labels.length > 0 ? grouped.labels : ["No data yet"],
            datasets: [
                {
                    label: "Amount by Type",
                    data: grouped.values.length > 0 ? grouped.values : [1],
                    backgroundColor: palette.background,
                    borderColor: palette.border,
                    borderWidth: 1,
                },
            ],
        };
        if (typeChart) {
            typeChart.data = data;
            typeChart.update();
        } else {
            typeChart = new Chart(ctx, {
                type: "doughnut",
                data,
                options: {
                    responsive: true,
                    plugins: {
                        tooltip: {
                            callbacks: {
                                label(context) {
                                    const label = context.label || "";
                                    const value = formatCurrency(context.raw);
                                    return `${label}: ${value}`;
                                },
                            },
                        },
                        legend: { position: "bottom" },
                    },
                },
            });
        }
    }

    // Line: maturity timeline
    const timelineCanvas = document.getElementById("timeline-chart");
    if (timelineCanvas && window.Chart) {
        const ctx = timelineCanvas.getContext("2d");
        const sorted = savings.slice().sort((a, b) => new Date(a.maturityDate || 0) - new Date(b.maturityDate || 0));
        const labels = sorted.length > 0 ? sorted.map((s) => formatDate(s.maturityDate)) : ["No data yet"];
        const values = sorted.length > 0 ? sorted.map((s) => Number(s.amount || 0)) : [0];
        const data = {
            labels,
            datasets: [
                {
                    label: "Amount Maturity Timeline",
                    data: values,
                    borderColor: "#2563eb",
                    backgroundColor: "rgba(37, 99, 235, 0.35)",
                    tension: 0.3,
                    fill: true,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                },
            ],
        };
        const options = {
            responsive: true,
            scales: {
                y: {
                    ticks: {
                        callback: (value) => formatCurrency(value),
                    },
                },
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label(context) { return formatCurrency(context.parsed.y); },
                    },
                },
                legend: { display: false },
            },
        };
        if (timelineChart) {
            timelineChart.data = data;
            timelineChart.options = options;
            timelineChart.update();
        } else {
            timelineChart = new Chart(ctx, { type: "line", data, options });
        }
    }
}

function groupByType(savings) {
    const map = new Map();
    savings.forEach((s) => {
        const key = s.savingType || "Other";
        map.set(key, (map.get(key) || 0) + Number(s.amount || 0));
    });
    return { labels: Array.from(map.keys()), values: Array.from(map.values()) };
}

fySelect?.addEventListener("change", () => {
    // Only re-render the events section on change
    renderFyEvents();
});

listenToStorageChanges(() => {
    renderSavings();
    renderFyEvents({ rebuildOptions: true });
    renderCharts();
});

document.addEventListener("DOMContentLoaded", () => {
    renderSavings();
    renderFyEvents({ rebuildOptions: true });
    renderCharts();
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
})();


