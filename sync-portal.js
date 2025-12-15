// scripts/sync-portal.js
(function(){
    // Store original dialog HTML to restore after sync popup
    let originalDialogHTML = null;
    
    function saveOriginalDialog() {
        const dialog = document.getElementById('confirm-dialog');
        if (dialog && !originalDialogHTML) {
            originalDialogHTML = dialog.innerHTML;
        }
    }
    
    function restoreOriginalDialog() {
        const dialog = document.getElementById('confirm-dialog');
        if (dialog && originalDialogHTML) {
            dialog.innerHTML = originalDialogHTML;
        }
    }

    function showFeedback(msg, isError) {
        // Use the same popup as cloud sync for consistency
        showSyncPopup(isError ? 'Operation Failed' : 'Success', msg, isError);
    }
    
    function showSyncPopup(title, msg, isError) {
        // Create and show a modal popup for sync results
        const overlay = document.getElementById('dialog-overlay');
        const dialog = document.getElementById('confirm-dialog');
        if (!dialog) {
            alert((isError ? 'Error: ' : 'Success: ') + msg);
            return;
        }

        // Target the .modal-panel inside the dialog
        let panel = dialog.querySelector('.modal-panel');
        if (!panel) {
            // If no modal-panel exists, create one
            panel = document.createElement('div');
            panel.className = 'modal-panel';
            dialog.appendChild(panel);
        }

        // Update only the panel content
        panel.innerHTML = `
            <h3 style="margin:0;color:#1e293b;">${title}</h3>
            <p style="margin:0;white-space:pre-wrap;color:${isError ? '#dc2626' : '#16a34a'};font-weight:500;">${msg}</p>
            <div style="display:flex;gap:0.6rem;justify-content:flex-end;margin-top:1rem;">
                <button id="sync-popup-close" class="primary-btn">OK</button>
            </div>
        `;
        
        // Apply styles to the panel only (avoid coloring the full-screen modal container)
        panel.style.backgroundColor = isError ? '#fef2f2' : '#f0fdf4';
        panel.style.borderLeft = isError ? '4px solid #dc2626' : '4px solid #16a34a';
        
        if (overlay) overlay.style.display = 'block';
        dialog.style.display = 'flex';
        
        const closeBtn = dialog.querySelector('#sync-popup-close');
        if (closeBtn) {
            const handleClose = () => {
                if (overlay) overlay.style.display = 'none';
                dialog.style.display = 'none';
                // clear panel styling
                panel.style.backgroundColor = '';
                panel.style.borderLeft = '';
                // Restore original dialog HTML
                restoreOriginalDialog();
                closeBtn.removeEventListener('click', handleClose);
            };
            closeBtn.addEventListener('click', handleClose);
        }
    }
    
    function showSyncFeedback(msg, isError) {
        const el = document.getElementById('sync-feedback');
        if (!el) return;
        el.textContent = msg;
        el.style.color = isError ? '#b91c1c' : '#16a34a';
    }
    
    function showProgress(show, message) {
        const progress = document.getElementById('sync-progress');
        const text = document.getElementById('sync-progress-text');
        if (!progress || !text) return;
        if (show) {
            text.textContent = message || 'Processing...';
            progress.style.display = 'block';
        } else {
            progress.style.display = 'none';
        }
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
    function showConfirm(message) {
        return new Promise(resolve => {
            const overlay = document.getElementById('dialog-overlay');
            const dialog = document.getElementById('confirm-dialog');
            if (!dialog) {
                console.error('confirm-dialog not found');
                resolve(false);
                return;
            }
            const titleEl = dialog.querySelector('h3');
            const p = dialog.querySelector('p');
            const yes = document.getElementById('dialog-confirm');
            const no = document.getElementById('dialog-cancel');

            if (!titleEl || !p || !yes || !no) {
                console.error('Dialog elements not found', { titleEl, p, yes, no });
                resolve(false);
                return;
            }

            const originalYes = yes.textContent;
            const originalNo = no.textContent;
            titleEl.textContent = 'Confirm';
            p.textContent = message;
            p.style.color = '';
            p.style.fontWeight = '';
            p.style.whiteSpace = '';
            dialog.style.backgroundColor = '';
            dialog.style.borderLeft = '';
            // Use concise labels for generic confirm
            yes.textContent = 'Yes';
            no.textContent = 'Cancel';
            overlay.style.display = 'block';
            dialog.style.display = 'flex';

            function cleanup() {
                overlay.style.display = 'none';
                dialog.style.display = 'none';
                yes.removeEventListener('click', onYes);
                no.removeEventListener('click', onNo);
                // restore original labels
                yes.textContent = originalYes;
                no.textContent = originalNo;
            }
            function onYes() { cleanup(); resolve(true); }
            function onNo() { cleanup(); resolve(false); }
            yes.addEventListener('click', onYes);
            no.addEventListener('click', onNo);
        });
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
        // Save the original dialog HTML structure for later restoration
        saveOriginalDialog();
        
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

        // --- Cloud sync handlers & last-sync info ---
        async function updateSyncInfo() {
            try {
                if (window.SupabaseSync && window.SupabaseSync.getLastSyncInfo) {
                    const info = await window.SupabaseSync.getLastSyncInfo();
                    const toEl = document.getElementById('last-sync-to-db');
                    const fromEl = document.getElementById('last-sync-from-db');
                    const toSmall = document.getElementById('sync-info-to');
                    const fromSmall = document.getElementById('sync-info-from');
                    if (toEl) toEl.textContent = info.lastSyncToDb ? window.SupabaseSync.formatTimestamp(info.lastSyncToDb) : 'Never';
                    if (fromEl) fromEl.textContent = info.lastSyncFromDb ? window.SupabaseSync.formatTimestamp(info.lastSyncFromDb) : 'Never';
                    if (toSmall) toSmall.style.display = 'flex';
                    if (fromSmall) fromSmall.style.display = 'flex';
                } else if (window.DatabaseQueries && window.DatabaseQueries.getLastSyncInfo) {
                    const info = await window.DatabaseQueries.getLastSyncInfo();
                    const toEl = document.getElementById('last-sync-to-db');
                    const fromEl = document.getElementById('last-sync-from-db');
                    const toSmall = document.getElementById('sync-info-to');
                    const fromSmall = document.getElementById('sync-info-from');
                    if (toEl) toEl.textContent = info.last_sync_to_db ? (new Date(info.last_sync_to_db)).toLocaleString() : 'Never';
                    if (fromEl) fromEl.textContent = info.last_sync_from_db ? (new Date(info.last_sync_from_db)).toLocaleString() : 'Never';
                    if (toSmall) toSmall.style.display = 'flex';
                    if (fromSmall) fromSmall.style.display = 'flex';
                } else {
                    // fallback to localStorage
                    const to = localStorage.getItem('last_sync_to_db');
                    const from = localStorage.getItem('last_sync_from_db');
                    const toEl = document.getElementById('last-sync-to-db');
                    const fromEl = document.getElementById('last-sync-from-db');
                    const toSmall = document.getElementById('sync-info-to');
                    const fromSmall = document.getElementById('sync-info-from');
                    if (toEl) toEl.textContent = to ? (new Date(to)).toLocaleString() : 'Never';
                    if (fromEl) fromEl.textContent = from ? (new Date(from)).toLocaleString() : 'Never';
                    if (toSmall) toSmall.style.display = 'flex';
                    if (fromSmall) fromSmall.style.display = 'flex';
                }
            } catch (err) {
                console.error('updateSyncInfo error', err);
            }
        }

        const syncToBtn = document.getElementById('sync-to-db');
        const syncFromBtn = document.getElementById('sync-from-db');

        if (syncToBtn) {
            syncToBtn.addEventListener('click', async function(){
                if (!await showConfirm('Upload your local savings data to the cloud?')) return;
                try {
                    syncToBtn.disabled = true;
                    syncFromBtn && (syncFromBtn.disabled = true);
                    showProgress(true, 'Uploading data to cloud...');
                    showSyncFeedback('');
                    const result = await window.SupabaseSync.syncToDb(function(msg){ showProgress(true, msg); });
                    showProgress(false);
                    if (result && result.success) {
                        showSyncPopup('Sync Success', 'All Data Synced to Cloud Successfully', false);
                        await updateSyncInfo();
                    } else {
                        showSyncPopup('Sync Failed', 'Upload to cloud failed', true);
                    }
                } catch (err) {
                    showProgress(false);
                    showSyncPopup('Sync Error', err.message || String(err), true);
                    showSyncFeedback('Sync failed: ' + (err.message || err), true);
                    console.error(err);
                } finally {
                    syncToBtn.disabled = false;
                    syncFromBtn && (syncFromBtn.disabled = false);
                }
            });
        }

        if (syncFromBtn) {
            syncFromBtn.addEventListener('click', async function(){
                // Default behavior: replace local data and push cloud after download
                const replaceLocal = true;
                const updateCloud = true;

                const confirmMsg = 'Download savings data from the cloud? This will REPLACE your local data and update the cloud after download.';
                if (!await showConfirm(confirmMsg)) return;
                try {
                    syncFromBtn.disabled = true;
                    syncToBtn && (syncToBtn.disabled = true);
                    showProgress(true, 'Downloading data from cloud...');
                    showSyncFeedback('');
                    const result = await window.SupabaseSync.syncFromDb({ replaceLocal: replaceLocal, pushCloud: updateCloud }, function(msg){ showProgress(true, msg); });
                    showProgress(false);
                    if (result && result.success) {
                        showSyncPopup('Sync Success', 'All Data Synced from Cloud Successfully', false);
                        // notify other pages
                        window.dispatchEvent(new Event('storage'));
                        await updateSyncInfo();
                    } else {
                        showSyncPopup('Sync Failed', result && result.message ? result.message : 'Download from cloud failed', true);
                    }
                } catch (err) {
                    showProgress(false);
                    showSyncPopup('Sync Error', err.message || String(err), true);
                    showSyncFeedback('Sync failed: ' + (err.message || err), true);
                    console.error(err);
                } finally {
                    syncFromBtn.disabled = false;
                    syncToBtn && (syncToBtn.disabled = false);
                }
            });
        }

        // Load last sync info on open
        setTimeout(updateSyncInfo, 200);
    });
})();
