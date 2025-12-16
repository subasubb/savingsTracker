(function(){
    const matDaysEl = document.getElementById('setting-maturity-days');
    const overdueEl = document.getElementById('setting-overdue-days');
    const intDaysEl = document.getElementById('setting-interest-days');
    const toastSEl = document.getElementById('setting-toast-s');
    const maxEl = document.getElementById('setting-alert-max');
    const enabledSwitch = document.getElementById('setting-alert-enabled-switch');
    const savingsAlertsSwitch = document.getElementById('setting-savings-alerts-enabled');
    const loanAlertsSwitch = document.getElementById('setting-loan-alerts-enabled');
    const scssEl = document.getElementById('setting-scss-quarterly');
    const typeInvEl = document.getElementById('setting-chart-type-invest');
    const typeIntEl = document.getElementById('setting-chart-type-interest');
    const color1El = document.getElementById('setting-chart-color-1');
    const color2El = document.getElementById('setting-chart-color-2');
    const chartPreview1 = document.getElementById('chart-preview-1');
    const chartPreview2 = document.getElementById('chart-preview-2');
    const form = document.getElementById('settings-form');
    const resetBtn = document.getElementById('settings-reset');
    const feedback = document.getElementById('settings-feedback');

    // Update fields state based on main and per-type switches
    function updateFieldsState() {
        const mainEnabled = !!enabledSwitch.checked;

        if (!mainEnabled) {
            // when main switch is off, turn off children and disable them
            savingsAlertsSwitch.checked = false;
            loanAlertsSwitch.checked = false;
            savingsAlertsSwitch.disabled = true;
            loanAlertsSwitch.disabled = true;
        } else {
            // enable child switches when main is on
            savingsAlertsSwitch.disabled = false;
            loanAlertsSwitch.disabled = false;
        }

        const savingsActive = mainEnabled && !!savingsAlertsSwitch.checked;
        const loanActive = mainEnabled && !!loanAlertsSwitch.checked;

        // Maturity, interest, toast and max are controlled by savings alerts
        [matDaysEl, intDaysEl, toastSEl, maxEl].forEach(el => {
            el.readOnly = !savingsActive;
            el.disabled = !savingsActive;
            if (!savingsActive) el.classList.add('input-disabled'); else el.classList.remove('input-disabled');
        });

        // Overdue days controlled by loan alerts
        overdueEl.readOnly = !loanActive;
        overdueEl.disabled = !loanActive;
        if (!loanActive) overdueEl.classList.add('input-disabled'); else overdueEl.classList.remove('input-disabled');
    }

    function setPreview(el, color){ if (el) el.style.backgroundColor = color; }

    // Unified settings stored under 'settings' key. Migrate from legacy keys on load.
    function readSettings() {
        try {
            const raw = localStorage.getItem('settings');
            if (raw) return JSON.parse(raw);
        } catch (e) { console.warn('Could not parse settings', e); }
        // Build from legacy keys if present
        const s = {};
        const md = Number(localStorage.getItem('maturity_alert_days'));
        const od = Number(localStorage.getItem('overdue_alert_days'));
        const id = Number(localStorage.getItem('interest_alert_days'));
        const ts = Number(localStorage.getItem('alert_toast_s'));
        const mx = Number(localStorage.getItem('alert_max'));
        const en = localStorage.getItem('alerts_enabled');
        const scss = localStorage.getItem('scss_quarterly');
        const tInv = localStorage.getItem('chart_type_invest');
        const tInt = localStorage.getItem('chart_type_interest');
        const c1 = localStorage.getItem('chart_color_1');
        const c2 = localStorage.getItem('chart_color_2');
        if (Number.isFinite(md) && md>0) s.maturity_alert_days = md;
        if (Number.isFinite(od) && od>0) s.overdue_alert_days = od;
        if (Number.isFinite(id) && id>0) s.interest_alert_days = id;
        if (Number.isFinite(ts) && ts>0) s.alert_toast_s = ts;
        if (Number.isFinite(mx) && mx>0) s.alert_max = mx;
        if (en !== null) s.alerts_enabled = (en==='1' || en==='true');
        s.savings_alerts_enabled = s.savings_alerts_enabled !== undefined ? s.savings_alerts_enabled : true;
        s.loan_alerts_enabled = s.loan_alerts_enabled !== undefined ? s.loan_alerts_enabled : true;
        if (scss !== null) s.scss_quarterly = (scss==='1' || scss==='true');
        if (tInv) s.chart_type_invest = tInv;
        if (tInt) s.chart_type_interest = tInt;
        if (c1) s.chart_color_1 = c1;
        if (c2) s.chart_color_2 = c2;
        if (Object.keys(s).length > 0) {
            try { localStorage.setItem('settings', JSON.stringify(s)); } catch(e){ console.warn('Could not persist migrated settings', e); }
        }
        return s;
    }

    function applyToForm(s) {
        if (!s) s = {};
        if (s.chart_color_1) color1El.value = s.chart_color_1;
        if (s.chart_color_2) color2El.value = s.chart_color_2;
        setPreview(chartPreview1, color1El.value);
        setPreview(chartPreview2, color2El.value);
        matDaysEl.value = Number.isFinite(Number(s.maturity_alert_days)) && s.maturity_alert_days>0 ? String(s.maturity_alert_days) : '';
        overdueEl.value = Number.isFinite(Number(s.overdue_alert_days)) && s.overdue_alert_days>0 ? String(s.overdue_alert_days) : '';
        intDaysEl.value = Number.isFinite(Number(s.interest_alert_days)) && s.interest_alert_days>0 ? String(s.interest_alert_days) : '';
        toastSEl.value = Number.isFinite(Number(s.alert_toast_s)) && s.alert_toast_s>0 ? String(s.alert_toast_s) : '';
        maxEl.value = Number.isFinite(Number(s.alert_max)) && s.alert_max>0 ? String(s.alert_max) : '';
        enabledSwitch.checked = s.alerts_enabled === undefined ? true : !!s.alerts_enabled;
        savingsAlertsSwitch.checked = s.savings_alerts_enabled === undefined ? true : !!s.savings_alerts_enabled;
        loanAlertsSwitch.checked = s.loan_alerts_enabled === undefined ? true : !!s.loan_alerts_enabled;
        updateFieldsState();
        scssEl.value = s.scss_quarterly === undefined ? '1' : (s.scss_quarterly ? '1' : '0');
        if (s.chart_type_invest) typeInvEl.value = s.chart_type_invest;
        if (s.chart_type_interest) typeIntEl.value = s.chart_type_interest;
    }

    function saveSettings() {
        const s = {};
        const md = Number(matDaysEl.value);
        const od = Number(overdueEl.value);
        const id = Number(intDaysEl.value);
        const ts = Number(toastSEl.value);
        const mx = Number(maxEl.value);
        const en = enabledSwitch.checked ? true : false;
        const sc = scssEl.value === '1';
        const tInv = typeInvEl.value;
        const tInt = typeIntEl.value;
        const c1 = color1El.value;
        const c2 = color2El.value;
        const sa = savingsAlertsSwitch.checked ? true : false;
        const la = loanAlertsSwitch.checked ? true : false;
        if (Number.isFinite(md) && md>0) s.maturity_alert_days = md;
        if (Number.isFinite(od) && od>0) s.overdue_alert_days = od;
        if (Number.isFinite(id) && id>0) s.interest_alert_days = id;
        if (Number.isFinite(ts) && ts>0) s.alert_toast_s = ts;
        if (Number.isFinite(mx) && mx>0) s.alert_max = mx;
        s.alerts_enabled = en;
        s.savings_alerts_enabled = sa;
        s.loan_alerts_enabled = la;
        s.scss_quarterly = sc;
        s.chart_type_invest = tInv;
        s.chart_type_interest = tInt;
        s.chart_color_1 = c1;
        s.chart_color_2 = c2;
        try { localStorage.setItem('settings', JSON.stringify(s)); feedback.textContent = 'Settings saved.'; } catch(e){ feedback.textContent = 'Failed to save settings.'; }
    }

    function reset(){
        // Remove unified settings key and legacy keys
        ['settings','maturity_alert_days','overdue_alert_days','interest_alert_days','alert_toast_s','alert_max','alerts_enabled','scss_quarterly','chart_type_invest','chart_type_interest','chart_color_1','chart_color_2'].forEach(k=>localStorage.removeItem(k));
        const s = readSettings();
        applyToForm(s);
        // Ensure UI reflects default state
        updateFieldsState();
        feedback.textContent = 'Settings reset to defaults.';
    }

    // Wire events
    form.addEventListener('submit', (e)=>{ e.preventDefault(); saveSettings(); });
    resetBtn.addEventListener('click', reset);
    color1El.addEventListener('input', ()=>{ setPreview(chartPreview1, color1El.value); });
    color2El.addEventListener('input', ()=>{ setPreview(chartPreview2, color2El.value); });
    enabledSwitch.addEventListener('change', function(){ updateFieldsState(); });
    savingsAlertsSwitch.addEventListener('change', function(){
        // If both children become unchecked, turn main off which will disable children
        if (!savingsAlertsSwitch.checked && !loanAlertsSwitch.checked) {
            enabledSwitch.checked = false;
        }
        updateFieldsState();
    });
    loanAlertsSwitch.addEventListener('change', function(){
        // If both children become unchecked, turn main off which will disable children
        if (!loanAlertsSwitch.checked && !savingsAlertsSwitch.checked) {
            enabledSwitch.checked = false;
        }
        updateFieldsState();
    });

    // Load settings into form
    const existing = readSettings();
    applyToForm(existing);
    // Ensure fields reflect current switch states
    updateFieldsState();
})();