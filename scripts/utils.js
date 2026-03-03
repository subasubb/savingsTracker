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
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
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

// Application settings helpers: centralize settings under a single 'settings' key
function loadAppSettings() {
    try {
        const raw = localStorage.getItem('settings');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') return parsed;
        }
    } catch (e) {
        console.warn('Failed to parse settings:', e);
    }
    // Fallback to legacy individual keys and migrate into settings object
    const legacy = {
        maturity_alert_days: localStorage.getItem('maturity_alert_days'),
        history_retention_days: localStorage.getItem('overdue_alert_days'),
        interest_alert_days: localStorage.getItem('interest_alert_days'),
        alert_toast_s: localStorage.getItem('alert_toast_s'),
        alert_max: localStorage.getItem('alert_max'),
        alerts_enabled: localStorage.getItem('alerts_enabled'),
        scss_quarterly: localStorage.getItem('scss_quarterly'),
        chart_type_invest: localStorage.getItem('chart_type_invest'),
        chart_type_interest: localStorage.getItem('chart_type_interest'),
        chart_color_1: localStorage.getItem('chart_color_1'),
        chart_color_2: localStorage.getItem('chart_color_2')
    };
    const settings = {};
    if (legacy.maturity_alert_days) settings.maturity_alert_days = Number(legacy.maturity_alert_days);
    if (legacy.history_retention_days) settings.history_retention_days = Number(legacy.history_retention_days);
    if (legacy.interest_alert_days) settings.interest_alert_days = Number(legacy.interest_alert_days);
    if (legacy.alert_toast_s) settings.alert_toast_s = Number(legacy.alert_toast_s);
    if (legacy.alert_max) settings.alert_max = Number(legacy.alert_max);
    if (legacy.alerts_enabled !== null) settings.alerts_enabled = (legacy.alerts_enabled === '1' || legacy.alerts_enabled === 'true');
    if (legacy.scss_quarterly !== null) settings.scss_quarterly = (legacy.scss_quarterly === '1' || legacy.scss_quarterly === 'true');
    if (legacy.chart_type_invest) settings.chart_type_invest = legacy.chart_type_invest;
    if (legacy.chart_type_interest) settings.chart_type_interest = legacy.chart_type_interest;
    if (legacy.chart_color_1) settings.chart_color_1 = legacy.chart_color_1;
    if (legacy.chart_color_2) settings.chart_color_2 = legacy.chart_color_2;

    // If we found any legacy settings, persist them under 'settings' for future reads
    if (Object.keys(settings).length > 0) {
        try {
            localStorage.setItem('settings', JSON.stringify(settings));
            // Optionally keep legacy keys for compatibility, do not remove automatically
        } catch (e) {
            console.warn('Could not migrate legacy settings to unified settings key', e);
        }
    }
    return settings;
}

function saveAppSettings(obj) {
    try {
        localStorage.setItem('settings', JSON.stringify(obj || {}));
    } catch (e) {
        console.error('Failed to save settings', e);
    }
}

// expose in Utils
global.Utils.loadAppSettings = loadAppSettings;
global.Utils.saveAppSettings = saveAppSettings;



// Initialize the collapsible app sidebar when present
function initSidebarToggle() {
    document.addEventListener('DOMContentLoaded', () => {
        const sidebar = document.querySelector('.app-sidebar');
        const header = document.querySelector('.site-header');
        if (!sidebar || !header) return;
        const body = document.body;

        // create simple toggle button inside sidebar (top)
        const toggle = document.createElement('button');
        toggle.id = 'sidebar-toggle';
        toggle.className = 'link-button';
        toggle.setAttribute('aria-label', 'Toggle sidebar');
        toggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
        // insert as first child of sidebar (before brand)
        sidebar.insertBefore(toggle, sidebar.firstChild);

        const saved = localStorage.getItem('sidebarCollapsed') === '1';
        if (saved) {
            sidebar.classList.add('collapsed');
            body.classList.add('sidebar-collapsed');
        }

        
        toggle.addEventListener('click', () => {
            const collapsed = sidebar.classList.toggle('collapsed');
            body.classList.toggle('sidebar-collapsed', collapsed);
            localStorage.setItem('sidebarCollapsed', collapsed ? '1' : '0');
        });
    });
}

initSidebarToggle();

// Totals masking helper: masks values by default and toggles visibility when eye icon clicked.
function initTotalsMasking(box) {
    if (!box) return;
    // Wrap numeric values in span.maskable-value for targeting
    const spans = box.querySelectorAll('span');
    spans.forEach(sp => {
        // Only transform if not already processed
        if (sp.querySelector('.maskable-value')) return;
        const text = sp.textContent || '';
        const idx = text.lastIndexOf(' ');
        if (idx > 0) {
            const label = text.substring(0, idx).trim();
            const value = text.substring(idx + 1).trim();
            // Store original value in data attribute for toggling
            sp.innerHTML = `<b>${label}</b> <span class="maskable-value masked" data-value="${value}">****</span>`;
        }
    });

    // Add toggle button if missing
    let btn = box.querySelector('.totals-toggle');
    if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'totals-toggle'; btn.ariaLabel = 'Toggle value visibility';
        btn.title = 'Show totals';
        btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 5C7 5 2.73 8.11 1 12c1.73 3.89 6 7 11 7s9.27-3.11 11-7c-1.73-3.89-6-7-11-7zm0 12a5 5 0 110-10 5 5 0 010 10z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="12" cy="12" r="2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></circle></svg>';
        box.appendChild(btn);
    }

    function setMasked(masked) {
        box.querySelectorAll('.maskable-value').forEach(el => {
            if (masked) {
                el.classList.add('masked');
                el.textContent = '****';
            } else {
                el.classList.remove('masked');
                el.textContent = el.getAttribute('data-value') || '';
            }
        });
        btn.title = masked ? 'Show totals' : 'Hide totals';
        btn.setAttribute('aria-pressed', String(!masked));
    }

    // default masked
    setMasked(true);

    btn.addEventListener('click', () => {
        const isMasked = btn.classList.toggle('unmasked');
        setMasked(!isMasked);
    });
}

global.initTotalsMasking = initTotalsMasking;
})(window);
