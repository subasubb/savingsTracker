;(function(global){
// New canonical key for PO investment data. Migrate legacy key if present.
const STORAGE_KEY = "po-investment";
try {
    const legacyKey = 'savings-tracker-data';
    if (!localStorage.getItem(STORAGE_KEY) && localStorage.getItem(legacyKey)) {
        // migrate legacy data to new key
        localStorage.setItem(STORAGE_KEY, localStorage.getItem(legacyKey));
        // keep legacy key for safety; do not remove automatically
    }
} catch (e) { console.warn('Storage migration check failed', e); }

function generateId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `saving-${Math.random().toString(36).slice(2, 11)}`;
}

// const DEFAULT_SAVINGS = [
//     {
//         id: generateId(),
//         investmentDate: new Date().toISOString().slice(0, 10),
//         savingType: "Emergency Fund",
//         amount: 5000,
//         interest: 3.1,
//         maturityDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 90).toISOString().slice(0, 10),
//         person: "Person 1",
//         createdAt: new Date().toISOString(),
//     },
//     {
//         id: generateId(),
//         investmentDate: new Date().toISOString().slice(0, 10),
//         savingType: "Fixed Deposit",
//         amount: 15000,
//         interest: 6.5,
//         maturityDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString().slice(0, 10),
//         person: "Person 1",
//         createdAt: new Date().toISOString(),
//     },
// ];

function readStore() {
    const raw = localStorage.getItem(STORAGE_KEY);
    // if (!raw) {
    //     localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SAVINGS));
    //     return [...DEFAULT_SAVINGS];
    // }
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            // Backfill missing investmentDate using createdAt or today
            let changed = false;
            const backfilled = parsed.map((s) => {
                if (!s.investmentDate) {
                    changed = true;
                    const fallback = (s.createdAt ? String(s.createdAt).slice(0,10) : new Date().toISOString().slice(0,10));
                    s = { ...s, investmentDate: fallback };
                }
                if (!s.person) {
                    changed = true;
                    s = { ...s, person: "Person 1" };
                }
                return s;
            });
            if (changed) {
                writeStore(backfilled);
            }
            return backfilled;
        }
    } catch (error) {
        console.warn("Failed to parse savings store, resetting", error);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    return [];
}

function writeStore(savings) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savings));
}

// after any local write, if backend set to supabase, attempt to push
function writeStoreWithSync(savings) {
    writeStore(savings);
    try { maybePushSavingsToRemote(); } catch (e) { /* ignore */ }
}

// If STORAGE_BACKEND is supabase, push local savings to remote after writes
function maybePushSavingsToRemote() {
    try {
        if (window.SUPABASE_URL && window.SUPABASE_ANON_KEY && window.SupabaseClient && typeof window.SupabaseClient.upsertMany === 'function') {
            const rows = readStore();
            // map ids and ensure minimal fields
            window.SupabaseClient.upsertMany('po_investment', rows).catch(e => console.warn('Supabase upsert savings failed', e));
        }
    } catch (e) { /* ignore */ }
}

function getSavings() {
    return readStore();
}

function getSavingById(id) {
    return readStore().find((saving) => saving.id === id) ?? null;
}

function getUniquePeople() {
    const set = new Set(readStore().map((s) => s.person).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function getSavingsByPerson(person) {
    return readStore().filter((s) => s.person === person);
}

function getActiveSavingsByPerson(person, todayISO = new Date().toISOString().slice(0,10)) {
    const today = new Date(todayISO);
    return getSavingsByPerson(person).filter((s) => new Date(s.maturityDate || 0) >= today);
}

function addSaving(saving) {
    const savings = readStore();
    const entry = {
        ...saving,
        id: generateId(),
        person: String(saving.person || "").trim() || "Person 1",
        createdAt: new Date().toISOString(),
    };
    savings.push(entry);
    writeStoreWithSync(savings);
    return entry;
}

function updateSaving(id, updates) {
    const savings = readStore();
    const index = savings.findIndex((saving) => saving.id === id);
    if (index === -1) {
        throw new Error("Saving not found");
    }
    const nextPerson = updates.person !== undefined
        ? (String(updates.person || "").trim() || (savings[index].person || "Person 1"))
        : (savings[index].person || "Person 1");
    const updated = { ...savings[index], ...updates, person: nextPerson };
    savings[index] = updated;
    writeStoreWithSync(savings);
    return updated;
}

function deleteSaving(id) {
    const savings = readStore();
    const next = savings.filter((saving) => saving.id !== id);
    writeStoreWithSync(next);
    return next;
}

function clearSavings() {
    writeStoreWithSync([]);
}

function upsertMany(entries) {
    writeStoreWithSync(entries);
}

function setAllSavings(entries) {
    // Alias to upsertMany - replace entire savings array
    writeStoreWithSync(Array.isArray(entries) ? entries : []);
}

function getStats() {
    const savings = readStore();
    if (savings.length === 0) {
        return {
            totalAmount: 0,
            averageInterest: 0,
            nextMaturity: null,
        };
    }
    const totalAmount = savings.reduce((sum, saving) => sum + Number(saving.amount || 0), 0);
    const averageInterest =
        savings.reduce((sum, saving) => sum + Number(saving.interest || 0), 0) / savings.length;
    const nextMaturity = savings
        .map((saving) => saving.maturityDate)
        .filter(Boolean)
        .map((date) => new Date(date))
        .sort((a, b) => a - b)[0] || null;

    return {
        totalAmount,
        averageInterest,
        nextMaturity,
    };
}

function listenToStorageChanges(callback) {
    window.addEventListener("storage", (event) => {
        if (event.key === STORAGE_KEY) {
            callback(readStore());
        }
    });
}

/**
 * Separate person names storage for Savings (PO Investment)
 * Default: [Abi, Banumathi, Subash, Subbaian]
 */
const SAVINGS_PERSON_KEY = "savings_person_names";
const DEFAULT_SAVINGS_PERSONS = ["Abi", "Banumathi", "Subash", "Subbaian"];

function getSavingsPersonNames() {
    try {
        const stored = localStorage.getItem(SAVINGS_PERSON_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        }
        // Initialize with defaults if empty or missing
        localStorage.setItem(SAVINGS_PERSON_KEY, JSON.stringify(DEFAULT_SAVINGS_PERSONS));
        return DEFAULT_SAVINGS_PERSONS;
    } catch (e) {
        console.warn("Error reading savings person names:", e);
        return DEFAULT_SAVINGS_PERSONS;
    }
}

    // (auto-sync start is handled at the bottom of this file when SUPABASE config exists)

function addSavingsPersonName(name) {
    if (!name || !String(name).trim()) return;
    const persons = getSavingsPersonNames();
    const trimmed = String(name).trim();
    if (!persons.includes(trimmed)) {
        persons.push(trimmed);
        persons.sort((a, b) => a.localeCompare(b));
        try {
            localStorage.setItem(SAVINGS_PERSON_KEY, JSON.stringify(persons));
        } catch (e) {
            console.warn("Error saving person names:", e);
        }
    }
}

function removeSavingsPersonName(name) {
    if (!name) return;
    const persons = getSavingsPersonNames();
    const filtered = persons.filter(p => p !== String(name).trim());
    try {
        localStorage.setItem(SAVINGS_PERSON_KEY, JSON.stringify(filtered));
    } catch (e) {
        console.warn("Error updating person names:", e);
    }
}

const SavingsStore = {
    getSavings,
    getSavingById,
    getUniquePeople,
    getSavingsByPerson,
    getActiveSavingsByPerson,
    addSaving,
    updateSaving,
    deleteSaving,
    clearSavings,
    upsertMany,
    setAllSavings,
    getStats,
    listenToStorageChanges,
    getSavingsPersonNames,
    addSavingsPersonName,
    removeSavingsPersonName,
};
global.SavingsStore = SavingsStore;
// If Supabase is configured, push backfilled savings immediately and start syncing
(function(){
    const mapping = { 'po_investment': 'po-investment' };
    if (window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
        // load supabase client script if not already present
        if (!window.SupabaseClient) {
            const s = document.createElement('script');
            s.src = 'scripts/supabaseClient.js';
            s.onload = function() {
                try {
                    // Push backfilled savings immediately on first load
                    window.SupabaseClient.pushLocalToRemote('po_investment', 'po-investment').catch(e => console.warn('Initial push failed', e));
                    window.SupabaseClient.startAutoSync(mapping);
                } catch(e) { console.warn('Supabase start failed', e); }
            };
            document.head.appendChild(s);
        } else {
            try {
                // Push backfilled savings immediately on first load
                window.SupabaseClient.pushLocalToRemote('po_investment', 'po-investment').catch(e => console.warn('Initial push failed', e));
                window.SupabaseClient.startAutoSync(mapping);
            } catch(e) { console.warn('Supabase start failed', e); }
        }
    }
})();
})(window);
