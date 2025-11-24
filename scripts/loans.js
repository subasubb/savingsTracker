;(function() {
    // State variables
    let PERSON_NAMES = ["Abi", "Banumathi", "Subash", "Subbaian"];
    let filterTerm = "";
    let filterPerson = "";
    let loanSort = { col: 0, dir: 1 };

    // DOM elements
    const loanForm = document.getElementById("loan-form");
    const loanIdInput = document.getElementById("loan-id");
    const loanPersonInput = document.getElementById("loan-person");
    const loanAmountInput = document.getElementById("loan-amount");
    const loanInterestPercentInput = document.getElementById("loan-interest-percent");
    const loanInterestInput = document.getElementById("loan-interest");
    const loanDateInput = document.getElementById("loan-date");
    const loanHasDocumentSelect = document.getElementById("loan-has-document");
    const loanDocumentDetailsLabel = document.getElementById("document-details-label");
    const loanDocumentDetailsInput = document.getElementById("loan-document-details");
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
        const amount = parseFloat(loanAmountInput.value) || 0;
        const interestPercent = parseFloat(loanInterestPercentInput.value) || 0;

        // Simple interest calculation: amount × percent / 100
        const interest = (amount * interestPercent) / 100;
        loanInterestInput.value = interest.toFixed(2);
    }

    /**
     * Build form data object
     */
    function buildFormData() {
        return {
            person: (loanPersonInput.value || "").trim(),
            amount: loanAmountInput.value,
            interestPercent: loanInterestPercentInput.value,
            interest: loanInterestInput.value,
            loanDate: loanDateInput.value,
            hasDocument: loanHasDocumentSelect.value,
            documentDetails: loanDocumentDetailsInput.value
        };
    }

    /**
     * Validate form data
     */
    function validateFormData(data) {
        if (!data.person || data.person.trim() === "") {
            return "Please enter or select a name.";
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
        loanPersonInput.value = loan.person;
        loanAmountInput.value = loan.amount;
        loanInterestPercentInput.value = loan.interestPercent;
        loanInterestInput.value = loan.interest;
        loanDateInput.value = loan.loanDate;
        loanHasDocumentSelect.value = loan.hasDocument;
        loanDocumentDetailsInput.value = loan.documentDetails;

        // Update document details visibility
        toggleDocumentDetails();

        // Show delete button
        deleteBtn.hidden = false;

        // Scroll to form
        loanForm.scrollIntoView({ behavior: "smooth" });
        loanPersonInput.focus();
    }

    /**
     * Clear form
     */
    function clearForm() {
        loanIdInput.value = "";
        loanPersonInput.value = "";
        loanAmountInput.value = "";
        loanInterestPercentInput.value = "";
        loanInterestInput.value = "";
        setDefaultLoanDate();
        loanHasDocumentSelect.value = "No";
        loanDocumentDetailsInput.value = "";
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
        return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' });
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

                // Simplify actions: allow only delete inline action for all records (closed or active)
                const actions = `<button type="button" class="link-button delete-inline" data-id="${loan.id}">Delete</button>`;

                row.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${loan.person}</td>
                    <td>₹ ${formatCurrency(loan.amount)}</td>
                    <td>${parseFloat(loan.interestPercent).toFixed(2)}%</td>
                    <td>₹ ${formatCurrency(loan.interest)}</td>
                    <td>${formatDate(loan.loanDate)}</td>
                    <td><span class="status-${loan.hasDocument === 'Yes' ? 'active' : 'inactive'}">${loan.hasDocument}</span></td>
                    <td>${actions}</td>
                `;

            loanTable.appendChild(row);
        });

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

        // Interest percentage change
        loanInterestPercentInput.addEventListener("blur", calculateInterest);
        loanAmountInput.addEventListener("blur", calculateInterest);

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
