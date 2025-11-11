;(function(){
const { getSavings, addSaving, updateSaving, deleteSaving, getSavingById, listenToStorageChanges, getUniquePeople } = window.SavingsStore;
const { formatCurrency, formatInterest, formatDate, parseNumber, sortSavingsByMaturity } = window.Utils;

const form = document.querySelector("#saving-form");
const tableBody = document.querySelector("#manage-table tbody");
const searchInput = document.querySelector("#search-input");
const feedback = document.querySelector(".form-feedback");
const resetButton = document.querySelector("#reset-btn");
const deleteButton = document.querySelector("#delete-btn");
const personSelect = document.querySelector("#saving-person");
const personFilter = document.querySelector("#person-filter");

const PERSON_NAMES = ["Abi", "Banumathi", "Subash", "Subbaian"];
const SAVING_TYPES = ["TD", "SSC"];

let filterTerm = "";
let filterPerson = ""; // empty means All
let manageSort = { col: 0, dir: 1 };
const MANAGE_COLS = ['sno','person','savingType','amount','interest','interestType','maturityDate'];

function buildFormData() {
    const id = form.querySelector("#saving-id").value;
    const person = PERSON_NAMES.includes(form.querySelector("#saving-person")?.value) ? form.querySelector("#saving-person").value : PERSON_NAMES[0];
    const investmentDate = form.querySelector("#saving-investment-date").value;
    const savingType = SAVING_TYPES.includes(form.querySelector("#saving-type")?.value) ? form.querySelector("#saving-type").value : SAVING_TYPES[0];
    const amount = parseNumber(form.querySelector("#saving-amount").value);
    const interest = parseNumber(form.querySelector("#saving-interest").value);
    const interestType = form.querySelector("#saving-interest-type").value;
    const maturityDate = form.querySelector("#saving-maturity").value;

    if (!person) throw new Error("Name is required");
    if (!investmentDate) throw new Error("Investment date is required");
    if (!savingType) throw new Error("Saving type is required");
    if (amount <= 0) throw new Error("Amount must be greater than zero");
    if (interest < 0) throw new Error("Interest amount must be a positive number");
    if (!interestType) throw new Error("Interest Type is required");
    if (!maturityDate) throw new Error("Maturity date is required");
    return { id, person, investmentDate, savingType, amount, interest, interestType, maturityDate };
}

function renderTable() {
    const savings = sortSavingsByMaturity(getSavings());
    const normalizedFilter = filterTerm.toLowerCase();
    const visibleSavings = savings.filter((saving) => {
        const matchesPerson = !filterPerson || saving.person === filterPerson;
        const matchesText = (saving.savingType || "").toLowerCase().includes(normalizedFilter);
        return matchesPerson && matchesText;
    });

    tableBody.innerHTML = "";
    if (visibleSavings.length === 0) {
        tableBody.innerHTML =
            '<tr class="empty-row"><td colspan="6">No savings match your filters. Try adding or adjusting your search.</td></tr>';
        return;
    }

    const theadEl = tableBody.parentElement.querySelector("thead tr");
    if (theadEl && theadEl.children.length === 8) {
        // Only re-init once
        for (let i = 0; i < MANAGE_COLS.length; ++i) {
            const th = theadEl.children[i+1]; // skip .sortable for S.No
            if (th) {
                th.classList.add('sortable');
                th.dataset.sort = MANAGE_COLS[i];
            }
        }
    }

    // Sorting logic
    let sorted = [...visibleSavings];
    const sortField = MANAGE_COLS[manageSort.col];
    if (sortField && sortField !== 'sno') {
        sorted.sort((a,b) => {
            let av = a[sortField] || '';
            let bv = b[sortField] || '';
            if (sortField==='amount' || sortField==='interest') {
                av = Number(av); bv = Number(bv);
                return (av-bv)*manageSort.dir;
            } else if (sortField==='maturityDate') {
                return (av.localeCompare(bv))*manageSort.dir;
            } else {
                return av.localeCompare(bv)*manageSort.dir;
            }
        });
    }

    const rows = sorted
        .map((saving, index) => {
            return `<tr data-id="${saving.id}">
                <td>${index + 1}</td>
                <td>${saving.person || '-'}</td>
                <td>${saving.savingType}</td>
                <td>${formatCurrency(saving.amount)}</td>
                <td>${formatCurrency(saving.interest)}</td>
                <td>${saving.interestType || '-'}</td>
                <td>${formatDate(saving.maturityDate)}</td>
                <td>
                    <button type="button" class="link-button edit" data-id="${saving.id}">Edit</button>
                </td>
            </tr>`;
        })
        .join("");
    tableBody.insertAdjacentHTML("afterbegin", rows);

    // Add event listener for sortable header clicks
    const theadRow = tableBody.parentElement.querySelector('thead tr');
    if (theadRow) {
        for (const th of theadRow.querySelectorAll('th.sortable')) {
            th.onclick = function() {
                const ix = Array.from(MANAGE_COLS).indexOf(th.dataset.sort||'');
                if (manageSort.col === ix) manageSort.dir *= -1; else { manageSort.col = ix; manageSort.dir = 1; }
                for (const th2 of theadRow.querySelectorAll('th')) th2.classList.remove('sort-asc','sort-desc');
                th.classList.add(manageSort.dir===1?'sort-asc':'sort-desc');
                renderTable();
            };
        }
    }
}

function populateForm(id) {
    const saving = getSavingById(id);
    if (!saving) {
        showFeedback("Could not find that saving", true);
        return;
    }
    if (personSelect) personSelect.value = PERSON_NAMES.includes(saving.person) ? saving.person : PERSON_NAMES[0];
    form.querySelector("#saving-id").value = saving.id;
    form.querySelector("#saving-investment-date").value = saving.investmentDate || (saving.createdAt ? saving.createdAt.slice(0,10) : "");
    form.querySelector("#saving-type").value = SAVING_TYPES.includes(saving.savingType) ? saving.savingType : SAVING_TYPES[0];
    form.querySelector("#saving-amount").value = saving.amount;
    form.querySelector("#saving-interest").value = saving.interest;
    form.querySelector("#saving-interest-type").value = saving.interestType || "Annually";
    form.querySelector("#saving-maturity").value = saving.maturityDate;
    deleteButton.hidden = false;
    deleteButton.dataset.id = saving.id;
    showFeedback("Editing existing saving", false);
}

function clearForm(options = {}) {
    const { silent = false } = options;
    form.reset();
    form.querySelector("#saving-id").value = "";
    const today = new Date().toISOString().slice(0,10);
    const investEl = form.querySelector("#saving-investment-date");
    if (investEl && !investEl.value) investEl.value = today;
    if (personSelect) personSelect.value = PERSON_NAMES[0];
    form.querySelector("#saving-type").value = SAVING_TYPES[0];
    form.querySelector("#saving-interest-type").value = "Annually";
    deleteButton.hidden = true;
    deleteButton.dataset.id = "";
    if (!silent) {
        showFeedback("Form cleared", false);
    }
}

function showFeedback(message, isError = false) {
    if (!feedback) {
        return;
    }
    feedback.textContent = message;
    feedback.style.color = isError ? "#b91c1c" : "var(--color-muted)";
}

form?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
        const data = buildFormData();
        if (data.id) {
            updateSaving(data.id, {
                person: data.person,
                investmentDate: data.investmentDate,
                savingType: data.savingType,
                amount: data.amount,
                interest: data.interest,
                interestType: data.interestType,
                maturityDate: data.maturityDate,
            });
            showFeedback("Saving updated successfully");
        } else {
            addSaving({
                person: data.person,
                investmentDate: data.investmentDate,
                savingType: data.savingType,
                amount: data.amount,
                interest: data.interest,
                interestType: data.interestType,
                maturityDate: data.maturityDate,
            });
            showFeedback("Saving added successfully");
        }
        clearForm({ silent: true });
        renderTable();
    } catch (error) {
        showFeedback(error.message || "Could not save entry", true);
    }
});

resetButton?.addEventListener("click", (event) => {
    event.preventDefault();
    clearForm();
});

deleteButton?.addEventListener("click", () => {
    const id = deleteButton.dataset.id;
    if (!id) {
        return;
    }
    const confirmed = window.confirm("Are you sure you want to delete this saving?");
    if (!confirmed) {
        return;
    }
    deleteSaving(id);
    showFeedback("Saving deleted");
    clearForm({ silent: true });
    renderTable();
});

searchInput?.addEventListener("input", (event) => {
    filterTerm = event.target.value || "";
    renderTable();
});

personFilter?.addEventListener("change", (event) => {
    filterPerson = event.target.value || "";
    if (personSelect) personSelect.value = filterPerson || "";
    renderTable();
});

tableBody?.addEventListener("click", (event) => {
    const button = event.target.closest("button.edit");
    if (button) {
        populateForm(button.dataset.id);
        // Scroll to form and focus on the first meaningful field (saving type)
        form?.scrollIntoView({ behavior: "smooth", block: "start" });
        const firstField = form?.querySelector("#saving-type") || form?.querySelector("input, select, textarea");
        if (firstField && typeof firstField.focus === "function") {
            setTimeout(() => firstField.focus(), 250);
        }
    }
});

listenToStorageChanges(() => {
    renderTable();
});

document.addEventListener("DOMContentLoaded", () => {
    renderTable();
    clearForm({ silent: true });
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
})();

