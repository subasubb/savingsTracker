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

## Loans Module (v2.x)

- The app now includes a Loans module (v2.0+) that supports recording loans, prorated monthly interest, and partial/complete closures.
- Closed/partial closures are stored separately under `closed_loans` so active loan records remain canonical. The summary and person pages subtract closed amounts from active totals.

How to use Loans features:

1. Open `loans-home.html` to view all loans and add new loan entries.
2. Click a person's name to open `loans-person.html?person=Name` to see that person's loans.
3. To record monthly interest, use the "Record Payment" workflow in the person's page; to partially or fully close a loan, use the "Close" action on a loan row which opens the Close modal.
4. The Close modal will default the close amount to the remaining active amount for that loan, recalculate prorated interest on amount/date change, and persist a `closed_loans` entry.
5. When cumulative closed amount equals the original loan amount, the canonical loan record is marked `closed` and will display as Closed in lists.

## Removing Test Artifacts

This repository previously contained several test pages and reports used during development. They have been removed from the distribution to keep the package production-ready. If you need test utilities, please check your branch history or re-add the following if required: `test-runner.html`, `verify-interest.html`, `e2e-test.html`, `accordion-diagnostic.html`, `accordion-simple-test.html`, and `TEST-REPORT.md`.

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