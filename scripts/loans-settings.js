(function(){
    const SETTINGS_KEY = 'loans_app_settings';

    function getSettings() {
        try {
            const v = localStorage.getItem(SETTINGS_KEY);
            return v ? JSON.parse(v) : getDefaults();
        } catch (e) {
            return getDefaults();
        }
    }

    function getDefaults() {
        return {
            alertEnabled: true,
            overdueAlertDays: 30,
            toastDuration: 8
        };
    }

    function saveSettings(settings) {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
            return true;
        } catch (e) {
            return false;
        }
    }

    function showFeedback(message, isError) {
        const el = document.getElementById('loans-settings-feedback');
        el.textContent = message;
        el.style.color = isError ? '#dc2626' : '#64748b';
    }

    document.addEventListener('DOMContentLoaded', function(){
        const enabledSwitch = document.getElementById('loans-alert-enabled-switch');
        const overdueEl = document.getElementById('loans-overdue-days');
        const toastEl = document.getElementById('loans-toast-duration');
        const form = document.getElementById('loans-settings-form');
        const resetBtn = document.getElementById('loans-settings-reset');

        // Load settings
        const settings = getSettings();
        enabledSwitch.checked = settings.alertEnabled;
        overdueEl.value = settings.overdueAlertDays;
        toastEl.value = settings.toastDuration;

        // Disable related fields when alerts disabled
        function toggleAlertFields() {
            const disabled = !enabledSwitch.checked;
            overdueEl.disabled = disabled;
            toastEl.disabled = disabled;
        }
        toggleAlertFields();
        enabledSwitch.addEventListener('change', toggleAlertFields);

        // Save
        form.addEventListener('submit', function(e){
            e.preventDefault();
            const newSettings = {
                alertEnabled: enabledSwitch.checked,
                overdueAlertDays: parseInt(overdueEl.value) || 30,
                toastDuration: parseInt(toastEl.value) || 8
            };
            if (saveSettings(newSettings)) {
                showFeedback('Settings saved.');
            } else {
                showFeedback('Error saving settings.', true);
            }
        });

        // Reset
        resetBtn.addEventListener('click', function(){
            if (confirm('Reset all settings to defaults?')) {
                const defaults = getDefaults();
                saveSettings(defaults);
                enabledSwitch.checked = defaults.alertEnabled;
                overdueEl.value = defaults.overdueAlertDays;
                toastEl.value = defaults.toastDuration;
                toggleAlertFields();
                showFeedback('Settings reset to defaults.');
            }
        });
    });
})();
