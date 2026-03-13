;(function(global) {
    'use strict';

    // Page icon mappings
    const pageIcons = {
        'index.html': 'fa-home',
        'home.html': 'fa-home',
        'manage.html': 'fa-cog',
        'details.html': 'fa-table-list',
        'graph.html': 'fa-chart-line',
        'person.html': 'fa-user',
        'export.html': 'fa-arrow-up-from-bracket',
        'fy.html': 'fa-calendar',
        'tax.html': 'fa-calculator',
        'loans-home.html': 'fa-hand-holding-dollar',
        'loans-manage.html': 'fa-sliders',
        'loans-person.html': 'fa-user',
        'loans-summary.html': 'fa-chart-bar',
        'loans-settings.html': 'fa-gear',
        'loans-sync.html': 'fa-arrows-rotate',
        'loans-export.html': 'fa-arrow-up-from-bracket',
        'sync-portal.html': 'fa-arrows-rotate',
        'report.html': 'fa-chart-bar',
        'settings.html': 'fa-gear',
        'stats.html': 'fa-chart-line'
    };

    // Human-readable page names
    const pageNames = {
        'index.html': 'Home',
        'home.html': 'Home',
        'manage.html': 'Manage',
        'details.html': 'Savings Summary',
        'graph.html': 'Graph',
        'person.html': 'Person',
        'export.html': 'Export',
        'fy.html': 'Financial Year',
        'tax.html': 'Tax Calculator',
        'loans-home.html': 'Loans Home',
        'loans-manage.html': 'Manage Loans',
        'loans-person.html': 'Loan Person',
        'loans-summary.html': 'Loans Summary',
        'loans-settings.html': 'Loans Settings',
        'loans-sync.html': 'Loans Sync',
        'loans-export.html': 'Loans Export',
        'sync-portal.html': 'Sync Portal',
        'report.html': 'Report',
        'settings.html': 'Settings',
        'stats.html': 'Statistics'
    };

    /**
     * Format date with time
     */
    function formatDate(dateString) {
        if (!dateString) return 'Never';
        try {
            const date = new Date(dateString);
            const now = new Date();
            const diffMs = now - date;
            const diffMins = Math.floor(diffMs / 60000);
            const diffHours = Math.floor(diffMs / 3600000);
            const diffDays = Math.floor(diffMs / 86400000);
            
            let relativeTime = '';
            if (diffMins < 1) relativeTime = 'just now';
            else if (diffMins < 60) relativeTime = `${diffMins}min ago`;
            else if (diffHours < 24) relativeTime = `${diffHours}h ago`;
            else if (diffDays < 7) relativeTime = `${diffDays}d ago`;
            else relativeTime = relativeTime || 'a while ago';
            
            const formatted = date.toLocaleString('en-IN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
            });
            
            return `${formatted} (${relativeTime})`;
        } catch (e) {
            return dateString;
        }
    }

    /**
     * Get page icon class
     */
    function getPageIcon(pageName) {
        return pageIcons[pageName] || 'fa-file';
    }

    /**
     * Get human-readable page name
     */
    function getPageName(pageName) {
        return pageNames[pageName] || pageName;
    }

    /**
     * Load and display statistics
     */
    async function loadStatistics() {
        try {
            if (!window.pageTracker || typeof window.pageTracker.getVisits !== 'function') {
                console.warn('pageTracker not available');
                showError('Page tracker data not available');
                return;
            }

            const visits = await window.pageTracker.getVisits();
            displayStatistics(visits);
        } catch (error) {
            console.error('Error loading statistics:', error);
            showError('Failed to load statistics. Please try again.');
        }
    }

    /**
     * Display statistics in UI
     */
    function displayStatistics(visits) {
        if (!visits || Object.keys(visits).length === 0) {
            showNoData();
            return;
        }

        // Convert to array and sort by visit count (descending)
        const sortedPages = Object.entries(visits)
            .map(([pageName, data]) => ({
                pageName,
                count: data.count,
                lastVisit: data.lastVisit
            }))
            .sort((a, b) => b.count - a.count);

        // Calculate summary stats
        const totalVisits = sortedPages.reduce((sum, p) => sum + p.count, 0);
        const mostVisited = sortedPages[0];

        // Update summary cards
        document.getElementById('total-visits').textContent = totalVisits.toLocaleString('en-IN');
        document.getElementById('most-visited-count').textContent = mostVisited.count.toLocaleString('en-IN');
        document.getElementById('most-visited-name').textContent = getPageName(mostVisited.pageName);

        // Populate table
        const tbody = document.getElementById('stats-tbody');
        tbody.innerHTML = '';

        sortedPages.forEach(page => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>
                    <div class="page-name">
                        <div class="page-icon">
                            <i class="fa-solid ${getPageIcon(page.pageName)}"></i>
                        </div>
                        <span>${getPageName(page.pageName)}<br><small style="color: var(--color-muted); font-size: 0.85rem;">(${page.pageName})</small></span>
                    </div>
                </td>
                <td data-sort-value="${page.count}"><span class="visit-count">${page.count.toLocaleString('en-IN')}</span></td>
                <td data-sort-value="${page.lastVisit || ''}"><span class="last-visit">${formatDate(page.lastVisit)}</span></td>
            `;
            tbody.appendChild(row);
        });

        // Initialize sorting capability
        initTableSorting();
    }

    /**
     * Initialize table sorting functionality
     */
    function initTableSorting() {
        const table = document.getElementById('stats-table');
        const headers = table.querySelectorAll('th');
        let currentSortIndex = -1;
        let currentSortAscending = true;
        
        headers.forEach((header, index) => {
            header.style.cursor = 'pointer';
            header.style.userSelect = 'none';
            header.title = 'Click to sort';
            
            header.addEventListener('click', () => {
                const tbody = document.getElementById('stats-tbody');
                const rows = Array.from(tbody.querySelectorAll('tr:not(.no-data)'));
                
                // Handle no data rows
                if (rows.length === 0) return;
                
                // Toggle sort direction if clicking same column
                let isAscending = (currentSortIndex === index) ? !currentSortAscending : true;
                currentSortIndex = index;
                currentSortAscending = isAscending;
                
                // Remove sort indicators from all headers
                headers.forEach(h => {
                    h.textContent = h.textContent.replace(' ▲', '').replace(' ▼', '');
                });
                
                // Add sort indicator to current header
                header.textContent += isAscending ? ' ▲' : ' ▼';
                
                // Sort rows
                rows.sort((a, b) => {
                    const aCell = a.cells[index];
                    const bCell = b.cells[index];
                    
                    // Use data-sort-value attribute if available, otherwise use text content
                    let aValue = aCell.dataset.sortValue || aCell.textContent.trim();
                    let bValue = bCell.dataset.sortValue || bCell.textContent.trim();
                    
                    // Handle numeric sorting for count column
                    if (index === 1) {
                        aValue = parseInt(aValue) || 0;
                        bValue = parseInt(bValue) || 0;
                        return isAscending ? aValue - bValue : bValue - aValue;
                    }
                    
                    // Handle date sorting (ISO string comparison works for dates)
                    if (index === 2 && aValue && bValue) {
                        const aTime = new Date(aValue).getTime();
                        const bTime = new Date(bValue).getTime();
                        return isAscending ? aTime - bTime : bTime - aTime;
                    }
                    
                    // Default string sorting for page names
                    return isAscending 
                        ? aValue.localeCompare(bValue)
                        : bValue.localeCompare(aValue);
                });
                
                // Re-append sorted rows
                rows.forEach(row => tbody.appendChild(row));
            });
        });
    }

    /**
     * Show no data message
     */
    function showNoData() {
        const tbody = document.getElementById('stats-tbody');
        tbody.innerHTML = `
            <tr class="no-data">
                <td colspan="3">
                    <i class="fa-solid fa-inbox"></i><br>
                    No page visit data available yet. Start navigating through the application to track statistics.
                </td>
            </tr>
        `;
    }

    /**
     * Show error message
     */
    function showError(message) {
        const tbody = document.getElementById('stats-tbody');
        tbody.innerHTML = `
            <tr class="no-data">
                <td colspan="3">
                    <i class="fa-solid fa-triangle-exclamation"></i><br>
                    ${message}
                </td>
            </tr>
        `;
    }

    /**
     * Initialize page
     */
    function init() {
        const refreshBtn = document.getElementById('refresh-stats');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                refreshBtn.disabled = true;
                refreshBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Refreshing...';
                loadStatistics().finally(() => {
                    refreshBtn.disabled = false;
                    refreshBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Refresh';
                });
            });
        }

        // Load statistics on page load
        loadStatistics();
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
