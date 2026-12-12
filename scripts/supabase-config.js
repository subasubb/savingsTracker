// Supabase Configuration and SDK Initialization
;(function(global) {
    // Supabase configuration
    const SUPABASE_URL = 'https://iavlmppfresivratbvvq.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhdmxtcHBmcmVzaXZyYXRidnZxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNzkxNzcsImV4cCI6MjA4MDg1NTE3N30.tbfYmv6XcEOJQZ9kRQ01wxeflWRfyJkuVZ3dkoY6YQs';

    // Initialize Supabase client
    const supabaseClient = {
        url: SUPABASE_URL,
        key: SUPABASE_ANON_KEY,

        /**
         * Make a REST API call to Supabase
         * @param {string} method - HTTP method (GET, POST, PUT, DELETE)
         * @param {string} path - API path (e.g., '/rest/v1/table_name')
         * @param {any} body - Request body (optional)
         * @param {object} options - Additional options (headers, params, etc.)
         * @returns {Promise} Response promise
         */
        async request(method, path, body = null, options = {}) {
            const headers = {
                'apikey': this.key,
                'Authorization': `Bearer ${this.key}`,
                'Content-Type': 'application/json'
            };

            // Merge with user-provided headers (but don't override essential ones)
            if (options.headers) {
                Object.assign(headers, options.headers);
            }

            const url = new URL(this.url);
            url.pathname = path;

            // Add query parameters if provided
            if (options.params) {
                Object.entries(options.params).forEach(([key, value]) => {
                    url.searchParams.append(key, value);
                });
            }

            const config = {
                method,
                headers
            };

            if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
                config.body = JSON.stringify(body);
            }

            try {
                const response = await fetch(url.toString(), config);

                // Log response status and headers for debugging (always)
                // (debug logging removed) intentionally left blank

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    const errorMsg = `Supabase API error: ${response.status} - ${JSON.stringify(errorData)}`;
                    console.error(errorMsg);
                    throw new Error(errorMsg);
                }

                // Handle 204 No Content and empty responses
                if (response.status === 204) {
                    return null;
                }

                const contentType = response.headers.get('content-type');
                if (!contentType || !contentType.includes('application/json')) {
                    const text = await response.text();
                    return text ? JSON.parse(text) : null;
                }

                const text = await response.text();
                if (!text) return null;
                return JSON.parse(text);
            } catch (error) {
                console.error('Supabase request failed:', error);
                throw error;
            }
        },

        /**
         * Get the current timestamp in ISO format
         */
        getCurrentTimestamp() {
            return new Date().toISOString();
        },

        /**
         * Format ISO timestamp for display
         */
        formatTimestamp(isoString) {
            try {
                const date = new Date(isoString);
                return date.toLocaleString();
            } catch (e) {
                return isoString;
            }
        }
    };

    // Export to global scope
    global.SupabaseClient = supabaseClient;
    
    // Also set the config as window properties for backward compatibility
    window.SUPABASE_URL = SUPABASE_URL;
    window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;

})(window);
