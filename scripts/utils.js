(function(global){
function formatCurrency(value) {
    if (Number.isNaN(Number(value))) {
        return "-";
    }
    return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: guessCurrency(),
        maximumFractionDigits: 2,
    }).format(Number(value));
}

function formatInterest(value) {
    if (value === undefined || value === null || value === "") {
        return "-";
    }
    const asNumber = Number(value);
    if (Number.isNaN(asNumber)) {
        return "-";
    }
    return `${asNumber.toFixed(2)}%`;
}

function formatDate(value) {
    if (!value) {
        return "-";
    }
    try {
        const date = new Date(value);
        if (Number.isNaN(date.valueOf())) {
            return "-";
        }
        return new Intl.DateTimeFormat(undefined, {
            year: "numeric",
            month: "short",
            day: "2-digit",
        }).format(date);
    } catch (error) {
        console.warn("Could not format date", error);
        return "-";
    }
}

function parseNumber(value) {
    if (value === undefined || value === null || value === "") {
        return 0;
    }
    const numeric = Number(value);
    return Number.isNaN(numeric) ? 0 : numeric;
}

function guessCurrency() {
    const locale = navigator.language || "en-US";
    const defaults = {
        "en-US": "USD",
        "en-GB": "GBP",
        "en-AU": "AUD",
        "en-IN": "INR",
    };
    if (defaults[locale]) {
        return defaults[locale];
    }
    return "USD";
}

function setCopyrightYear(element) {
    if (!element) {
        return;
    }
    element.textContent = new Date().getFullYear();
}

function sortSavingsByMaturity(savings) {
    return [...savings].sort((a, b) => {
        const dateA = new Date(a.maturityDate || 0).valueOf();
        const dateB = new Date(b.maturityDate || 0).valueOf();
        return dateA - dateB;
    });
}

function downloadBlob(blob, filename) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
        URL.revokeObjectURL(link.href);
        document.body.removeChild(link);
    }, 100);
}

function toCsv(savings) {
    const header = ["S.No", "Name", "Saving Type", "Amount", "Interest amount", "Maturity Date"];
    const lines = savings.map((saving, index) => [
        index + 1,
        escapeCsv(saving.person),
        escapeCsv(saving.savingType),
        saving.amount,
        saving.interest,
        saving.maturityDate,
    ]);
    return [header, ...lines].map((row) => row.join(",")).join("\r\n");
}

function escapeCsv(value) {
    if (value === undefined || value === null) {
        return "";
    }
    const stringValue = String(value);
    if (stringValue.includes(",") || stringValue.includes("\"")) {
        return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
}
global.Utils = {
    formatCurrency,
    formatInterest,
    formatDate,
    parseNumber,
    sortSavingsByMaturity,
    downloadBlob,
    toCsv,
};
})(window);
