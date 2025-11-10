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

let filterTerm = "";
let filterPerson = ""; // empty means All

function ensureNameFilterOptions() {
    const people = getUniquePeople();
    if (!personFilter) return;
    const options = ['<option value="">All</option>', ...people.map((p) => `<option value="${p}">${p}</option>`)];
    personFilter.innerHTML = options.join("");
    // keep current selection if possible
    if (filterPerson && people.includes(filterPerson)) {
        personFilter.value = filterPerson;
    } else {
        personFilter.value = "";
        filterPerson = "";
    }
}

function buildFormData() {
    const id = form.querySelector("#saving-id").value;
    const person = (form.querySelector("#saving-person")?.value || "").trim();
    const investmentDate = form.querySelector("#saving-investment-date").value;
    const savingType = form.querySelector("#saving-type").value.trim();
    const amount = parseNumber(form.querySelector("#saving-amount").value);
    const interest = parseNumber(form.querySelector("#saving-interest").value);
    const maturityDate = form.querySelector("#saving-maturity").value;

    if (!person) {
        throw new Error("Person is required");
    }
    if (!investmentDate) {
        throw new Error("Investment date is required");
    }
    if (!savingType) {
        throw new Error("Saving type is required");
    }
    if (amount <= 0) {
        throw new Error("Amount must be greater than zero");
    }
    if (interest < 0) {
        throw new Error("Interest must be a positive number");
    }
    if (!maturityDate) {
        throw new Error("Maturity date is required");
    }

    return {
        id,
        person,
        investmentDate,
        savingType,
        amount,
        interest,
        maturityDate,
    };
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

    const rows = visibleSavings
        .map((saving, index) => {
            return `<tr data-id="${saving.id}">
                <td>${index + 1}</td>
                <td>${saving.savingType}</td>
                <td>${formatCurrency(saving.amount)}</td>
                <td>${formatCurrency(saving.interest)}</td>
                <td>${formatDate(saving.maturityDate)}</td>
                <td>
                    <button type="button" class="link-button edit" data-id="${saving.id}">Edit</button>
                </td>
            </tr>`;
        })
        .join("");
    tableBody.insertAdjacentHTML("afterbegin", rows);
}

function populateForm(id) {
    const saving = getSavingById(id);
    if (!saving) {
        showFeedback("Could not find that saving", true);
        return;
    }
    if (personSelect) personSelect.value = saving.person;
    form.querySelector("#saving-id").value = saving.id;
    form.querySelector("#saving-investment-date").value = saving.investmentDate || (saving.createdAt ? saving.createdAt.slice(0,10) : "");
    form.querySelector("#saving-type").value = saving.savingType;
    form.querySelector("#saving-amount").value = saving.amount;
    form.querySelector("#saving-interest").value = saving.interest;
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
    if (personSelect && personFilter) personSelect.value = personFilter.value || "";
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
    ensureNameFilterOptions();
    renderTable();
});

document.addEventListener("DOMContentLoaded", () => {
    ensureNameFilterOptions();
    renderTable();
    clearForm({ silent: true });
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
})();

