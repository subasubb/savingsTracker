;(function(){
const { getSavings, listenToStorageChanges } = window.SavingsStore;
const { formatCurrency, formatDate, toCsv, downloadBlob, sortSavingsByMaturity, parseNumber } = window.Utils;

const csvButton = document.querySelector("#download-csv");
const xlsxButton = document.querySelector("#download-xlsx");
const pdfButton = document.querySelector("#download-pdf");
const tableBody = document.querySelector("#export-table tbody");

function renderPreview() {
    const savings = sortSavingsByMaturity(getSavings());
    tableBody.innerHTML = "";
    if (savings.length === 0) {
        tableBody.innerHTML =
            '<tr class="empty-row"><td colspan="5">No savings to export yet.</td></tr>';
        return;
    }

    const rows = savings
        .map((saving, index) => {
            return `<tr>
                <td>${index + 1}</td>
                <td>${saving.person || "-"}</td>
                <td>${saving.savingType}</td>
                <td>${formatCurrency(saving.amount)}</td>
                <td>${formatCurrency(saving.interest)}</td>
                <td>${formatDate(saving.maturityDate)}</td>
            </tr>`;
        })
        .join("");
    tableBody.insertAdjacentHTML("beforeend", rows);
}

function handleCsvDownload() {
    const savings = getSavings();
    if (savings.length === 0) {
        alert("No data to export yet.");
        return;
    }
    const csv = toCsv(savings);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, `savings-${timestamp()}.csv`);
}

function handleXlsxDownload() {
    const savings = getSavings();
    if (savings.length === 0) {
        alert("No data to export yet.");
        return;
    }
    if (!window.XLSX) {
        alert("Excel exporter failed to load.");
        return;
    }
    const worksheetData = [["S.No", "Name", "Saving Type", "Amount", "Interest amount", "Maturity Date"]];
    savings.forEach((saving, index) => {
        worksheetData.push([
            index + 1,
            saving.person || "",
            saving.savingType,
            parseNumber(saving.amount),
            parseNumber(saving.interest),
            saving.maturityDate,
        ]);
    });
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);
    XLSX.utils.book_append_sheet(workbook, worksheet, "Savings");
    XLSX.writeFile(workbook, `savings-${timestamp()}.xlsx`);
}

function handlePdfDownload() {
    const savings = getSavings();
    if (savings.length === 0) {
        alert("No data to export yet.");
        return;
    }
    const jsPDF = window.jspdf?.jsPDF;
    if (!jsPDF) {
        alert("PDF exporter failed to load.");
        return;
    }
    const doc = new jsPDF({ orientation: "landscape" });
    if (typeof doc.autoTable !== "function") {
        alert("PDF table plugin failed to load.");
        return;
    }
    doc.setFontSize(16);
    doc.text("Savings Report", 14, 18);
    doc.setFontSize(11);

    const tableData = savings.map((saving, index) => [
        index + 1,
        saving.person || "-",
        saving.savingType,
        formatCurrency(saving.amount),
        formatCurrency(saving.interest),
        formatDate(saving.maturityDate),
    ]);

    const headers = [["S.No", "Name", "Saving Type", "Amount", "Interest amount", "Maturity Date"]];

    doc.autoTable({
        head: headers,
        body: tableData,
        startY: 24,
        styles: { fontSize: 10 },
    });

    doc.save(`savings-${timestamp()}.pdf`);
}

function timestamp() {
    return new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
}

csvButton?.addEventListener("click", handleCsvDownload);
xlsxButton?.addEventListener("click", handleXlsxDownload);
pdfButton?.addEventListener("click", handlePdfDownload);

listenToStorageChanges(() => {
    renderPreview();
});

document.addEventListener("DOMContentLoaded", () => {
    renderPreview();
    const yearEl = document.querySelector("#copyright-year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
})();

