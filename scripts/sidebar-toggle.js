// scripts/sidebar-toggle.js
(function(){
    var STORAGE_KEY = 'sidebarCollapsed';

    function setCollapsed(collapsed) {
        var sidebar = document.querySelector('.app-sidebar');
        if (!sidebar) return;
        if (collapsed) {
            sidebar.classList.add('collapsed');
            document.body.classList.add('sidebar-collapsed');
        } else {
            sidebar.classList.remove('collapsed');
            document.body.classList.remove('sidebar-collapsed');
        }
        try { localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch(e){}
    }

    function toggleSidebar() {
        var sidebar = document.querySelector('.app-sidebar');
        if (!sidebar) return;
        var isCollapsed = sidebar.classList.contains('collapsed');
        setCollapsed(!isCollapsed);
    }

    document.addEventListener('DOMContentLoaded', function(){
        var sidebar = document.querySelector('.app-sidebar');
        if (!sidebar) return;

        // Initialize collapsed state from localStorage
        try {
            var stored = localStorage.getItem(STORAGE_KEY);
            if (stored === '1') setCollapsed(true);
            else if (stored === '0') setCollapsed(false);
        } catch(e) {}

    });
})();
