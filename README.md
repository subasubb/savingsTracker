# Savings Tracker

Savings Tracker is a web application to manage, visualize, and track family or personal savings.  
It supports savings entry, maturity alerts, tax calculation (India-specific), portfolio summaries, graphical analysis, and seamless export/import of your data.

## Features

- **Savings Management**: Add, edit, and track savings by person, amount, type, interest, and maturity date
- **Maturity Alerts**: Automatic alerts for investments maturing in the next 30 days
- **Family Summary**: Table and summary of all current investments and interest earned
- **Details by Person**: View all savings activities and maturities for each person
- **Tax Calculator**: Compare income tax under old/new regimes following Indian rules (FY-selectable)
- **Graph Views**: Comparison graph by every FY Interest and Invested amount
- **Export/Import**: Easily backup or restore all your data as a .json file (supports sharing data across devices)
- **Mobile & Desktop Ready**: Fully responsive design for any device
- **Private & Secure**: No login, no server, everything stays in your browser

## How to Use

1. **Clone/Download** and open `index.html` (or deploy the folder to your favorite static hosting, e.g. Vercel, GitHub Pages)
2. Use navigation tabs to:
   - Add/manage savings
   - View summaries and graphs
   - Compute your taxes (Tax tab)
   - Sync your data (Sync Data tab)
3. **Data Backup/Sync**:  
   Use the Sync Data tab to export or import your savings data between browsers/devices, because no DB is used

## Tech Stack

- HTML + CSS (fully custom, no frameworks)
- Vanilla JavaScript (modular, organized in `/scripts`)
- **No server/backend required**

## Structure

- `index.html` - Family overview
- `manage.html` - Add/update savings
- `details.html` - Person-wise summaries
- `tax.html` - Tax calculation
- `graph.html` - Charts/graphs
- `export.html` - Export savings preview
- `fy.html` - Financial year interest schedule
- `sync.html` - Import/export all data

## Responsive Design

- Works on any screen: mobile/tablet/desktop
- Buttons, forms, alerts, tables adapt for small or large layouts

---