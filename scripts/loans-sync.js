(function(){
    function download(filename, content) {
        const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    function showFeedback(message, isError) {
        const el = document.getElementById('import-feedback');
        el.textContent = message;
        el.style.color = isError ? '#dc2626' : '#16a34a';
    }

    document.addEventListener('DOMContentLoaded', function(){
        const importEl = document.getElementById('import-json');
        const exportBtn = document.getElementById('export-json');
        const importFeedback = document.getElementById('import-feedback');

        importEl.addEventListener('change', function(){
            const file = importEl.files && importEl.files[0];
            if (!file) {
                showFeedback('Choose a JSON backup file to import.', true);
                return;
            }

            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    let raw = e.target.result;
                    if (typeof raw === 'string' && raw.startsWith('ENCODED:')) {
                        function b64DecodeUnicode(str) { return decodeURIComponent(escape(atob(str))); }
                        raw = b64DecodeUnicode(raw.slice('ENCODED:'.length));
                    }
                    const data = JSON.parse(raw);

                    // If the backup contains the loans key, treat it as loans backup
                    if (data && (data.loan_table_data || data.private_loans_data) && Array.isArray(data.loan_table_data || data.private_loans_data)) {
                        if (!confirm('Importing will replace current loans for the same IDs. Continue?')) {
                            return;
                        }
                        // Replace existing loans by clearing and upserting
                        LoansStore.clearLoans();
                        const arr = data.loan_table_data || data.private_loans_data;
                        LoansStore.upsertMany(arr);
                        showFeedback('Import completed. ' + arr.length + ' loan(s) restored.');
                        importEl.value = '';
                        // notify other tabs
                        window.dispatchEvent(new Event('storage'));
                        return;
                    }

                    // Support legacy format where the file is an array of loans
                    if (Array.isArray(data)) {
                        LoansStore.upsertMany(data);
                        showFeedback('Import completed. ' + data.length + ' loan(s) restored.');
                        importEl.value = '';
                        window.dispatchEvent(new Event('storage'));
                        return;
                    }

                    // Support generalized backup object (like savings sync) -> restore keys
                    if (typeof data === 'object') {
                        if (!confirm('Importing backup will write entries to localStorage. Continue?')) return;
                        Object.keys(data).forEach(key => {
                            localStorage.setItem(key, typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]));
                        });
                        showFeedback('Import completed. Data written to localStorage.');
                        importEl.value = '';
                        window.dispatchEvent(new Event('storage'));
                        return;
                    }

                    showFeedback('Unsupported backup format.', true);
                } catch (err) {
                    showFeedback('Error parsing file: ' + err.message, true);
                }
            };
            reader.readAsText(file);
        });

        exportBtn.addEventListener('click', function(){
            let toExport = {};
            if (window.LoansStore && typeof window.LoansStore.getLoans === 'function') {
                toExport['loan_table_data'] = LoansStore.getLoans();
            } else {
                // fallback: export all localStorage contents
                for (let i = 0; i < localStorage.length; ++i) {
                    const key = localStorage.key(i);
                    try { toExport[key] = JSON.parse(localStorage.getItem(key)); } catch (e) { toExport[key] = localStorage.getItem(key); }
                }
            }

            const timestamp = new Date().toISOString().split('T')[0];
            // Encode backup for transport
            function b64EncodeUnicode(str) { return btoa(unescape(encodeURIComponent(str))); }
            const encoded = 'ENCODED:' + b64EncodeUnicode(JSON.stringify(toExport, null, 2));
            download('loans-backup-' + timestamp + '.json', encoded);
            showFeedback('Backup file downloaded.');
        });
    });
})();
