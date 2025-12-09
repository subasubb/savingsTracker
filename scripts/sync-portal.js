// scripts/sync-portal.js
(function(){
    function showFeedback(msg, isError) {
        const el = document.getElementById('import-feedback');
        el.textContent = msg;
        el.style.background = isError ? '#dc2626' : '#16a34a';
        el.style.display = 'block';
        setTimeout(()=>{ el.style.display = 'none'; }, 3000);
    }
    function showDialog(cb) {
        document.getElementById('dialog-overlay').style.display = 'block';
        // Use flex so the `.modal` CSS centers the dialog correctly
        document.getElementById('confirm-dialog').style.display = 'flex';
        const yes = document.getElementById('dialog-confirm');
        const no = document.getElementById('dialog-cancel');
        function cleanup() {
            document.getElementById('dialog-overlay').style.display = 'none';
            document.getElementById('confirm-dialog').style.display = 'none';
            yes.removeEventListener('click', onYes);
            no.removeEventListener('click', onNo);
        }
        function onYes() { cleanup(); cb(true); }
        function onNo() { cleanup(); cb(false); }
        yes.addEventListener('click', onYes);
        no.addEventListener('click', onNo);
    }
    function getPOData() {
        if (window.SavingsStore && window.SavingsStore.getSavings) {
            return { 'po-investment': window.SavingsStore.getSavings() };
        }
        // fallback: PO keys
        let out = {};
        for (let i = 0; i < localStorage.length; ++i) {
            const k = localStorage.key(i);
            if (!k.startsWith('loan') && !k.startsWith('private')) out[k] = localStorage.getItem(k);
        }
        return out;
    }
    function getLoansData() {
        if (window.LoansStore && window.LoansStore.getLoans) {
            return { 'loan_table_data': window.LoansStore.getLoans() };
        }
        // fallback: loan keys
        let out = {};
        for (let i = 0; i < localStorage.length; ++i) {
            const k = localStorage.key(i);
            if (k.startsWith('loan') || k.startsWith('private')) out[k] = localStorage.getItem(k);
        }
        return out;
    }
    function getAllData() {
        let out = {};
        for (let i = 0; i < localStorage.length; ++i) {
            const k = localStorage.key(i);
            out[k] = localStorage.getItem(k);
        }
        return out;
    }
    function getBothData() {
        return Object.assign({}, getPOData(), getLoansData());
    }
    function exportData(type) {
        let data;
        if (type === 'po') data = getPOData();
        else if (type === 'loans') data = getLoansData();
        else if (type === 'both') data = getBothData();
        else data = getAllData();
        // Encode export for safety
        function b64EncodeUnicode(str) { return btoa(unescape(encodeURIComponent(str))); }
        const encoded = 'ENCODED:' + b64EncodeUnicode(JSON.stringify(data, null, 2));
        const blob = new Blob([encoded], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'backup-' + type + '-' + (new Date().toISOString().slice(0,10)) + '.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(()=>{
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 150);
        showFeedback('Exported ' + type + ' data!');
    }
    function importData(type, file) {
        const reader = new FileReader();
        reader.onload = function(evt) {
            try {
                let raw = evt.target.result;
                if (typeof raw === 'string' && raw.startsWith('ENCODED:')) {
                    function b64DecodeUnicode(str) { return decodeURIComponent(escape(atob(str))); }
                    raw = b64DecodeUnicode(raw.slice('ENCODED:'.length));
                }
                const data = JSON.parse(raw);
                if (type === 'po' && (data['po-investment'] || data['savings-tracker-data']) && window.SavingsStore && window.SavingsStore.setAllSavings) {
                    const arr = data['po-investment'] || data['savings-tracker-data'];
                    window.SavingsStore.setAllSavings(Array.isArray(arr) ? arr : []);
                } else if (type === 'loans' && (data['loan_table_data'] || data['private_loans_data']) && window.LoansStore && window.LoansStore.upsertMany) {
                    window.LoansStore.clearLoans && window.LoansStore.clearLoans();
                    const arr = data['loan_table_data'] || data['private_loans_data'];
                    window.LoansStore.upsertMany(Array.isArray(arr) ? arr : []);
                } else if (type === 'both') {
                    if ((data['po-investment'] || data['savings-tracker-data']) && window.SavingsStore && window.SavingsStore.setAllSavings) {
                        const arr = data['po-investment'] || data['savings-tracker-data'];
                        window.SavingsStore.setAllSavings(Array.isArray(arr) ? arr : []);
                    }
                    if ((data['loan_table_data'] || data['private_loans_data']) && window.LoansStore && window.LoansStore.upsertMany) {
                        window.LoansStore.clearLoans && window.LoansStore.clearLoans();
                        const arr = data['loan_table_data'] || data['private_loans_data'];
                        window.LoansStore.upsertMany(Array.isArray(arr) ? arr : []);
                    }
                } else {
                    // all: write all keys
                    Object.keys(data).forEach(key => localStorage.setItem(key, typeof data[key]==='string'?data[key]:JSON.stringify(data[key])));
                }
                window.dispatchEvent(new Event('storage'));
                showFeedback('Import successful!');
            } catch (err) {
                showFeedback('Import failed: ' + err, true);
            }
        };
        reader.readAsText(file);
    }
    document.addEventListener('DOMContentLoaded', function(){
        const exportBtn = document.getElementById('export-json');
        const importInput = document.getElementById('import-json');
        const importFilename = document.getElementById('import-filename');
        let importFile = null;
        exportBtn.addEventListener('click', function(){
            const type = document.getElementById('sync-type').value;
            exportData(type);
        });
        importInput.addEventListener('change', function(e){
            importFile = e.target.files[0];
            importFilename.textContent = importFile ? importFile.name : '';
        });
        document.getElementById('dialog-cancel').addEventListener('click', function(){
            document.getElementById('dialog-overlay').style.display = 'none';
            document.getElementById('confirm-dialog').style.display = 'none';
        });
        document.getElementById('dialog-confirm').addEventListener('click', function(){
            if (!importFile) return;
            const type = document.getElementById('sync-type').value;
            importData(type, importFile);
            importFilename.textContent = '';
            importFile = null;
        });
        // When import button is clicked, show dialog if file selected
        document.querySelector('label[for="import-json"]').addEventListener('click', function(e){
            // Let file dialog open
            setTimeout(()=>{
                if (importInput.files && importInput.files[0]) {
                    importFilename.textContent = importInput.files[0].name;
                }
            }, 100);
        });
        // When import button is clicked (after file selected), show dialog
        importFilename.addEventListener('click', function(){
            if (importFile) {
                showDialog(function(confirmed){
                    if (confirmed) {
                        const type = document.getElementById('sync-type').value;
                        importData(type, importFile);
                        importFilename.textContent = '';
                        importFile = null;
                    }
                });
            }
        });
        // Also allow import after file select
        importInput.addEventListener('change', function(){
            if (importInput.files && importInput.files[0]) {
                showDialog(function(confirmed){
                    if (confirmed) {
                        const type = document.getElementById('sync-type').value;
                        importData(type, importInput.files[0]);
                        importFilename.textContent = '';
                        importInput.value = '';
                    }
                });
            }
        });
    });
})();
