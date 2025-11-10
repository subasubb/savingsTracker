;(function(){
const { getSavings, listenToStorageChanges } = window.SavingsStore;
const { formatCurrency, formatDate, parseNumber, sortSavingsByMaturity } = window.Utils;
const { guessColorPalette } = window.GraphUtils;

let typeChart;
let timelineChart;

function initCharts() {
    const savings = getSavings();
    renderTypeChart(savings);
    renderTimelineChart(savings);
}

function renderTypeChart(savings) {
    const canvas = document.getElementById("type-chart");
    if (!canvas) {
        return;
    }
    const ctx = canvas.getContext("2d");
    const grouped = groupByType(savings);
    const palette = guessColorPalette(grouped.labels.length);

    const labels = grouped.labels.length > 0 ? grouped.labels : ["No data yet"];
    const values = grouped.values.length > 0 ? grouped.values : [1];

    const data = {
        labels,
        datasets: [
            {
                label: "Amount by Type",
                data: values,
                backgroundColor: palette.background,
                borderColor: palette.border,
                borderWidth: 1,
            },
        ],
    };

    if (typeChart) {
        typeChart.data = data;
        typeChart.update();
        return;
    }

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
                legend: {
                    position: "bottom",
                },
            },
        },
    });
}

function renderTimelineChart(savings) {
    const canvas = document.getElementById("timeline-chart");
    if (!canvas) {
        return;
    }
    const ctx = canvas.getContext("2d");
    const sorted = sortSavingsByMaturity(savings);
    const labels = sorted.length > 0 ? sorted.map((saving) => formatDate(saving.maturityDate)) : ["No data yet"];
    const values = sorted.length > 0 ? sorted.map((saving) => parseNumber(saving.amount)) : [0];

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
                    label(context) {
                        return formatCurrency(context.parsed.y);
                    },
                },
            },
            legend: {
                display: false,
            },
        },
    };

    if (timelineChart) {
        timelineChart.data = data;
        timelineChart.options = options;
        timelineChart.update();
        return;
    }

    timelineChart = new Chart(ctx, {
        type: "line",
        data,
        options,
    });
}

function groupByType(savings) {
    const map = new Map();
    savings.forEach((saving) => {
        const key = saving.savingType || "Other";
        map.set(key, (map.get(key) || 0) + parseNumber(saving.amount));
    });
    return {
        labels: Array.from(map.keys()),
        values: Array.from(map.values()),
    };
}

listenToStorageChanges((next) => {
    renderTypeChart(next);
    renderTimelineChart(next);
});

document.addEventListener("DOMContentLoaded", () => {
    initCharts();
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
})();

