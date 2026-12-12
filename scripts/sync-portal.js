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

    // Small utility helpers to show/hide elements and maintain ARIA
    function showEl(el) {
        if (!el) return;
        // clear inline display so stylesheet controls visibility
        try { if (el.style) el.style.display = ''; } catch (e) {}
        el.classList && el.classList.remove('hidden');
        el.hidden = false;
        el.setAttribute && el.setAttribute('aria-hidden', 'false');
    }
    function hideEl(el) {
        if (!el) return;
        // ensure hidden regardless of stylesheet
        try { if (el.style) el.style.display = 'none'; } catch (e) {}
        el.classList && el.classList.add('hidden');
        el.hidden = true;
        el.setAttribute && el.setAttribute('aria-hidden', 'true');
    }

    // Basic focus trap for modal dialogs (returns cleanup fn)
    function trapFocus(modal) {
        if (!modal) return function(){};
        const selector = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';
        const focusables = Array.from(modal.querySelectorAll(selector)).filter(el => el.offsetParent !== null);
        const first = focusables[0] || modal;
        const last = focusables[focusables.length - 1] || modal;
        const prevActive = document.activeElement;
        first.focus && first.focus();
        function keyHandler(e) {
            if (e.key === 'Escape') {
                e.preventDefault();
                // Let callers handle closing; dispatch an event
                modal.dispatchEvent(new CustomEvent('modal:escape'));
            }
            if (e.key === 'Tab') {
                if (focusables.length === 0) { e.preventDefault(); return; }
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault(); last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault(); first.focus();
                }
            }
        }
        document.addEventListener('keydown', keyHandler);
        return function cleanup() {
            document.removeEventListener('keydown', keyHandler);
            try { prevActive && prevActive.focus && prevActive.focus(); } catch (e) { /* ignore */ }
        };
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

        showEl(overlay);
        showEl(dialog);

        // focus trap
        let cleanupTrap = trapFocus(panel);

        const closeBtn = dialog.querySelector('#sync-popup-close');
        if (closeBtn) {
            const handleClose = () => {
                hideEl(overlay);
                hideEl(dialog);
                // clear panel styling
                panel.style.backgroundColor = '';
                panel.style.borderLeft = '';
                // Restore original dialog HTML
                restoreOriginalDialog();
                closeBtn.removeEventListener('click', handleClose);
                cleanupTrap && cleanupTrap();
            };
            closeBtn.addEventListener('click', handleClose);
            // close on Escape via modal event
            panel.addEventListener('modal:escape', handleClose, { once: true });
        }
    }
    
    function showSyncFeedback(msg, isError) {
        const el = document.getElementById('sync-feedback');
        if (!el) return;
        el.textContent = msg;
        el.style.color = isError ? '#b91c1c' : '#16a34a';
    }
    
    // showProgress accepts:
    // - showProgress(true, 'Message')
    // - showProgress(true, 42) // percent
    // - showProgress(true, {percent:42, message:'Uploading...'})
    // progressTrapCleanup: cleanup function when modal is shown
    let progressTrapCleanup = null;

    function showProgress(show, payload) {
        const progress = document.getElementById('sync-progress');
        const text = document.getElementById('sync-progress-text');
        const fill = document.getElementById('sync-progress-fill');
        const percentEl = document.getElementById('sync-progress-percent');
        const modal = document.getElementById('sync-progress-modal');
        const modalMsg = document.getElementById('sync-progress-modal-message');
        const modalFill = document.getElementById('sync-progress-modal-fill');
        const modalPercent = document.getElementById('sync-progress-modal-percent');
        const overlay = document.getElementById('dialog-overlay');

        if (!progress || !text || !fill || !percentEl) return;
        if (!show) {
            // hide inline
            hideEl(progress);
            fill.style.width = '0%';
            percentEl.textContent = '0%';
            // hide modal/overlay
            if (modal) {
                hideEl(modal);
                if (modalFill) modalFill.style.width = '0%';
                if (modalPercent) modalPercent.textContent = '0%';
            }
            if (overlay) hideEl(overlay);
            if (progressTrapCleanup) { progressTrapCleanup(); progressTrapCleanup = null; }
            return;
        }

        // Determine message and percent
        let percent = null;
        let message = '';
        if (typeof payload === 'number') percent = Math.max(0, Math.min(100, Math.round(payload)));
        else if (payload && typeof payload === 'object') {
            if (typeof payload.percent === 'number') percent = Math.max(0, Math.min(100, Math.round(payload.percent)));
            if (typeof payload.message === 'string') message = payload.message;
        } else if (typeof payload === 'string') {
            message = payload;
        }

        if (percent != null) {
            fill.style.width = percent + '%';
            percentEl.textContent = percent + '%';
            if (modalFill) modalFill.style.width = percent + '%';
            if (modalPercent) modalPercent.textContent = percent + '%';
            if (!message) message = percent < 100 ? `Processing ${percent}%` : 'Finishing...';
        }
        if (!message) message = 'Processing...';
        text.textContent = message;
        if (modalMsg) modalMsg.textContent = message;

        // Show inline progress only if no centered modal is used
        if (overlay && modal) {
            // Use centered modal for sync UX; hide inline to avoid duplicate/confusing info
            hideEl(progress);
            showEl(overlay);
            showEl(modal);
            // Use a concise message for modal during active progress
            if (modalMsg && percent != null && percent < 100) modalMsg.textContent = 'Sync in progress...';
            // trap focus on modal to prevent interactions while syncing
            if (!progressTrapCleanup) progressTrapCleanup = trapFocus(modal);
        } else {
            showEl(progress);
        }
    }
    function showDialog(cb) {
        const overlay = document.getElementById('dialog-overlay');
        const dialog = document.getElementById('confirm-dialog');
        if (!dialog) { cb(false); return; }
        showEl(overlay);
        showEl(dialog);
        let cleanupTrap = trapFocus(dialog);
        const yes = document.getElementById('dialog-confirm');
        const no = document.getElementById('dialog-cancel');
        function cleanup() {
            hideEl(overlay);
            hideEl(dialog);
            cleanupTrap && cleanupTrap();
            yes.removeEventListener('click', onYes);
            no.removeEventListener('click', onNo);
        }
        function onYes() { cleanup(); cb(true); }
        function onNo() { cleanup(); cb(false); }
        yes.addEventListener('click', onYes);
        no.addEventListener('click', onNo);
        // Also close on Escape from modal
        dialog.addEventListener('modal:escape', onNo, { once: true });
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
            showEl(overlay);
            showEl(dialog);
            let cleanupTrap = trapFocus(dialog);

            function cleanup() {
                hideEl(overlay);
                hideEl(dialog);
                cleanupTrap && cleanupTrap();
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
            // Close on Escape
            dialog.addEventListener('modal:escape', onNo, { once: true });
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
            hideEl(document.getElementById('dialog-overlay'));
            hideEl(document.getElementById('confirm-dialog'));
        });
        document.getElementById('dialog-confirm').addEventListener('click', function(){
            if (!importFile) return;
            const type = document.getElementById('sync-type').value;
            importData(type, importFile);
            importFilename.textContent = '';
            importFile = null;
            // Ensure modal is closed
            hideEl(document.getElementById('dialog-overlay'));
            hideEl(document.getElementById('confirm-dialog'));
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
                    if (toSmall) { showEl(toSmall); try { toSmall.style.display = 'flex'; } catch(e) {} }
                    if (fromSmall) { showEl(fromSmall); try { fromSmall.style.display = 'flex'; } catch(e) {} }
                } else if (window.DatabaseQueries && window.DatabaseQueries.getLastSyncInfo) {
                    const info = await window.DatabaseQueries.getLastSyncInfo();
                    const toEl = document.getElementById('last-sync-to-db');
                    const fromEl = document.getElementById('last-sync-from-db');
                    const toSmall = document.getElementById('sync-info-to');
                    const fromSmall = document.getElementById('sync-info-from');
                    if (toEl) toEl.textContent = info.last_sync_to_db ? (new Date(info.last_sync_to_db)).toLocaleString() : 'Never';
                    if (fromEl) fromEl.textContent = info.last_sync_from_db ? (new Date(info.last_sync_from_db)).toLocaleString() : 'Never';
                    if (toSmall) { showEl(toSmall); try { toSmall.style.display = 'flex'; } catch(e) {} }
                    if (fromSmall) { showEl(fromSmall); try { fromSmall.style.display = 'flex'; } catch(e) {} }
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
                    if (toSmall) { showEl(toSmall); try { toSmall.style.display = 'flex'; } catch(e) {} }
                    if (fromSmall) { showEl(fromSmall); try { fromSmall.style.display = 'flex'; } catch(e) {} }
                }
            } catch (err) {
                console.warn('updateSyncInfo error', err);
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
