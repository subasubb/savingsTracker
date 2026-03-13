# Release Notes

## *v2.5.10* 
- Added: New page to track the page visit count
- Improved: Page load performance with deferred script loading for non-critical resources

## *v2.5.9*
- Added: Responsive layout for settings page with side-by-side visit statistics panel.
- Improved: Statistics panel styled with card background, border, and highlighted total count; collapsible details remain intact.
- Added: Media query ensures settings form and stats stack vertically on narrow viewports for better mobile usability.
- Fixed: Removed duplicate script tags and ensured Supabase config is loaded before page tracker.
- Changed: Base background color (`--color-bg`) updated to a slightly darker light-grey for gentler contrast.

## *v2.5.8*
- Added: Status column in the loan summary page and sort the active loans first.
- Alignment change and position change of tabs and bug fixes

## *v2.5.7*
- Fixed: Loan interest calculation now accounts for partial closures; interest for subsequent months is calculated on remaining principal, not full loan amount.
- Fixed: History retention field now always editable, independent of alert master switch.
- Improved: Page load performance with deferred script loading and idle-time notification generation.
- Optimized: All scripts now use `defer` attribute to prevent blocking HTML parsing; non-critical work scheduled with `requestIdleCallback`.

## *v2.5.6*
- Added: Persistent notification system with bell icon and badge across all pages.
- Improved: Settings screen UI with simplified alert controls; removed redundant toggle switches.
- Added: Notification history with separate unread/read sections; users can mark all as read or clear history.
- Added: Configurable notification history retention (days setting controls cleanup and ignore-list expiry).
- Fixed: Payment undo only available for paid records; properly restores loan state and clears undo history.

## *v2.5.5*
- Added: Undo button for payment records (visible in action column when status is Paid).
- Improved: Global CSS with smooth transitions, card elevation, and hover effects across all pages.
- Added: Modern styling enhancements: font smoothing, subtle shadows, lift-on-hover for cards, polished link interactions.
- Improved: Custom confirmation dialog for undo operations; undo data persisted across page navigation.

## *v2.5.4*
- Fixed: Column sorting for the Loans Home table now matches the `Loan Summary` table behavior (click headers to sort; arrows indicate direction).
- Improved: overall Loans Home UI (cleaner headers, sticky table head, polished status chips and modal).

## *v2.5.3*
- Fixed: Use recorded payment amounts for edited monthly payments; updated interest display in `loans-home.js`.
- Fixed: Current month status now shows **Due** (not Overdue) using month comparison.
- Fixed: Closed loans excluded from future interest lists; historical months up to the loan's close month will still show interest (if applicable).
- Removed: the `unpaid-interest-alert` toast/banner from Loans home (simplified UX).

## *v2.5.2*
- Improved UI and added colors to icons

## *v2.5.1*
- Fixed amount mismatch with next month interest
- Fixed progress bar in sync screen

## *v2.5.0*
- Added option to view previous and next month interest
- Fixed message popup window not displying properly

## *v2.4.2*
- Fixed Sync issue from Cloud

## *v2.4.1*
- Total summary values will be masked
- created architecture diagram and module summary document
- Minor Bug fixes

## *v2.4.0*
- Introduce sync to Cloud DB
- Bug fix and UI improvement

## *v2.3.4*
- Fixed roundOff issue for amount
- Export data will be encrypted
- Improved mobile view

## *v2.3.3*
- Fixed bug for not displaying document details in loan summary
- Separate alerts can be used for loan and savings
- Fixed minor bugs and alignment issues

## *v2.3.2*
- Fixed preview issue for loan summary in report
- Fixed other minor bugs
- Savings summary will have current FY Sum interest

## *v2.3.1*
- Fixed issue while downloading reports
- Report can be generated for specific person
- Added preview button to preview the report before downloading

## *v2.3.0*
- Added Report tab for taking report in EXCEL/PDF
- Fixed interest calculation in loan module
- Fixed multiple alert issues in the loan module

## *v2.2.1*
- Removed unused files
- Fixed minor bugs
- Fixed accordion issue in the savings module
- Fixed alert issues in the loan module

## *v2.2.0*
- Interest is now automatically calculated in the loan module
- Added active loan and interest cards for easy tracking
- Improved the overall UI

## *v2.1.2*
- Improved UI and overall performance
- Fixed sidebar issue

## *v2.1.1*
- Fixed interest calculation issue in the loan module
- Fixed local storage data not being deleted when a loan is deleted in the loan module
- Fixed sync page issues
- Fixed alignment for tables in the loan module

## *v2.1.0*
- Moved the Sync tab to the sidebar. Exports can now be done per module
- Organized local storage

## *v2.0.1*
- Fixed interest prorating and edge cases for closing/partially-closing loans in the loan module
- Fixed local storage issues when closing loans
- Polished UI for summary cards and tables

## *v2.0.0*
- ***2.0 release!***
- Introduced a private Loans module for managing loans and monthly interest tracking
- Manage each person's loans and complete payment history
- Introduced a common settings page for both Savings and Loan modules
- Added a sidebar to switch between modules

## *v1.5.2*
- Fixed alignment issues
- Enhanced UI

## *v1.5.1*
- Fixed minor issues
- Improved UI
- Improved overall performance

## *v1.5.0*
- Added expand/collapse option for Savings summary
- Added a 'scroll to top' button in savings summary
- Fixed minor issues
- Improved UI

## *v1.4.1*
- Fixed SCSS interest calculation
- Fixed tax calculation issue
- Fixed alignment issue
- Added tax calculation breakdown

## *v1.4.0*
- Added a settings page to manage alerts
- Customize graph type and color in settings
- Added support for mobile view

## *v1.3.1*
- Bug fixes

## *v1.3.0*
- Added a comparison graph for Investment and Interest
- Add/remove custom names, saving types, and interest types directly in the manage form

## *v1.2.2*
- Various bug fixes and UI improvements

## *v1.2.1*
- UI improvements
- Bug fixes and performance improvements
- Added Release Notes and README files

## *v1.2.0*
- Maturity date alerts with dismissible flash messages
- Added icons for menus

## *v1.1.0*
 - Integrated tax calculation (old/new regime) with a results table
 - Sync Data: Backup & transfer data between browsers/devices via JSON import/export (no login or backend required)

## *v1.0.1*
- Bug fixes and performance improvements

## *v1.0.0 (2024-06-07)*
- ***Initial release!***
- Modern, fully responsive interface – tested on desktop
- Family savings dashboard with summary table, maturity timeline and person-wise drill-down


Thanks for using Savings Tracker!