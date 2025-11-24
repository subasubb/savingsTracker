// Sync Data import/export logic
const exportBtn = document.getElementById('export-json');
const importInput = document.getElementById('import-json');
const importFeedback = document.getElementById('import-feedback');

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
    const blob = new Blob([JSON.stringify(toExport, null, 2)], {type: 'application/json'});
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
        const data = JSON.parse(evt.target.result);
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
