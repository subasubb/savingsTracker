;(function() {
    // State variables
    let PERSON_NAMES = ["Abi", "Banumathi", "Subash", "Subbaian"];
    let filterTerm = "";
    let filterPerson = "";
    let loanSort = { col: 0, dir: 1 };

    // DOM elements
    const loanForm = document.getElementById("loan-form");
    const loanIdInput = document.getElementById("loan-id");
    const loanPersonSelect = document.getElementById("loan-person");
    const loanPersonNewInput = document.getElementById("loan-person-new");
    const loanAmountInput = document.getElementById("loan-amount");
    const loanInterestPercentInput = document.getElementById("loan-interest-percent");
    const loanInterestInput = document.getElementById("loan-interest");
    const loanDateInput = document.getElementById("loan-date");
    const loanHasDocumentSelect = document.getElementById("loan-has-document");
    const loanDocumentDetailsLabel = document.getElementById("document-details-label");
    const loanDocumentDetailsInput = document.getElementById("loan-document-details");
    const loanRemarksInput = document.getElementById("loan-remarks");
    const resetBtn = document.getElementById("reset-btn");
    const deleteBtn = document.getElementById("delete-btn");
    const loanTable = document.getElementById("loan-table").getElementsByTagName("tbody")[0];
    const personFilterSelect = document.getElementById("person-filter");
    const searchInput = document.getElementById("search-input");
    const formFeedback = document.querySelector(".form-feedback");
    // No manage close modal here; close should be performed from person view only.

    /**
     * Initialize the page
     */
    function init() {
        setDefaultLoanDate();
        updatePersonSelectOptions();
        updatePersonFilterOptions();
        renderTable();
        attachEventListeners();
        LoansStore.listenToStorageChanges(renderTable);
    }

    /**
     * Set default loan date to today
     */
    function setDefaultLoanDate() {
        const today = new Date().toISOString().split('T')[0];
        loanDateInput.value = today;
    }

    // Name is now a free text input; custom-person insert logic removed.

    /**
     * Update person select options from loan storage
     */
    function updatePersonSelectOptions() {
        const persons = LoansStore.getAllLoanPersonNames();
        const currentValue = loanPersonSelect.value;

        // Clear select except placeholder
        const options = loanPersonSelect.querySelectorAll("option");
        options.forEach(opt => {
            if (opt.value !== "") {
                opt.remove();
            }
        });

         // Add the "Add new" option at the end
        const addNewOption = document.createElement("option");
        addNewOption.value = '__add_new__';
        addNewOption.textContent = '+ Add New Name';
        loanPersonSelect.appendChild(addNewOption);

        // Add person options
        persons.forEach(person => {
            const option = document.createElement("option");
            option.value = person;
            option.textContent = person;
            loanPersonSelect.appendChild(option);
        });

        // Restore previous value if it still exists
        if (currentValue && (currentValue === '__add_new__' || persons.includes(currentValue))) {
            loanPersonSelect.value = currentValue;
        }
    }

    /**
     * Update person filter options
     */
    function updatePersonFilterOptions() {
        const persons = LoansStore.getUniquePersons();
        const currentValue = personFilterSelect.value;

        // Clear filter options except "All"
        const options = personFilterSelect.querySelectorAll("option");
        options.forEach(opt => {
            if (opt.value !== "") {
                opt.remove();
            }
        });

        // Add person options from storage
        persons.forEach(person => {
            const option = document.createElement("option");
            option.value = person;
            option.textContent = person;
            personFilterSelect.appendChild(option);
        });

        // Restore previous value if it still exists
        personFilterSelect.value = currentValue || "";
    }

    /**
     * Calculate interest automatically
     */
    function calculateInterest() {
        const amount = parseFloat(loanAmountInput.value.replace(/,/g, '')) || 0;
        const interestPercent = parseFloat(loanInterestPercentInput.value) || 0;

        // Simple interest calculation: amount × percent / 100
        const interest = (amount * interestPercent) / 100;
        loanInterestInput.value = interest.toFixed(2);
    }

    /**
     * Build form data object
     */
    function buildFormData() {
        // If adding a new person, use the input value; otherwise use select value
        let personValue = loanPersonSelect.value;
        if (personValue === '__add_new__') {
            personValue = (loanPersonNewInput.value || "").trim();
        }
        
        return {
            person: personValue,
            amount: loanAmountInput.value,
            interestPercent: loanInterestPercentInput.value,
            interest: loanInterestInput.value,
            loanDate: loanDateInput.value,
            hasDocument: loanHasDocumentSelect.value,
            documentDetails: loanDocumentDetailsInput.value,
            remarks: loanRemarksInput.value
        };
    }

    /**
     * Validate form data
     */
    function validateFormData(data) {
        if (!data.person || data.person.trim() === "") {
            return "Please select or enter a name.";
        }
        if (!data.amount || parseFloat(data.amount) <= 0) {
            return "Loan amount must be greater than 0.";
        }
        if (!data.interestPercent || parseFloat(data.interestPercent) < 0) {
            return "Interest percentage must be valid and non-negative.";
        }
        if (!data.loanDate) {
            return "Please select a loan date.";
        }
        if (data.hasDocument === "Yes" && (!data.documentDetails || data.documentDetails.trim() === "")) {
            return "Please enter document details.";
        }
        return null;
    }

    /**
     * Show feedback message
     */
    function showFeedback(message, isError = false) {
        formFeedback.textContent = message;
        formFeedback.style.color = isError ? "#dc2626" : "#64748b";
    }

    /**
     * Clear feedback message
     */
    function clearFeedback() {
        formFeedback.textContent = "";
    }

    /**
     * Populate form for editing
     */
    function populateForm(id) {
        const loan = LoansStore.getLoanById(id);
        if (!loan) return;
        // Do not allow editing closed loans from Manage view (respect canonical `closed` flag)
        const closed = (loan.closed === true || loan.closed === 'true' || loan.closed === 1);
        if (closed) {
            showFeedback('This loan is closed and cannot be edited from Manage. Use history or Reopen from Manage if needed.', true);
            return;
        }

        loanIdInput.value = id;
        loanPersonSelect.value = loan.person;
        loanAmountInput.value = loan.amount;
        loanInterestPercentInput.value = loan.interestPercent;
        loanInterestInput.value = loan.interest;
        loanDateInput.value = loan.loanDate;
        loanHasDocumentSelect.value = loan.hasDocument;
        loanDocumentDetailsInput.value = loan.documentDetails;
        loanRemarksInput.value = loan.remarks || "";

        // Update document details visibility
        toggleDocumentDetails();

        // Show delete button
        deleteBtn.hidden = false;

        // Scroll to form
        loanForm.scrollIntoView({ behavior: "smooth" });
        loanPersonSelect.focus();
    }

    /**
     * Clear form
     */
    function clearForm() {
        loanIdInput.value = "";
        loanPersonSelect.value = "";
        loanPersonNewInput.value = "";
        loanPersonNewInput.style.display = "none";
        loanPersonNewInput.required = false;
        loanAmountInput.value = "";
        loanInterestPercentInput.value = "";
        loanInterestInput.value = "";
        setDefaultLoanDate();
        loanHasDocumentSelect.value = "No";
        loanDocumentDetailsInput.value = "";
        loanRemarksInput.value = "";
        loanDocumentDetailsLabel.style.display = "none";
        deleteBtn.hidden = true;
        clearFeedback();
    }

    /**
     * Toggle document details visibility
     */
    function toggleDocumentDetails() {
        if (loanHasDocumentSelect.value === "Yes") {
            loanDocumentDetailsLabel.style.display = "block";
        } else {
            loanDocumentDetailsLabel.style.display = "none";
            loanDocumentDetailsInput.value = "";
        }
    }

    /**
     * Toggle custom person input
     */
    // custom person logic removed; Name is plain text input.

    /**
     * Format currency value
     */
    function formatCurrency(value) {
        const num = parseFloat(value) || 0;
        // Format as Indian Rupees without symbol to keep consistent with app style (₹ shown in headings)
        return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    }

    /**
     * Format date
     */
    function formatDate(dateString) {
        const date = new Date(dateString + 'T00:00:00');
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
    }

    /**
     * Render the loans table
     */
    function renderTable() {
        const loans = LoansStore.getLoans();

        // Apply filters
        let filtered = loans.filter(loan => {
            const matchesPerson = !filterPerson || loan.person === filterPerson;
            const loanDetails = `${loan.person} ${loan.hasDocument || ""} ${loan.documentDetails || ""}`.toLowerCase();
            const matchesSearch = loanDetails.includes(filterTerm.toLowerCase());
            return matchesPerson && matchesSearch;
        });

        // Apply sorting
        if (loanSort.col === 0) {
            filtered.sort((a, b) => loanSort.dir * b.createdAt.localeCompare(a.createdAt));
        } else if (loanSort.col === 1) {
            filtered.sort((a, b) => loanSort.dir * a.person.localeCompare(b.person));
        } else if (loanSort.col === 2) {
            filtered.sort((a, b) => loanSort.dir * (a.amount - b.amount));
        } else if (loanSort.col === 3) {
            filtered.sort((a, b) => loanSort.dir * (a.interestPercent - b.interestPercent));
        } else if (loanSort.col === 4) {
            filtered.sort((a, b) => loanSort.dir * (a.interest - b.interest));
        } else if (loanSort.col === 5) {
            filtered.sort((a, b) => loanSort.dir * a.loanDate.localeCompare(b.loanDate));
        }

        // Clear table
        loanTable.innerHTML = "";

        if (filtered.length === 0) {
            loanTable.innerHTML = '<tr class="empty-row"><td colspan="8">No loans match your filters. Try adding or adjusting your search.</td></tr>';
            return;
        }

        // Render rows
        filtered.forEach((loan, index) => {
            const row = document.createElement("tr");
            row.dataset.id = loan.id;

                // Check if loan is closed
                const isClosed = loan.closed === true || loan.closed === 'true' || loan.closed === 1;
                
                // Build actions: Edit button (disabled if closed), and Delete button
                let actions = '';
                if (isClosed) {
                    actions = `<button type="button" class="link-button edit" data-id="${loan.id}" disabled title="Closed loans cannot be edited. Use Reopen if needed.">Edit</button>
                                <button type="button" class="link-button reopen" data-id="${loan.id}">Reopen</button>
                                <button type="button" class="link-button delete-inline" data-id="${loan.id}">Delete</button>`;
                } else {
                    actions = `<button type="button" class="link-button edit" data-id="${loan.id}">Edit</button>
                                <button type="button" class="link-button delete-inline" data-id="${loan.id}">Delete</button>`;
                }

                row.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${loan.person}</td>
                    <td>₹ ${formatCurrency(loan.amount)}</td>
                    <td>${parseFloat(loan.interestPercent).toFixed(2)}%</td>
                    <td>₹ ${formatCurrency(loan.interest)}</td>
                    <td>${formatDate(loan.loanDate)}</td>
                    <td><span class="status-${loan.hasDocument === 'Yes' ? 'active' : 'inactive'}">${loan.hasDocument}</span></td>
                    <td>${loan.remarks || '-'}</td>
                    <td>${actions}</td>
                `;

            loanTable.appendChild(row);
        });

        updatePersonSelectOptions();
        updatePersonFilterOptions();
    }

    /**
     * Attach event listeners
     */
    function attachEventListeners() {
        // Form submission
        loanForm.addEventListener("submit", function(e) {
            e.preventDefault();
            
            const data = buildFormData();
            const error = validateFormData(data);

            if (error) {
                showFeedback(error, true);
                return;
            }

            // If adding a new person, ensure it's saved to storage
            if (data.person && loanPersonSelect.value === '__add_new__') {
                LoansStore.addCustomPerson(data.person);
            }

            const loanId = loanIdInput.value;

            if (loanId) {
                LoansStore.updateLoan(loanId, data);
                showFeedback("Loan updated successfully.");
            } else {
                LoansStore.addLoan(data);
                showFeedback("Loan added successfully.");
            }

            clearForm();
            renderTable();
        });

        // Reset button
        resetBtn.addEventListener("click", function(e) {
            e.preventDefault();
            clearForm();
        });

        // Delete button
        deleteBtn.addEventListener("click", function(e) {
            e.preventDefault();
            
            const loanId = loanIdInput.value;
            if (!loanId) return;

            if (confirm("Are you sure you want to delete this loan? This action cannot be undone.")) {
                LoansStore.deleteLoan(loanId);
                showFeedback("Loan deleted successfully.");
                clearForm();
                renderTable();
            }
        });

        // No person select behavior; name is free text input.

        // Person select change event
        loanPersonSelect.addEventListener("change", function(e) {
            const newInput = loanPersonNewInput;
            if (e.target.value === '__add_new__') {
                newInput.style.display = 'block';
                newInput.required = true;
                newInput.focus();
            } else {
                newInput.style.display = 'none';
                newInput.required = false;
                newInput.value = '';
            }
        });

        // Interest percentage change
        loanInterestPercentInput.addEventListener("blur", calculateInterest);
        loanAmountInput.addEventListener("blur", calculateInterest);

        // Amount field: remove commas on blur to keep input clean
        loanAmountInput.addEventListener("blur", function(e) {
            e.target.value = e.target.value.replace(/,/g, '');
        });

        // Document availability change
        loanHasDocumentSelect.addEventListener("change", toggleDocumentDetails);

        // Person filter
        personFilterSelect.addEventListener("change", function(e) {
            filterPerson = e.target.value;
            renderTable();
        });

        // Search input
        searchInput.addEventListener("input", function(e) {
            filterTerm = e.target.value;
            renderTable();
        });

        // Table button clicks (edit, mark-close)
        loanTable.addEventListener("click", function(e) {
            const editBtn = e.target.closest("button.edit");
            if (editBtn) {
                const loanId = editBtn.dataset.id;
                populateForm(loanId);
                return;
            }

            const reopenBtn = e.target.closest("button.reopen");
            if (reopenBtn) {
                const loanId = reopenBtn.dataset.id;
                const loan = LoansStore.getLoanById(loanId);
                if (!loan) return;
                if (!confirm('Reopen this loan? This will unset the closed flag and allow editing.')) return;
                LoansStore.updateLoan(loanId, { closed: false, closedOn: null });
                showFeedback('Loan reopened. You can now edit it.', false);
                renderTable();
                return;
            }

            const deleteInline = e.target.closest("button.delete-inline");
            if (deleteInline) {
                const loanId = deleteInline.dataset.id;
                if (!loanId) return;
                if (!confirm('Are you sure you want to delete this loan? This action cannot be undone.')) return;
                LoansStore.deleteLoan(loanId);
                showFeedback('Loan deleted successfully.');
                clearForm();
                renderTable();
                return;
            }
        });

        // No manage modal handlers (closing handled in person page)
    }

    // Initialize on page load
    document.addEventListener("DOMContentLoaded", init);
})();
