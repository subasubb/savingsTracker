(function() {
    'use strict';

    // Track page visits using Supabase DB
    async function trackPageVisit() {
        const pageName = window.location.pathname.split('/').pop() || 'index.html';
        const now = new Date().toISOString();

        try {
            // Wait for SupabaseClient to be available
            if (!window.SupabaseClient) {
                console.warn('SupabaseClient not available yet');
                return;
            }

            // First, try to get current count with proper query format
            const existing = await window.SupabaseClient.request('GET', '/rest/v1/page_visits', null, {
                params: { page_name: `eq.${pageName}`, select: 'page_name,visit_count' }
            });

            if (existing && Array.isArray(existing) && existing.length > 0) {
                // Update existing record
                const newCount = (existing[0].visit_count || 0) + 1;
                await window.SupabaseClient.request('PATCH', '/rest/v1/page_visits', {
                    visit_count: newCount,
                    last_visit: now,
                    "updatedAt": now
                }, {
                    params: { page_name: `eq.${pageName}` }
                });
            } else {
                // Insert new record
                await window.SupabaseClient.request('POST', '/rest/v1/page_visits', {
                    page_name: pageName,
                    visit_count: 1,
                    last_visit: now,
                    "createdAt": now,
                    "updatedAt": now
                });
            }
        } catch (error) {
            console.warn('Failed to track page visit:', error.message);
        }
    }

    // Expose functions if needed
    window.pageTracker = {
        trackVisit: trackPageVisit,
        getVisits: async function() {
            try {
                if (!window.SupabaseClient) {
                    console.warn('SupabaseClient not available');
                    return {};
                }

                const response = await window.SupabaseClient.request('GET', '/rest/v1/page_visits', null, {
                    params: { select: 'page_name,visit_count,last_visit' }
                });
                
                if (!Array.isArray(response)) {
                    console.warn('Unexpected response format:', response);
                    return {};
                }

                const visits = {};
                response.forEach(row => {
                    visits[row.page_name] = {
                        count: row.visit_count || 0,
                        lastVisit: row.last_visit
                    };
                });
                return visits;
            } catch (error) {
                console.warn('Failed to get visits:', error.message);
                return {};
            }
        },
        getTotalVisits: async function() {
            try {
                const visits = await this.getVisits();
                return Object.values(visits).reduce((sum, v) => sum + (v.count || 0), 0);
            } catch (error) {
                console.warn('Failed to get total visits:', error.message);
                return 0;
            }
        }
    };

    // Wait for SupabaseClient to be ready before tracking
    function waitForSupabaseAndTrack() {
        if (window.SupabaseClient) {
            trackPageVisit();
        } else {
            setTimeout(waitForSupabaseAndTrack, 100);
        }
    }

    // Track on page load - wait up to 2 seconds for Supabase to load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', waitForSupabaseAndTrack);
    } else {
        waitForSupabaseAndTrack();
    }
})();