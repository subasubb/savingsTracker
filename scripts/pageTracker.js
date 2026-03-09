(function() {
    // Track page visits using Supabase DB
    async function trackPageVisit() {
        const pageName = window.location.pathname.split('/').pop() || 'index.html';
        const now = new Date().toISOString();

        try {
            // First, try to get current count
            const existing = await window.SupabaseClient.request('GET', '/rest/v1/page_visits', null, {
                params: { page_name: `eq.${pageName}`, select: 'visit_count' }
            });

            if (existing && existing.length > 0) {
                const newCount = existing[0].visit_count + 1;
                // Update existing
                await window.SupabaseClient.request('PATCH', '/rest/v1/page_visits', {
                    visit_count: newCount,
                    last_visit: now,
                    updatedAt: now
                }, {
                    params: { page_name: `eq.${pageName}` }
                });
            } else {
                // Insert new
                await window.SupabaseClient.request('POST', '/rest/v1/page_visits', {
                    page_name: pageName,
                    visit_count: 1,
                    last_visit: now,
                    createdAt: now,
                    updatedAt: now
                });
            }
        } catch (error) {
            console.warn('Failed to track page visit:', error);
        }
    }

    // Expose functions if needed
    window.pageTracker = {
        trackVisit: trackPageVisit,
        getVisits: async function() {
            try {
                const response = await window.SupabaseClient.request('GET', '/rest/v1/page_visits', null, {
                    params: { select: '*' }
                });
                const visits = {};
                response.forEach(row => {
                    visits[row.page_name] = {
                        count: row.visit_count,
                        lastVisit: row.last_visit
                    };
                });
                return visits;
            } catch (error) {
                console.warn('Failed to get visits:', error);
                return {};
            }
        },
        getTotalVisits: async function() {
            try {
                const visits = await this.getVisits();
                return Object.values(visits).reduce((sum, v) => sum + v.count, 0);
            } catch (error) {
                return 0;
            }
        }
    };

    // Track on page load
    trackPageVisit();
})();