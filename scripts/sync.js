// Sync Data import/export logic
const exportBtn = document.getElementById('export-json');
const importInput = document.getElementById('import-json');
const importFeedback = document.getElementById('import-feedback');
const syncToDbBtn = document.getElementById('sync-to-db');
const syncFromDbBtn = document.getElementById('sync-from-db');
const syncFeedback = document.getElementById('sync-feedback');
const syncProgress = document.getElementById('sync-progress');
const syncProgressText = document.getElementById('sync-progress-text');
const syncInfoBox = document.getElementById('sync-info-box');
const lastSyncToDb = document.getElementById('last-sync-to-db');
const lastSyncFromDb = document.getElementById('last-sync-from-db');

// Show/hide progress indicator
function showProgress(show, message = 'Processing...') {
    if (show) {
        syncProgress.style.display = 'block';
        syncProgressText.textContent = message;
    } else {
        syncProgress.style.display = 'none';
    }
}

// Update sync info display
async function updateSyncInfo() {
    try {
        if (!window.SupabaseSync) {
            console.error('SupabaseSync not loaded');
            return;
        }

        const syncInfo = await window.SupabaseSync.getLastSyncInfo();
        
        if (syncInfo.lastSyncToDb) {
            lastSyncToDb.textContent = window.SupabaseSync.formatTimestamp(syncInfo.lastSyncToDb);
        } else {
            lastSyncToDb.textContent = 'Never';
        }

        if (syncInfo.lastSyncFromDb) {
            lastSyncFromDb.textContent = window.SupabaseSync.formatTimestamp(syncInfo.lastSyncFromDb);
        } else {
            lastSyncFromDb.textContent = 'Never';
        }

        syncInfoBox.style.display = 'block';
    } catch (error) {
        console.error('Error updating sync info:', error);
    }
}

// Show feedback message
function showFeedback(message, isError = false) {
    syncFeedback.textContent = message;
    syncFeedback.style.color = isError ? '#b91c1c' : '#16a34a';
}

// JSON Export/Import handlers (existing code)
exportBtn && exportBtn.addEventListener('click', () => {
    let toExport = {};
    if (window.SavingsStore && window.SavingsStore.getSavings) {
      toExport['po-investment'] = window.SavingsStore.getSavings();
    } else {
        for (let i = 0; i < localStorage.length; ++i) {
            const key = localStorage.key(i);
            toExport[key] = localStorage.getItem(key);
        }
    }
    // Encode JSON for safer transport
    function b64EncodeUnicode(str) { return btoa(unescape(encodeURIComponent(str))); }
    const encoded = 'ENCODED:' + b64EncodeUnicode(JSON.stringify(toExport, null, 2));
    const blob = new Blob([encoded], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'savings-tracker-backup.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 150);
});

importInput && importInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
      try {
        let raw = evt.target.result;
        // Detect encoded exports and decode
        if (typeof raw === 'string' && raw.startsWith('ENCODED:')) {
            function b64DecodeUnicode(str) { return decodeURIComponent(escape(atob(str))); }
            raw = b64DecodeUnicode(raw.slice('ENCODED:'.length));
        }
        const data = JSON.parse(raw);
        if (confirm('Importing will replace your current savings data. Continue?')) {
          // look for canonical key first, then legacy names
          const arr = data['po-investment'] || data['savings'] || data['savings-tracker-data'];
          if (arr && window.SavingsStore && window.SavingsStore.setAllSavings) {
            window.SavingsStore.setAllSavings(Array.isArray(arr) ? arr : []);
          } else {
            Object.keys(data).forEach(key => localStorage.setItem(key, typeof data[key]==='string'?data[key]:JSON.stringify(data[key])));
          }
            if(window.SavingsStore && window.SavingsStore.listenToStorageChanges) {
              window.dispatchEvent(new Event('storage'));
            }
            importFeedback.textContent = 'Import successful!';
            importFeedback.style.color = '#16a34a';
        } else { importFeedback.textContent=''; }
      } catch (err) {
        importFeedback.textContent = 'Failed to import: ' + err;
        importFeedback.style.color = '#b91c1c';
      }
    };
    reader.readAsText(file);
});

// Cloud Sync handlers
syncToDbBtn && syncToDbBtn.addEventListener('click', async () => {
    if (!confirm('Upload your local savings data to the cloud? This will sync all your local data to the cloud.')) {
        return;
    }

    try {
        syncToDbBtn.disabled = true;
        syncFromDbBtn.disabled = true;
        showProgress(true, 'Uploading data to cloud...');
        syncFeedback.textContent = '';

        const result = await window.SupabaseSync.syncToDb((message) => {
            syncProgressText.textContent = message;
        });

        showProgress(false);

        if (result.success) {
            showFeedback(`✓ ${result.message}`);
            await updateSyncInfo();
        } else {
            showFeedback(`✗ ${result.message}`, true);
        }
    } catch (error) {
        showProgress(false);
        showFeedback(`✗ Sync failed: ${error.message}`, true);
        console.error('Sync to DB error:', error);
    } finally {
        syncToDbBtn.disabled = false;
        syncFromDbBtn.disabled = false;
    }
});

syncFromDbBtn && syncFromDbBtn.addEventListener('click', async () => {
    if (!confirm('Download savings data from the cloud? This will REPLACE your local data and update the cloud.')) {
        return;
    }

    try {
        syncToDbBtn.disabled = true;
        syncFromDbBtn.disabled = true;
        showProgress(true, 'Downloading data from cloud...');
        syncFeedback.textContent = '';

        const result = await window.SupabaseSync.syncFromDb((message) => {
            syncProgressText.textContent = message;
        });

        showProgress(false);

        if (result.success) {
            showFeedback(`✓ ${result.message}`);
            await updateSyncInfo();
            // Trigger storage event to update other pages
            if (window.SavingsStore && window.SavingsStore.listenToStorageChanges) {
                window.dispatchEvent(new Event('storage'));
            }
        } else {
            showFeedback(`✗ ${result.message}`, true);
        }
    } catch (error) {
        showProgress(false);
        showFeedback(`✗ Sync failed: ${error.message}`, true);
        console.error('Sync from DB error:', error);
    } finally {
        syncToDbBtn.disabled = false;
        syncFromDbBtn.disabled = false;
    }
});

// Initialize: Load sync info on page load
document.addEventListener('DOMContentLoaded', () => {
    updateSyncInfo();
});

