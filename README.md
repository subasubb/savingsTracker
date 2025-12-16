# Savings Tracker 🐷

[![Status](https://img.shields.io/badge/status-stable-green)](README.md) [![Progress Modal](https://img.shields.io/badge/progress-modal-enabled-blue)](sync-portal.html)

A compact static web app to manage PO Investments and Private Loans with optional cloud sync via Supabase.

---

## 🎯 Quick highlights
- Clean static UI (HTML + CSS + vanilla JS)
- Local stores for quick offline usage (`localStorage` + store wrappers)
- Cloud sync to Supabase with a **centered progress modal** and **smooth, aggregated percent** feedback
- Accessibility-minded modals (ARIA + focus trap)

---

## 🚀 Open the app (locally)
- Open the **homepage**: `index.html` in your browser (double-click the file), or serve the folder and visit the root:

```bash
# from project root
python -m http.server 8000
# then open http://localhost:8000/
# direct link to sync UI: http://localhost:8000/sync-portal.html
```

> Tip: For the sync UI, open `sync-portal.html` directly: it includes Export/Import and Cloud Sync controls.

---

## 📸 Diagram — data flow & progress

Below is a simple visual that shows how the app syncs and reports progress.

<!-- Simple inline SVG diagram -->
<div>
<svg width="640" height="140" viewBox="0 0 640 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sync flow diagram">
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
      <path d="M0 0 L8 4 L0 8 z" fill="#2563eb" />
    </marker>
  </defs>
  <rect x="12" y="14" rx="8" ry="8" width="180" height="110" fill="#f8fafc" stroke="#e2e8f0" />
  <text x="24" y="42" font-family="sans-serif" font-size="14" fill="#0f172a">Browser / UI</text>
  <text x="24" y="62" font-family="sans-serif" font-size="13" fill="#374151">index.html · sync-portal.html</text>

  <rect x="230" y="14" rx="8" ry="8" width="180" height="110" fill="#fff7ed" stroke="#fde68a" />
  <text x="246" y="42" font-family="sans-serif" font-size="14" fill="#7c2d12">Supabase REST</text>
  <text x="246" y="62" font-family="sans-serif" font-size="13" fill="#92400e">po_investment · loan_table_data</text>

  <rect x="448" y="14" rx="8" ry="8" width="180" height="110" fill="#f0fdf4" stroke="#bbf7d0" />
  <text x="462" y="42" font-family="sans-serif" font-size="14" fill="#14532d">Server / DB</text>
  <text x="462" y="62" font-family="sans-serif" font-size="13" fill="#166534">Postgres (supabase)</text>

  <line x1="192" y1="70" x2="228" y2="70" stroke="#2563eb" stroke-width="2" marker-end="url(#arrow)" />
  <text x="206" y="86" font-family="sans-serif" font-size="12" fill="#0f172a">Upload / Download</text>

  <line x1="410" y1="70" x2="448" y2="70" stroke="#16a34a" stroke-width="2" marker-end="url(#arrow)" />
  <text x="428" y="86" font-family="sans-serif" font-size="12" fill="#0f172a">Persist</text>

  <rect x="260" y="96" rx="6" ry="6" width="120" height="32" fill="#eef2ff" stroke="#c7d2fe" />
  <text x="292" y="116" font-family="sans-serif" font-size="12" fill="#3730a3">Progress: aggregated %</text>
</svg>
</div>

> The UI shows a single, aggregated percent during sync (centered modal) — per-step details are used internally for accurate smoothing, but the user sees an overall progress percentage to avoid confusing jumps.

---

## 🧭 Where to look in the code
- `sync-portal.html` — page and layout for sync + progress modal
- `scripts/sync-portal.js` — modal, showProgress(), accessibility
- `scripts/database-queries.js` — upload/download implementation (now chunked + unit-based progress)
- `scripts/supabase-sync.js` — orchestrates sync and maps child progress into an overall range

---

## 🧪 Quick tests & QA
- Simulate progress in the console:

```js
showProgress(true, {percent: 0});
let p = 0; const t = setInterval(() => { p = Math.min(100, p + Math.round(Math.random()*8+3)); showProgress(true, {percent: p}); if (p >= 100) { clearInterval(t); setTimeout(() => showProgress(false), 600); } }, 250);
```

- Run an actual sync and watch the centered modal: `Sync to Cloud` / `Sync from Cloud` on `sync-portal.html`.

---

## 🤝 Contributing
Small improvements welcome — e.g., nicer animations, smaller CHUNK_SIZE for smoother progress, or a simulation page. Please open an issue or create a pull request.

---

If you'd like, I can also add a **demo/simulator page** (`demo/sync-sim.html`) that exercises the modal and progress bar automatically for visual QA — want me to add that? This README omits an explicit license section per your request.
