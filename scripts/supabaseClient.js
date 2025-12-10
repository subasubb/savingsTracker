;(function(global){
    'use strict';

    function isConfigured() {
        return Boolean(window.SUPABASE_URL && window.SUPABASE_ANON_KEY);
    }

    function headers() {
        return {
            'apikey': window.SUPABASE_ANON_KEY,
            'Authorization': 'Bearer ' + window.SUPABASE_ANON_KEY,
            'Content-Type': 'application/json'
        };
    }

    function baseUrl() {
        return (window.SUPABASE_URL || '').replace(/\/+$/, '') + '/rest/v1';
    }

    async function getAll(table) {
        if (!isConfigured()) return [];
        const url = `${baseUrl()}/${table}?select=*`;
        const res = await fetch(url, { headers: headers() });
        if (!res.ok) throw new Error('Supabase GET failed: ' + res.status);
        return res.json();
    }

    async function upsertMany(table, rows) {
        if (!isConfigured()) return null;
        const url = `${baseUrl()}/${table}?on_conflict=id`;
        // Ensure every row has an 'id' (Postgres primary key). Generate if missing.
        function ensureId(r) {
            if (!r) return r;
            if (r.id === undefined || r.id === null || r.id === '') {
                try {
                    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
                        r.id = crypto.randomUUID();
                    } else {
                        r.id = 'id-' + Math.random().toString(36).slice(2, 11);
                    }
                } catch (e) {
                    r.id = 'id-' + Math.random().toString(36).slice(2, 11);
                }
            }
            return r;
        }

        // Ensure timestamp columns are present in the payload. Some DB setups
        // expect these keys even if null when creating rows; include them to
        // avoid 400 errors when the app doesn't send them.
        function ensureTimestampFields(r) {
            if (!r || typeof r !== 'object') return r;
            if (!Object.prototype.hasOwnProperty.call(r, 'createdAt')) r.createdAt = null;
            if (!Object.prototype.hasOwnProperty.call(r, 'updatedAt')) r.updatedAt = null;
            return r;
        }

        const payload = (Array.isArray(rows) ? rows : []).map(r => ensureTimestampFields(ensureId(r)));
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: Object.assign({}, headers(), { 'Prefer': 'return=representation,resolution=merge-duplicates' }),
                body: JSON.stringify(payload || [])
            });
            const text = await res.text();
            let parsed = null;
            try { parsed = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
            if (!res.ok) {
                console.warn('Supabase upsert failed', { table, status: res.status, statusText: res.statusText, body: parsed || text });
                throw new Error('Supabase upsert failed: ' + res.status + ' ' + res.statusText);
            }
            console.debug('Supabase upsert success', { table, count: Array.isArray(parsed) ? parsed.length : (parsed ? 1 : 0) });
            return parsed;
        } catch (e) {
            console.warn('Supabase upsertMany error', e);
            throw e;
        }
    }

    async function upsertOne(table, row) {
        if (!isConfigured()) return null;
        return upsertMany(table, Array.isArray(row) ? row : [row]);
    }

    async function replaceTable(table, rows) {
        // Best-effort: fetch remote ids and delete those not present, then upsert all rows.
        if (!isConfigured()) return null;
        try {
            const remote = await getAll(table);
            const remoteIds = new Set((remote || []).map(r => r.id));
            const localIds = new Set((rows || []).map(r => r.id));
            // delete remote ids not in local
            for (const id of remoteIds) {
                if (!localIds.has(id)) {
                    const delRes = await fetch(`${baseUrl()}/${table}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: headers() });
                    if (!delRes.ok) console.warn('Supabase delete failed for', id, delRes.status, delRes.statusText);
                }
            }
            // upsert local rows
            const u = await upsertMany(table, rows);
            return u;
        } catch (e) {
            console.warn('replaceTable failed', e);
            return null;
        }
    }

    async function syncTableToLocal(table, localKey) {
        if (!isConfigured()) return null;
        try {
            const data = await getAll(table);
            try { localStorage.setItem(localKey, JSON.stringify(Array.isArray(data) ? data : [])); } catch (e) { console.warn('Could not write local cache', e); }
            // notify other tabs
            try { window.dispatchEvent(new Event('storage')); } catch (e) {}
            return data;
        } catch (e) {
            console.warn('syncTableToLocal failed', e);
            return null;
        }
    }

    async function pushLocalToRemote(table, localKey) {
        if (!isConfigured()) return null;
        try {
            const raw = localStorage.getItem(localKey);
            const rows = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(rows)) return null;
            const res = await replaceTable(table, rows);
            console.debug('pushLocalToRemote result', { table, localKey, pushed: Array.isArray(rows) ? rows.length : 0 });
            return res;
        } catch (e) {
            console.warn('pushLocalToRemote failed', e);
            return null;
        }
    }

    // Debug helper: push multiple mappings and return results
    async function debugPush(mapping) {
        if (!isConfigured()) return { ok: false, reason: 'not-configured' };
        const out = {};
        for (const table of Object.keys(mapping)) {
            try {
                out[table] = await pushLocalToRemote(table, mapping[table]);
            } catch (e) {
                out[table] = { error: String(e) };
            }
        }
        return out;
    }

    async function syncAll(mapping) {
        if (!isConfigured()) return null;
        const results = {};
        for (const key of Object.keys(mapping)) {
            const localKey = mapping[key];
            try { results[key] = await syncTableToLocal(key, localKey); } catch (e) { results[key] = null; }
        }
        return results;
    }

    function startAutoSync(mapping, pushIntervalMs = 30000) {
        if (!isConfigured()) return;
        // initial pull
        syncAll(mapping).catch(e => console.warn('Initial sync failed', e));
        // periodic push local->remote
        setInterval(() => {
            for (const key of Object.keys(mapping)) {
                pushLocalToRemote(key, mapping[key]).catch(e => {});
            }
        }, pushIntervalMs);
    }

    global.SupabaseClient = {
        isConfigured,
        getAll,
        upsertMany,
        upsertOne,
        replaceTable,
        syncTableToLocal,
        pushLocalToRemote,
        debugPush,
        syncAll,
        startAutoSync
    };

})(window);
