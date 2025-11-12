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

const DEFAULT_PERSON_NAMES = ["Abi", "Banumathi", "Subash", "Subbaian"];
const DEFAULT_SAVING_TYPES = ["TD", "SCSS", "NSC"];
const DEFAULT_INTEREST_TYPES = ["Annually", "Quarterly"];

let PERSON_NAMES = [...DEFAULT_PERSON_NAMES];
let SAVING_TYPES = [...DEFAULT_SAVING_TYPES];
let INTEREST_TYPES = [...DEFAULT_INTEREST_TYPES];

// Load custom values from localStorage
function loadCustomValues() {
    const savedNames = localStorage.getItem('custom_person_names');
    const savedTypes = localStorage.getItem('custom_saving_types');
    const savedInterestTypes = localStorage.getItem('custom_interest_types');
    if (savedNames) PERSON_NAMES = JSON.parse(savedNames);
    if (savedTypes) SAVING_TYPES = JSON.parse(savedTypes);
    if (savedInterestTypes) INTEREST_TYPES = JSON.parse(savedInterestTypes);
    updateSelectOptions();
}

function saveCustomValues() {
    localStorage.setItem('custom_person_names', JSON.stringify(PERSON_NAMES));
    localStorage.setItem('custom_saving_types', JSON.stringify(SAVING_TYPES));
    localStorage.setItem('custom_interest_types', JSON.stringify(INTEREST_TYPES));
}

function updateSelectOptions() {
    const personSelect = document.querySelector("#saving-person");
    const typeSelect = document.querySelector("#saving-type");
    const interestTypeSelect = document.querySelector("#saving-interest-type");
    const personFilter = document.querySelector("#person-filter");
    
    // Sort names alphabetically for consistent UX
    PERSON_NAMES = [...new Set(PERSON_NAMES)].sort((a,b)=>String(a).localeCompare(String(b)));

    if (personSelect) {
        const current = personSelect.value;
        personSelect.innerHTML = PERSON_NAMES.map(n => `<option value="${n}">${n}</option>`).join('') + '<option value="__add_new__">+ Add New Name</option>';
        if (PERSON_NAMES.includes(current) || current === '__add_new__') personSelect.value = current;
        updateRemoveButton('person', personSelect);
    }
    if (personFilter) {
        const current = personFilter.value;
        personFilter.innerHTML = '<option value="">All</option>' + PERSON_NAMES.map(n => `<option value="${n}">${n}</option>`).join('');
        if (PERSON_NAMES.includes(current) || current === '') personFilter.value = current;
    }
    if (typeSelect) {
        const current = typeSelect.value;
        typeSelect.innerHTML = SAVING_TYPES.map(t => `<option value="${t}">${t}</option>`).join('') + '<option value="__add_new__">+ Add New Type</option>';
        if (SAVING_TYPES.includes(current) || current === '__add_new__') typeSelect.value = current;
        updateRemoveButton('saving', typeSelect);
    }
    if (interestTypeSelect) {
        const current = interestTypeSelect.value;
        interestTypeSelect.innerHTML = INTEREST_TYPES.map(t => `<option value="${t}">${t}</option>`).join('') + '<option value="__add_new__">+ Add New Type</option>';
        if (INTEREST_TYPES.includes(current) || current === '__add_new__') interestTypeSelect.value = current;
        updateRemoveButton('interest', interestTypeSelect);
    }
}

function updateRemoveButton(type, selectEl) {
    const btnId = type === 'person' ? '#remove-person-btn' : type === 'saving' ? '#remove-type-btn' : '#remove-interest-btn';
    const btn = document.querySelector(btnId);
    if (!btn) return;
    
    const selectedValue = selectEl.value;
    const defaultArray = type === 'person' ? DEFAULT_PERSON_NAMES : type === 'saving' ? DEFAULT_SAVING_TYPES : DEFAULT_INTEREST_TYPES;
    const isCustom = selectedValue && selectedValue !== '__add_new__' && !defaultArray.includes(selectedValue);
    
    if (isCustom) {
        btn.style.display = 'block';
        btn.onclick = function(e) {
            e.preventDefault();
            e.stopPropagation();
            if (confirm(`Remove "${selectedValue}" from ${type === 'person' ? 'names' : type === 'saving' ? 'saving types' : 'interest types'}?`)) {
                removeCustomValue(type, selectedValue);
            }
        };
    } else {
        btn.style.display = 'none';
    }
}

function removeCustomValue(type, value) {
    let array, defaultArray;
    if (type === 'person') {
        array = PERSON_NAMES;
        defaultArray = DEFAULT_PERSON_NAMES;
    } else if (type === 'saving') {
        array = SAVING_TYPES;
        defaultArray = DEFAULT_SAVING_TYPES;
    } else {
        array = INTEREST_TYPES;
        defaultArray = DEFAULT_INTEREST_TYPES;
    }
    
    // Don't allow removing default values
    if (defaultArray.includes(value)) {
        alert('Cannot remove default values');
        return;
    }
    
    const index = array.indexOf(value);
    if (index > -1) {
        array.splice(index, 1);
        saveCustomValues();
        updateSelectOptions();
        // Clear form if the removed value was selected
        const selectId = type === 'person' ? '#saving-person' : type === 'saving' ? '#saving-type' : '#saving-interest-type';
        const select = document.querySelector(selectId);
        if (select && select.value === value) {
            if (type === 'person') select.value = PERSON_NAMES[0];
            else if (type === 'saving') select.value = SAVING_TYPES[0];
            else select.value = INTEREST_TYPES[0];
        }
        // Update remove button after removal
        if (select) updateRemoveButton(type, select);
    }
}

let filterTerm = "";
let filterPerson = ""; // empty means All
let manageSort = { col: 0, dir: 1 };
const MANAGE_COLS = ['sno','person','savingType','amount','interest','investmentDate','maturityDate'];

function buildFormData() {
    const id = form.querySelector("#saving-id").value;
    let person = form.querySelector("#saving-person")?.value;
    if (person === '__add_new__') {
        person = form.querySelector("#saving-person-new")?.value?.trim();
        if (!person) throw new Error("Please enter a name");
        if (!PERSON_NAMES.includes(person)) {
            PERSON_NAMES.push(person);
            saveCustomValues();
            updateSelectOptions();
            updateRemoveButton('person', form.querySelector("#saving-person"));
        }
    }
    if (!PERSON_NAMES.includes(person)) person = PERSON_NAMES[0];
    
    const investmentDate = form.querySelector("#saving-investment-date").value;
    let savingType = form.querySelector("#saving-type")?.value;
    if (savingType === '__add_new__') {
        savingType = form.querySelector("#saving-type-new")?.value?.trim();
        if (!savingType) throw new Error("Please enter a saving type");
        if (!SAVING_TYPES.includes(savingType)) {
            SAVING_TYPES.push(savingType);
            saveCustomValues();
            updateSelectOptions();
            updateRemoveButton('saving', form.querySelector("#saving-type"));
        }
    }
    if (!SAVING_TYPES.includes(savingType)) savingType = SAVING_TYPES[0];
    
    const amount = parseNumber(form.querySelector("#saving-amount").value);
    const interest = parseNumber(form.querySelector("#saving-interest").value);
    let interestType = form.querySelector("#saving-interest-type")?.value;
    if (interestType === '__add_new__') {
        interestType = form.querySelector("#saving-interest-type-new")?.value?.trim();
        if (!interestType) throw new Error("Please enter an interest type");
        if (!INTEREST_TYPES.includes(interestType)) {
            INTEREST_TYPES.push(interestType);
            saveCustomValues();
            updateSelectOptions();
            updateRemoveButton('interest', form.querySelector("#saving-interest-type"));
        }
    }
    if (!INTEREST_TYPES.includes(interestType)) interestType = INTEREST_TYPES[0];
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
            '<tr class="empty-row"><td colspan="8">No savings match your filters. Try adding or adjusting your search.</td></tr>';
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
    // Always prioritize newest first by createdAt/investmentDate desc
    sorted.sort((a,b) => {
        const aKey = a.createdAt || a.investmentDate || '';
        const bKey = b.createdAt || b.investmentDate || '';
        return String(bKey).localeCompare(String(aKey));
    });
    const sortField = MANAGE_COLS[manageSort.col];
    if (sortField && sortField !== 'sno') {
        sorted.sort((a,b) => {
            let av = a[sortField] || '';
            let bv = b[sortField] || '';
            if (sortField==='amount' || sortField==='interest') {
                av = Number(av); bv = Number(bv);
                return (av-bv)*manageSort.dir;
            } else if (sortField==='maturityDate' || sortField==='investmentDate') {
                return String(av).localeCompare(String(bv))*manageSort.dir;
            } else {
                return String(av).localeCompare(String(bv))*manageSort.dir;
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
                <td>${formatDate(saving.investmentDate)}</td>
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
    // Add person to list if not present
    if (saving.person && !PERSON_NAMES.includes(saving.person)) {
        PERSON_NAMES.push(saving.person);
        saveCustomValues();
    }
    // Add saving type if not present
    if (saving.savingType && !SAVING_TYPES.includes(saving.savingType)) {
        SAVING_TYPES.push(saving.savingType);
        saveCustomValues();
    }
    // Add interest type if not present
    if (saving.interestType && !INTEREST_TYPES.includes(saving.interestType)) {
        INTEREST_TYPES.push(saving.interestType);
        saveCustomValues();
    }
    updateSelectOptions();
    if (personSelect) personSelect.value = PERSON_NAMES.includes(saving.person) ? saving.person : PERSON_NAMES[0];
    form.querySelector("#saving-id").value = saving.id;
    form.querySelector("#saving-investment-date").value = saving.investmentDate || (saving.createdAt ? saving.createdAt.slice(0,10) : "");
    form.querySelector("#saving-type").value = SAVING_TYPES.includes(saving.savingType) ? saving.savingType : SAVING_TYPES[0];
    form.querySelector("#saving-amount").value = saving.amount;
    form.querySelector("#saving-interest").value = saving.interest;
    form.querySelector("#saving-interest-type").value = INTEREST_TYPES.includes(saving.interestType) ? saving.interestType : INTEREST_TYPES[0];
    form.querySelector("#saving-maturity").value = saving.maturityDate;
    deleteButton.hidden = false;
    deleteButton.dataset.id = saving.id;
    // Update remove buttons
    updateRemoveButton('person', personSelect);
    updateRemoveButton('saving', form.querySelector("#saving-type"));
    updateRemoveButton('interest', form.querySelector("#saving-interest-type"));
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
    form.querySelector("#saving-interest-type").value = INTEREST_TYPES[0];
    // Hide new input fields
    document.querySelector("#saving-person-new").style.display = 'none';
    document.querySelector("#saving-type-new").style.display = 'none';
    document.querySelector("#saving-interest-type-new").style.display = 'none';
    deleteButton.hidden = true;
    deleteButton.dataset.id = "";
    // Update remove buttons
    if (personSelect) updateRemoveButton('person', personSelect);
    updateRemoveButton('saving', form.querySelector("#saving-type"));
    updateRemoveButton('interest', form.querySelector("#saving-interest-type"));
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
        // Scroll to form and focus the section heading for clarity
        const heading = document.getElementById('manage-heading');
        if (heading) {
            heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setTimeout(() => heading.focus(), 250);
        } else {
            form?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        const firstField = form?.querySelector("#saving-type") || form?.querySelector("input, select, textarea");
        if (firstField && typeof firstField.focus === "function") {
            setTimeout(() => firstField.focus(), 400);
        }
    }
});

listenToStorageChanges(() => {
    renderTable();
});

// Handle "Add New" option selection
document.querySelector("#saving-person")?.addEventListener("change", function(e) {
    const newInput = document.querySelector("#saving-person-new");
    if (e.target.value === '__add_new__') {
        if (newInput) newInput.style.display = 'block';
        if (newInput) newInput.required = true;
    } else {
        if (newInput) newInput.style.display = 'none';
        if (newInput) newInput.required = false;
    }
    updateRemoveButton('person', e.target);
});

document.querySelector("#saving-type")?.addEventListener("change", function(e) {
    const newInput = document.querySelector("#saving-type-new");
    if (e.target.value === '__add_new__') {
        if (newInput) newInput.style.display = 'block';
        if (newInput) newInput.required = true;
    } else {
        if (newInput) newInput.style.display = 'none';
        if (newInput) newInput.required = false;
    }
    updateRemoveButton('saving', e.target);
});

document.querySelector("#saving-interest-type")?.addEventListener("change", function(e) {
    const newInput = document.querySelector("#saving-interest-type-new");
    if (e.target.value === '__add_new__') {
        if (newInput) newInput.style.display = 'block';
        if (newInput) newInput.required = true;
    } else {
        if (newInput) newInput.style.display = 'none';
        if (newInput) newInput.required = false;
    }
    updateRemoveButton('interest', e.target);
});

document.addEventListener("DOMContentLoaded", () => {
    loadCustomValues();
    renderTable();
    clearForm({ silent: true });
    // Update remove buttons on load
    const personSelect = document.querySelector("#saving-person");
    const typeSelect = document.querySelector("#saving-type");
    const interestTypeSelect = document.querySelector("#saving-interest-type");
    if (personSelect) updateRemoveButton('person', personSelect);
    if (typeSelect) updateRemoveButton('saving', typeSelect);
    if (interestTypeSelect) updateRemoveButton('interest', interestTypeSelect);
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
})();

