# Savings Tracker - Module Summary & Functionality Guide

## Table of Contents
1. [Core Data Stores](#core-data-stores)
2. [PO Investment Modules](#po-investment-modules)
3. [Loans Management Modules](#loans-management-modules)
4. [Feature Modules](#feature-modules)
5. [Cloud Sync Modules](#cloud-sync-modules)
6. [Utility Modules](#utility-modules)

---

## Core Data Stores

### dataStore.js
**Location:** `scripts/dataStore.js`

**Purpose:** Central repository for all PO investment data in localStorage

**Key Functions:**

```javascript
// Person Management
getPersonNames()              // Return array of all unique people
addPerson(name)               // Add new person
removePerson(name)            // Delete person (if no savings)

// Savings CRUD
getAllSavings()               // Return all savings records
getSavingsByPerson(name)      // Filter savings by person
addSaving(obj)                // Create new saving record
updateSaving(id, updates)     // Modify existing saving
deleteSaving(id)              // Remove saving record

// Savings Metadata
getSavingsTypes()             // Get custom list of saving types
setSavingsTypes(arr)          // Update saving types list
getInterestTypes()            // Get interest type options
setInterestTypes(arr)         // Update interest type list

// Data Queries
getTotalInvestmentByPerson(name)    // Sum of all amounts for person
getActiveMaturityDates(person)      // Upcoming maturity dates
getMaturityAlerts()                 // Savings near maturity

// Data Management
exportData()                  // Return JSON of all data
importData(json)              // Load data from JSON
applyMigrations()             // Handle localStorage schema changes
clearAllData()                // Wipe all savings (with confirmation)

// Event Handling
listenToStorageChanges(callback)   // Fire callback on any change
```

**Data Schema:**
```json
{
  "savings": [
    {
      "id": "uuid",
      "person": "John Doe",
      "amount": 10000,
      "investmentDate": "2024-01-15",
      "maturityDate": "2025-01-15",
      "interestPercent": 6.5,
      "interestType": "Annual",
      "savingsType": "Post Office Savings Scheme",
      "notes": "Senior Citizen Scheme"
    }
  ],
  "people": ["John Doe", "Jane Doe"],
  "savingsTypes": ["SCSS", "POMIS", "NSC", "KVP"],
  "interestTypes": ["Annual", "Quarterly"]
}
```

**Usage Example:**
```javascript
// Add a new saving
const saving = {
  person: 'John Doe',
  amount: 50000,
  investmentDate: '2024-12-12',
  maturityDate: '2026-12-12',
  interestPercent: 7.5,
  interestType: 'Quarterly'
};
dataStore.addSaving(saving);

// Listen for changes
dataStore.listenToStorageChanges(() => {
  const totals = dataStore.getTotalInvestmentByPerson('John Doe');
  console.log('Total investment:', totals);
});
```

---

### loansStore.js
**Location:** `scripts/loansStore.js`

**Purpose:** Central repository for all loan data in localStorage

**Key Functions:**

```javascript
// Loan CRUD
getLoans()                    // Return all active loans
addLoan(obj)                  // Create new loan record
updateLoan(id, updates)       // Modify loan details
deleteLoan(id)                // Remove loan record
getLoansByPerson(name)        // Filter loans by person

// Loan Closure
getClosedLoans()              // Return all closed/partial closures
recordClosure(loanId, data)   // Record partial closure
markLoanClosed(id)            // Mark loan as fully closed
getClosedLoansByPerson(name)  // Filter closures by person

// Interest Tracking
recordMonthlyInterest(loanId, date, amount)   // Log interest payment
getInterestHistory(loanId)    // Get all interest records
getMonthlyInterest(month)     // Interest for specific month

// Calculations
calculateMonthlyInterest(loan, month)   // Prorate interest by days
getTotalLoanAmount()          // Sum of all active loans
getTotalInterestDue()         // Current month interest total

// Data Management
exportData()                  // Return JSON of all loans
importData(json)              // Load data from JSON
clearAllData()                // Wipe all loans (with confirmation)

// Event Handling
listenToStorageChanges(callback)   // Fire callback on any change
```

**Data Schema:**
```json
{
  "loans": [
    {
      "id": "uuid",
      "person": "John Doe",
      "amount": 100000,
      "date": "2024-01-01",
      "interestPercent": 12,
      "closed": false,
      "documents": "Promissory Note signed"
    }
  ],
  "closed_loans": [
    {
      "id": "uuid",
      "loanId": "parent_loan_uuid",
      "closedAmount": 50000,
      "closedDate": "2024-06-01",
      "interestAmount": 6000
    }
  ],
  "interest_history": [
    {
      "id": "uuid",
      "loanId": "loan_uuid",
      "month": "2024-12",
      "amount": 1000,
      "paidDate": "2024-12-05"
    }
  ]
}
```

**Usage Example:**
```javascript
// Add a new loan
const loan = {
  person: 'John Doe',
  amount: 200000,
  date: '2024-12-01',
  interestPercent: 10
};
loansStore.addLoan(loan);

// Record monthly interest payment
loansStore.recordMonthlyInterest(loanId, '2024-12', 2000);

// Mark as closed
loansStore.markLoanClosed(loanId);
```

---

## PO Investment Modules

### index.html / index.js
**Purpose:** Home dashboard - family savings overview

**Functionality:**
- Displays summary table of all savings grouped by person
- Shows total investment per person
- Shows current FY interest per person
- Shows maturity dates status
- Click to view detailed person savings summary
- Real-time updates on data changes

**UI Components:**
```
┌─────────────────────────────────────┐
│   Family Savings Summary Table      │
├─────────────────────────────────────┤
│ Person   │ Total  │ FY Interest │ ... │
│ John     │ 500k   │ 35k         │ View│
│ Jane     │ 300k   │ 21k         │ View│
└─────────────────────────────────────┘
```

**Features:**
- ✅ Sortable columns
- ✅ Data masking (****) with toggle
- ✅ Real-time totals
- ✅ Responsive table

---

### manage.html / manage.js
**Purpose:** Add, edit, delete individual savings records

**Functionality:**
- Form to enter saving details
- Validation (required fields, dates, amounts)
- CRUD operations via dataStore
- Custom people/types dropdown (extensible)
- Date picker integration
- Error messages and success feedback

**Form Fields:**
```
├─ Person (dropdown)
├─ Amount (₹)
├─ Investment Date (picker)
├─ Maturity Date (picker)
├─ Interest Rate (%)
├─ Interest Type (Annual/Quarterly)
├─ Savings Type (SCSS/POMIS/etc.)
├─ Notes (optional)
└─ [Add] [Clear] buttons
```

**Validation Rules:**
- Person: Required
- Amount: Positive number, required
- Dates: Investment ≤ Maturity, valid format
- Interest: 0-20%, required if not fixed
- Future: Can add past or future savings

**Usage:**
- Click "Manage" from home
- Fill form
- Click "Add" or "Update"
- Record added to localStorage
- All pages refresh automatically

---

### details.html / details.js
**Purpose:** Person-wise detailed savings summary with FY breakdown

**Functionality:**
- Select person from dropdown
- Show all savings for that person
- Show totals (active principal, current FY interest)
- FY filtering and selection
- Comparison mode (show multiple FY)
- Maturity status indicators
- Data masking toggle

**Display:**
```
┌──────────────────────────────────┐
│ Person Summary: John Doe        │
├──────────────────────────────────┤
│ [FY Filter: 2024-25]            │
├──────────────────────────────────┤
│ Saving Type  │ Amount  │ Maturity │
│ SCSS         │ 100k    │ Active   │
│ POMIS        │ 200k    │ 2025-05  │
└──────────────────────────────────┘
│ Totals: Principal: 300k, Interest: 21k
```

**Features:**
- ✅ FY-based interest calculation
- ✅ Maturity date highlighting (1 month before red)
- ✅ Quick add new saving button
- ✅ Individual saving edit/delete
- ✅ Export to CSV
- ✅ Data masking

---

### person.html / person.js
**Purpose:** Individual savings portfolio view with detailed breakdown

**Functionality:**
- Full savings record for one person
- Edit inline or modal
- Interest accrual timeline
- Maturity forecasting
- Comparison with previous FY
- Notes and documentation

**Display:**
```
┌──────────────────────────────────┐
│ John Doe's Portfolio            │
├──────────────────────────────────┤
│ Investment    │ Amount  │ Maturity │ Interest
│ 2024-01-15    │ 100k    │ 2024-12  │ 7.5k
│ 2024-06-10    │ 200k    │ 2026-06  │ Active
└──────────────────────────────────┘
│ Total: 300k | FY Interest: 21k
```

---

### graph.html / graph.js
**Purpose:** Visual charts of savings distribution

**Functionality:**
- Doughnut chart: Savings by type
- Timeline chart: Interest accrual over months
- Customizable colors (via settings)
- Breakdown by person
- Export chart as image

**Chart Types:**
- **Doughnut:** Each slice = saving type (₹ amount)
- **Line:** Month-by-month interest growth
- **Bar:** Comparison across people

**Interactive:**
- Hover for details
- Click legend to hide/show series
- Zoom & pan (Chart.js native)
- Download chart image

---

### fy.html / fy.js
**Purpose:** Financial year interest schedule

**Functionality:**
- Select FY (Apr 1 - Mar 31)
- Show all interest events for that FY
- Timeline view with dates
- Monthly aggregation
- Projection for remaining months
- Total interest for FY

**Display:**
```
┌─────────────────────────────────┐
│ FY 2024-25 Interest Schedule    │
├─────────────────────────────────┤
│ Apr 1   │ John (SCSS) │ 1250    │
│ Jun 1   │ John (Qtr)  │ 2500    │
│ Jul 1   │ Jane (POMIS)│ 1875    │
├─────────────────────────────────┤
│ Month  │ Interest │ Cumulative  │
│ April  │ 4,125    │ 4,125       │
│ May    │ 4,125    │ 8,250       │
└─────────────────────────────────┘
```

---

### interestFY.js
**Purpose:** Core interest calculation engine

**Key Functions:**

```javascript
// Main Interest Calculation
generateAllInterestEvents(savings)
// Input: Array of savings records
// Output: Array of {savingId, date, amount, type, fyLabel}
// Handles: Quarterly, Annual, maturity, FY boundaries

// FY Boundaries
getFyBoundsForDate(date)
// Input: Date object or ISO string
// Output: {start, end, label} e.g., "2024-25"

// Maturity Check
isMaturityWithinFY(savingDate, maturityDate, fy)
// Check if saving matures in given FY

// Interest Aggregation
aggregateInterestByFY(savings)
// Returns: {fy1: total, fy2: total, ...}

// Prorated Calculation
calculateProratedInterest(amount, percent, startDate, endDate)
// For partial year holdings
```

**Calculation Logic:**

```
For each saving:
  1. Calculate years of holding
  2. If matured before FY end:
     - Calculate interest only up to maturity
  3. If quarterly:
     - Generate 4 events per year
     - Adjust for odd months
  4. If annual:
     - Generate 1 event per year
  5. Filter to requested FY
  6. Prorate partial months

Example:
  Saving: ₹100,000 @ 6% annual, invested 15-Jan-2024
  FY 2024-25 (Apr-Mar):
    Apr: 13 days × (6% ÷ 365) = ₹214
    May-Mar: Full months × (6% ÷ 12) = ₹5,000
    Total: ₹5,214
```

---

### tax.html / tax.js
**Purpose:** Income tax calculation with regime comparison

**Functionality:**
- Select person and FY
- Auto-import FY interest from app
- Add other income and deductions
- Calculate tax under old & new regime
- Show tax difference and recommended regime
- Suggest additional investment amount

**Workflow:**
```
1. Select Person + FY
   ↓
2. Auto-populate interest from savings
   ↓
3. Enter income/deductions manually
   ↓
4. System calculates both regimes
   ↓
5. Display difference + recommendation
   ↓
6. Suggest investment to save tax
```

**Tax Slabs Implemented:**

**Old Regime (Resident < 60 years):**
- ₹0 - 2.5L: 0%
- ₹2.5L - 5L: 5%
- ₹5L - 10L: 20%
- ₹10L+: 30%

**New Regime (Resident < 60 years):**
- ₹0 - 3L: 0%
- ₹3L - 6L: 5%
- ₹6L - 9L: 10%
- ₹9L - 12L: 15%
- ₹12L - 15L: 20%
- ₹15L - 30L: 25%
- ₹30L+: 30%

**Deductions (Old Regime Only):**
- Section 80C (SCSS, NSC): Max ₹1.5L
- Section 80D (Insurance): Max ₹25k-50k
- HRA, LTA, etc.

**Output:**
```
┌────────────────────────────────────┐
│ Old Regime: ₹3,00,000             │
│ New Regime: ₹2,50,000             │
├────────────────────────────────────┤
│ SAVE ₹50,000 with New Regime       │
│                                    │
│ Investment Suggestion:             │
│ Add ₹50,000 to save ₹10,000 tax    │
└────────────────────────────────────┘
```

---

### export.html / export.js
**Purpose:** Data backup and export

**Functionality:**
- CSV export (all savings, by person, by type)
- JSON export (complete data dump)
- File download to computer
- Date filtering (date range export)
- Custom column selection

**Export Formats:**

**CSV Columns:**
```
Person, Amount, Investment Date, Maturity Date, 
Interest %, Type, Saving Type, Notes
```

**JSON Structure:**
```json
{
  "exportDate": "2024-12-12",
  "exportedBy": "index.html",
  "data": {
    "savings": [...],
    "people": [...],
    "types": [...]
  }
}
```

**Usage:**
- Click "Export" from navigation
- Choose format (CSV/JSON)
- Select filters if any
- Click "Download"
- File saved to Downloads folder

---

### report.html / report.js
**Purpose:** Comprehensive financial reporting and analytics

**Functionality:**
- Year-over-year comparison
- Growth tracking
- Interest earned totals
- Maturity upcoming list
- PDF report generation (if supported)
- Charts with statistics

**Reports:**

1. **Summary Report:**
   - Total invested
   - Total interest earned
   - Average return %
   - By person breakdown

2. **Maturity Report:**
   - Upcoming 1yr maturity list
   - Alert zones
   - Reinvestment calculator

3. **Growth Report:**
   - YoY comparison
   - Month-by-month growth
   - Projected values

4. **Tax Report:**
   - Taxable interest per person
   - By FY breakdown
   - Export for tax filing

---

### settings.html
**Purpose:** PO Investment module configuration

**Settings Available:**

```
┌─ Alerts ──────────────────────────┐
│ Maturity Alert Window: [30] days  │
│ Max Notifications: [5] per alert  │
│ Email alerts: [OFF]               │
├─ Chart Settings ──────────────────┤
│ Default Chart Type: [Doughnut]    │
│ Color Palette: [Random/Preset]    │
│ Export Chart Quality: [High]      │
├─ Data Settings ───────────────────┤
│ Default Person: [Select...]       │
│ Default Saving Type: [SCSS]       │
│ Default Interest Type: [Quarterly]│
├─ Import/Export ───────────────────┤
│ [Import JSON] [Export JSON]       │
│ [Clear All Data]                  │
└───────────────────────────────────┘
```

**Features:**
- ✅ Persistent settings in localStorage
- ✅ Reset to defaults button
- ✅ Import/export settings as JSON
- ✅ Data backup & restore

---

## Loans Management Modules

### loans.html / loans.js
**Purpose:** Loans dashboard - list all active loans

**Functionality:**
- Table of all active loans
- Sortable columns (name, amount, interest)
- Monthly interest due column
- Quick actions (Edit, Close, View)
- Add new loan button
- Filter by person

**Display:**
```
┌────────────────────────────────────┐
│ Active Loans List                  │
├────────────────────────────────────┤
│ Person   │ Amount  │ Interest │ Due │
│ John     │ 100k    │ 10%      │ 833 │
│ Jane     │ 200k    │ 12%      │ 2000│
└────────────────────────────────────┘
```

---

### loans-manage.html / loans-person.js
**Purpose:** Add, edit, delete loans with full workflow

**Functionality:**
- Add new loan with form validation
- Edit existing loan details
- Record monthly interest payments
- Record partial closures
- Mark loan as fully closed
- Document tracking (yes/no)
- Notes and history

**Form Fields:**
```
├─ Person (dropdown)
├─ Amount (₹)
├─ Date (picker)
├─ Monthly Interest (%)
├─ Documents (checkbox)
├─ Notes (textarea)
└─ [Add] [Update] buttons
```

**Loan Lifecycle UI:**
```
Active Loan
  ↓
[Record Payment] → Payment logged
  ↓
[Partial Closure] → Create closed_loan entry, update remaining amount
  ↓
[Mark Closed] → Set closed=true, archive
  ↓
View in history
```

---

### loans-summary.html / loans-summary.js
**Purpose:** Aggregate loan statistics by person

**Functionality:**
- Summary table: Person, Total loan, Total interest, Monthly due
- Sortable columns
- Click "View" to see individual loan details
- Real-time calculation of monthly interest
- Remaining loan amount (after closures)

**Display:**
```
┌──────────────────────────────────┐
│ Loan Summary by Person           │
├──────────────────────────────────┤
│ Person │ Total │ Interest │ View │
│ John   │ 300k  │ 3k/mo    │ ... │
│ Jane   │ 150k  │ 1.5k/mo  │ ... │
├──────────────────────────────────┤
│ Total: 450k | Monthly: 4.5k/mo  │
└──────────────────────────────────┘
```

---

### loans-person.html / loans-person.html
**Purpose:** Individual person's loan portfolio

**Functionality:**
- View all loans for selected person
- Edit each loan
- Record monthly interest
- Payment workflow
- Closure management
- Interest history timeline
- Remaining amount tracking

**Workflow:**
```
Select Person
  ↓
View all active loans (with remaining amount)
  ↓
For each loan:
  - View details
  - [Record Payment] → Enter amount + date
  - [Partial Close] → Amount reduces
  - [Full Close] → Move to archive
  ↓
View totals & monthly obligation
```

**Interest Calculation:**
```
Monthly Interest = (Loan Amount × Interest % ÷ 12)
Prorated = (Days held ÷ Days in month) × Monthly Interest

Example:
  Loan: ₹100k @ 10%
  Monthly = 100k × 10% ÷ 12 = ₹833
  If held 15 days = 15÷30 × 833 = ₹416
```

---

### loans-summary.html / loans-summary.js
**Purpose:** Aggregate loan statistics (duplicate summary page)

**Functionality:** (Same as above loans-summary)
- Summary table by person
- Sortable columns
- Data masking
- Quick view links

---

### loans-settings.html / loans-settings.js
**Purpose:** Loan module configuration

**Settings:**
```
┌─ Interest Settings ───────────────┐
│ Default Interest Rate: [10%]      │
│ Interest Calc Method: [Monthly]   │
│ Rounding: [Nearest rupee]         │
├─ Payment Tracking ───────────────┤
│ Track Documents: [YES]            │
│ Notify Monthly Due: [YES]         │
│ Due Date Reminder: [5] days       │
├─ Closure Settings ────────────────┤
│ Archive after X days: [90]        │
│ Partial Close Warning: [ON]       │
├─ Import/Export ───────────────────┤
│ [Import JSON] [Export JSON]       │
│ [Clear All Loans]                 │
└───────────────────────────────────┘
```

---

### loans-export.html / loans-export.js
**Purpose:** Export loan data

**Functionality:**
- CSV export (all loans, active/closed)
- JSON export (complete history)
- Date filtering
- Custom reports
- Payment history export

---

### loans-sync.html / loans-sync.js
**Purpose:** Cloud sync for loans data

**Functionality:**
- Upload loans to cloud
- Download from cloud
- Sync status indicator
- Last sync timestamp
- Manual/auto sync options

---

## Feature Modules

### graphUtils.js
**Purpose:** Chart utilities and helpers

**Functions:**
```javascript
generateChartColors(count)
// Returns: Array of n random RGB colors
// Used by: graph.js, fy.js

getChartConfig(type, data, options)
// Returns: Chart.js configuration object
// Presets for: doughnut, line, bar, pie

formatChartLabels(labels)
// Sanitize labels for Chart.js
// Remove special chars, limit length

getColorByType(type)
// Returns: Fixed color for saving/loan type
// Consistent colors across charts
```

---

### utils.js
**Purpose:** Shared utility functions

**Functions:**
```javascript
// Formatting
formatCurrency(value)           // ₹1,00,000.00
formatDate(value)               // DD-MM-YYYY
formatInterest(value)           // 7.50%
formatPercent(value)            // 7.5%

// Parsing
parseNumber(value)              // Safe number parse
parseDate(value)                // String to Date
parseCurrency(str)              // "₹1,00,000" → 100000

// CSV Export
exportCSV(headers, rows, filename)
// Create CSV blob and download

// Currency
guessCurrency()                 // Detect from locale
convertCurrency(amount, from, to)

// Misc
downloadBlob(blob, filename)    // Trigger file download
generateUUID()                  // Create unique ID
debounce(func, delay)           // Debounce function calls

// Data Masking
initTotalsMasking(box)          // Hide values as ****
toggleMaskValues(box)           // Show/hide toggle
```

**Exported to Global Scope:**
```javascript
window.formatCurrency = formatCurrency
window.parseNumber = parseNumber
// ... all functions globally accessible
```

---

### sidebar-toggle.js
**Purpose:** Mobile navigation sidebar

**Functions:**
```javascript
initSidebarToggle()
// Initialize sidebar toggle functionality
// Called on page load
// Stores collapsed state in localStorage
```

**Behavior:**
- On mobile (< 768px): Sidebar hidden by default
- Click toggle button: Show/hide sidebar
- Click link: Navigate and hide sidebar
- Desktop: Sidebar always visible
- Persists state across page reloads

---

## Cloud Sync Modules

### supabase-config.js
**Purpose:** Supabase REST API initialization

**Functions:**
```javascript
initSupabaseClient()
// Create fetch client with auth headers
// Uses environment variables or hardcoded config

getSupabaseHeaders()
// Returns: {Authorization, Content-Type, apikey}

getSupabaseUrl()
// Returns: API base URL
// Format: https://xxxx.supabase.co/rest/v1

getDeviceId()
// Returns: Unique UUID for this browser
// Stored in localStorage, persists across sessions
```

**Config:**
```javascript
const SUPABASE_URL = '...'      // Your Supabase URL
const SUPABASE_KEY = '...'      // Your Supabase anon key
const SUPABASE_REGION = '...'   // Deployment region
```

---

### supabase-sync.js
**Purpose:** High-level sync orchestration

**Functions:**
```javascript
uploadToCloud(options)
// Upload local data to cloud
// Options: {progressCallback, showNotification}
// Returns: Promise

downloadFromCloud(options)
// Download cloud data to local
// Options: {progressCallback, overwrite}
// Returns: Promise

syncBothWays(options)
// Cloud → Local, then Local → Cloud
// Merge conflict: Cloud wins
// Returns: Promise

getSyncStatus()
// Returns: {lastSync, deviceId, timestamp}

getConflictResolution()
// Returns: Merge strategy (cloud-first)
```

**Progress Callbacks:**
```javascript
progressCallback({
  step: 1,                    // 1-5
  total: 5,
  message: 'Uploading PO data...',
  percent: 20
})
```

---

### database-queries.js
**Purpose:** REST API CRUD operations

**Functions:**
```javascript
// PO Investment CRUD
getPOInvestments()
putPOInvestments(data)
deletePOInvestments()

// Loans CRUD
getLoans()
putLoans(data)
deleteLoans()

// Metadata
getMetadata(deviceId)
putMetadata(deviceId, data)

// 5-Step Upload Pattern
uploadData(poData, loanData, deviceId)
// Step 1: DELETE po_investment_sync
// Step 2: INSERT fresh PO records
// Step 3: DELETE loan_table_data_sync
// Step 4: INSERT fresh loan records
// Step 5: UPDATE sync_metadata
```

**REST Endpoints (Supabase):**
```
POST /rest/v1/po_investment_sync
POST /rest/v1/loan_table_data_sync
POST /rest/v1/sync_metadata
GET  /rest/v1/po_investment_sync
GET  /rest/v1/loan_table_data_sync
DELETE /rest/v1/po_investment_sync
```

---

### supabase-schema.sql
**Purpose:** Cloud database schema (PostgreSQL)

**Tables:**

```sql
-- Sync Metadata
CREATE TABLE sync_metadata (
  device_id UUID PRIMARY KEY,
  last_sync_time TIMESTAMP,
  app_version VARCHAR(10),
  created_at TIMESTAMP
);

-- PO Investments
CREATE TABLE po_investment_sync (
  id UUID PRIMARY KEY,
  device_id UUID,
  person VARCHAR(100),
  amount DECIMAL,
  investment_date DATE,
  maturity_date DATE,
  interest_percent DECIMAL,
  interest_type VARCHAR(20),
  savings_type VARCHAR(50),
  notes TEXT,
  created_at TIMESTAMP
);

-- Loans
CREATE TABLE loan_table_data_sync (
  id UUID PRIMARY KEY,
  device_id UUID,
  person VARCHAR(100),
  amount DECIMAL,
  date DATE,
  interest_percent DECIMAL,
  closed BOOLEAN,
  documents VARCHAR(255),
  created_at TIMESTAMP
);
```

---

### sync-portal.html / sync-portal.js
**Purpose:** Dual-panel sync UI

**Left Panel - Local Sync:**
```
┌──────────────────────────┐
│ Local Export/Import      │
├──────────────────────────┤
│ [Export as JSON]         │
│   ↓ Download to file     │
│ [Import from JSON]       │
│   ↓ Load from file       │
└──────────────────────────┘
```

**Right Panel - Cloud Sync:**
```
┌──────────────────────────┐
│ Cloud Sync               │
├──────────────────────────┤
│ Last Sync: 2024-12-12    │
│ Device ID: xxxx          │
│ [Upload to Cloud]        │
│ [Download from Cloud]    │
│ [Sync Both Ways]         │
│ ↓ Progress bar           │
│ ✓ Sync successful        │
└──────────────────────────┘
```

**Functionality:**
- Import/export JSON files
- Visual progress indicators
- Success/error messages
- Conflict resolution options
- Device identification

---

## Utility Modules

### styles.css
**Purpose:** Unified styling (1543 lines)

**Sections:**
```css
/* Core Layout */
body, .content, .main-grid

/* Sidebar Navigation */
.app-sidebar, .sidebar-link, .sidebar-collapsed

/* Forms & Inputs */
input, select, textarea, .form-group, .form-row

/* Tables & Lists */
table, tbody, thead, .responsive-table

/* Cards & Containers */
.card, .box, .section

/* Buttons */
button, .btn, .link-button, .totals-toggle

/* Modals & Dialogs */
.modal, .modal-content, .modal-buttons

/* Data Masking */
.maskable-value, .maskable-value.masked

/* Charts & Visualizations */
canvas, .chart-container

/* Responsive Design */
@media (max-width: 768px)
  - Mobile layout adjustments
  - Sidebar hidden by default
  - Single column forms
  - Touch-friendly buttons

/* Dark Mode Support */
@media (prefers-color-scheme: dark)
  - Dark theme colors
  - Adjusted contrast
  - Light text on dark bg

/* Animations & Transitions */
transition: filter, opacity, color
@keyframes fade-in, slide-in, pulse
```

**Color Scheme:**
```css
--primary: #4CAF50 (Green)
--secondary: #2196F3 (Blue)
--danger: #f44336 (Red)
--warning: #ff9800 (Orange)
--success: #4CAF50 (Green)
--text: #333
--bg: #fff
--border: #ddd
```

**Responsive Breakpoints:**
```css
Mobile:   < 480px
Tablet:   480px - 768px
Desktop:  768px - 1024px
Wide:     > 1024px
```

---

## Data Flow Summary

### Create (Add) Flow
```
User Input (Form)
  → Validation (manage.js / loans-person.js)
  → Data Store (dataStore.addSaving / loansStore.addLoan)
  → localStorage Updated
  → Storage Event Fired
  → All Listening Pages Re-render
  → UI Updated
```

### Read (Query) Flow
```
Page Load
  → Call dataStore.getAllSavings() / getLoans()
  → Render to HTML
  → Subscribe to storage changes
  → Real-time updates on any change
```

### Update (Edit) Flow
```
User Clicks Edit
  → Load record into form
  → User modifies fields
  → Validation
  → dataStore.updateSaving(id, updates)
  → Storage Updated
  → All pages refresh
```

### Delete Flow
```
User Clicks Delete
  → Confirmation dialog
  → dataStore.deleteSaving(id)
  → Storage Updated
  → Pages refresh without deleted record
```

### Sync Flow
```
User Clicks "Sync to Cloud"
  → Get current data from stores
  → Upload via 5-step pattern
  → Update sync metadata
  → Show success message
  → Timestamp recorded
```

---

## Common Tasks & Solutions

### Add a New Saving Type
```javascript
// In manage.html or settings
const types = dataStore.getSavingsTypes();
types.push('New Type');
dataStore.setSavingsTypes(types);
// Now available in dropdown
```

### Export All Data
```javascript
const data = dataStore.exportData();
const json = JSON.stringify(data);
const blob = new Blob([json], {type: 'application/json'});
downloadBlob(blob, 'savings-backup.json');
```

### Calculate FY Interest
```javascript
const savings = dataStore.getAllSavings();
const events = interestFY.generateAllInterestEvents(savings);
const fy202425 = events.filter(e => e.fyLabel === '2024-25');
const total = fy202425.reduce((sum, e) => sum + e.amount, 0);
console.log('FY 2024-25 Total Interest:', total);
```

### Record Loan Payment
```javascript
loansStore.recordMonthlyInterest(loanId, '2024-12', 833);
// Interest logged for December 2024
```

### Sync to Cloud
```javascript
supabaseSync.uploadToCloud({
  progressCallback: (progress) => {
    console.log(progress.message);
    updateProgressBar(progress.percent);
  }
});
```

---

## Summary

The Savings Tracker application is composed of 30+ modular JavaScript files that work together to provide:

1. **Data Layer:** Two centralized stores (dataStore, loansStore) manage all data
2. **Feature Modules:** Each HTML page has a corresponding JavaScript module
3. **Utilities:** Shared helpers for formatting, charting, exporting
4. **Cloud Sync:** Optional Supabase integration for backup/restore
5. **Responsive UI:** Works seamlessly on mobile, tablet, desktop
6. **Privacy First:** All data stored locally by default, cloud is optional

Each module is independent but communicates through standardized APIs, making it easy to extend, maintain, and debug.
