# Savings Tracker

Savings Tracker is a web application to manage, visualize, and track family or personal savings.  
It supports savings entry, maturity/interest alerts, tax calculation, portfolio summaries, configurable charts, and seamless export/import of your data.

## Features

- **Savings Management**: Add, edit, and track savings by person, amount, type, investment date, interest, and maturity date
- **Alerts**: Automatic maturity and interest alerts with configurable windows, duration, maximum notifications, and SCSS quarterly treatment
- **Home Summary**: “Home” page shows cumulative active invested amount and current FY interest for each person
- **Details by Person**: FY-filtered savings tables and customizable FY comparison charts (type & colors)
- **Tax Calculator**: Compare income tax under old/new regimes following Indian rules (FY-selectable)
- **Graph Views**: Whole-portfolio charts with configurable types/colors
- **Export/Import**: Easily back up or restore data as JSON (keep browsers/devices in sync without a DB)
- **Mobile & Desktop Ready**: Fully responsive design for any device
- **Private & Secure**: No login, no server—everything stays in your browser
- **Settings**: Central place to configure alert behavior, chart types, and colors

## How to Use

1. **Clone/Download** and open `index.html` (or deploy the folder to static hosting such as Vercel or GitHub Pages).
2. Use the navigation tabs to:
   - Manage savings (`Manage`)
   - View per-person summaries & FY comparisons (`Savings Summary`)
   - Review home dashboard aggregates (`Home`)
   - Export the complete data in csv file(`Export`)
   - Run the tax calculator (`Tax Calculator`)
   - Configure alerts and charts (`Settings`)
   - Sync data via export/import (`Sync Data`)
3. **Data Backup/Sync**:  
   Use the Sync Data tab to export/import the savings JSON and move it across browsers/devices.

## Tech Stack

- HTML + CSS (fully custom, no frameworks)
- Vanilla JavaScript (modular, organized in `/scripts`)
- **No server/backend required**

## Structure

- `index.html` - Home dashboard
- `manage.html` - Add/update savings
- `details.html` - Person-wise summaries with FY filters and charts
- `tax.html` - Tax calculation
- `graph.html` - Portfolio charts/dashboard
- `fy.html` - Financial year interest schedule
- `export.html` - Export savings preview
- `sync.html` - Import/export (data sync)
- `settings.html` - Alerts and chart configuration

## Responsive Design

- Works on mobile, tablet, and desktop
- Buttons, forms, alerts, and tables adapt to small or large layouts

---