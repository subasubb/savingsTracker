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
    writeStore(savings);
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
    writeStore(savings);
    return updated;
}

function deleteSaving(id) {
    const savings = readStore();
    const next = savings.filter((saving) => saving.id !== id);
    writeStore(next);
    return next;
}

function clearSavings() {
    writeStore([]);
}

function upsertMany(entries) {
    writeStore(entries);
}

function setAllSavings(entries) {
    // Alias to upsertMany - replace entire savings array
    writeStore(Array.isArray(entries) ? entries : []);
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
};
global.SavingsStore = SavingsStore;
})(window);
