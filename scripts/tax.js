(function(){

    const salaryEl = document.getElementById('salary-income');
    const fyInterestEl = document.getElementById('fy-interest');
    const otherInterestEl = document.getElementById('other-interest');
    const form = document.getElementById('tax-form');
    const resultArea = document.getElementById('tax-results-area');
    const fyLabelEl = document.getElementById('current-fy');
    const personSel = document.getElementById('tax-person');
    const addlIncomeEl = document.getElementById('additional-income');
    const ded80CEl = document.getElementById('ded-80c');
    const ded80DEl = document.getElementById('ded-80d');
    const ded80TTAEl = document.getElementById('ded-80tta');
    const dedOtherEl = document.getElementById('ded-other');
    const suggestBtn = document.getElementById('suggest-investment');
    let breakdownVisible = false;

    function getCurrentFyLabel() {
        return window.InterestFY.getCurrentFyLabel();
    }

    function getCurrentFyInterest(person) {
        const { getSavingsByPerson, getUniquePeople } = window.SavingsStore;
        const FY = window.InterestFY;
        let total = 0;
        let people;
        if(!person || person==="All") people = (window.SavingsStore.getUniquePeople ? window.SavingsStore.getUniquePeople() : []);
        else people = [person];
        people.forEach(person => {
            const personSavings = getSavingsByPerson(person);
            const events = FY.generateAllInterestEvents(personSavings);
            const currFy = getCurrentFyLabel();
            events.forEach(ev => {
                if(FY.getFyBoundsForDate(ev.date).label === currFy) {
                    const saving = personSavings.find(s=>s.id===ev.savingId);
                    let amt = Number(ev.amount||0);
                    if (saving && saving.interestType === 'Quarterly') amt *= 4;
                    total += amt;
                }
            });
        });
        return total;
    }

    function getSavingsForSelection(selection){
        const store = window.SavingsStore;
        if (!store) return [];
        if (!selection || selection === 'All') return store.getSavings ? store.getSavings() : [];
        return store.getSavingsByPerson ? store.getSavingsByPerson(selection) : [];
    }

    function summarizeSavings(savings){
        const todayISO = new Date().toISOString().slice(0,10);
        return savings.reduce((acc, s) => {
            const amt = Number(s.amount || 0);
            acc.total += amt;
            if (!s.maturityDate || s.maturityDate >= todayISO) acc.active += amt;
            return acc;
        }, { total: 0, active: 0 });
    }

    const NEW_SLABS = [
      { upto: 300000, rate: 0 },
      { upto: 600000, rate: 0.05 },
      { upto: 900000, rate: 0.10 },
      { upto: 1200000, rate: 0.15 },
      { upto: 1500000, rate: 0.20 },
      { upto: Infinity, rate: 0.30 }
    ];

    function calcTaxNewRegime(gross) {
        const newRegimeStdDed = 75000;
        let rem = gross - newRegimeStdDed;
        if (rem < 0) rem = 0;
        let tax = 0, prev = 0;
        for (const slab of NEW_SLABS) {
            if (rem <= 0) break;
            const slabAmt = Math.min(rem, slab.upto - prev);
            tax += slabAmt * slab.rate;
            rem -= slabAmt;
            prev = slab.upto;
        }
        if (gross <= 700000) tax = 0;
        return Math.round(tax);
    }

    const OLD_SLABS = [
        {upto: 250000, rate: 0},
        {upto: 500000, rate: 0.05},
        {upto: 1000000, rate: 0.20},
        {upto: Infinity, rate: 0.30}
    ];

    function calcTaxOldRegime(totalIncome) {
        let taxable = totalIncome - 50000;
        if (taxable < 0) taxable = 0;
        let rem = taxable;
        let tax = 0;
        let prev = 0;
        for (const slab of OLD_SLABS) {
            if (rem <= 0) break;
            const slabAmt = Math.min(rem, slab.upto-prev);
            tax += slabAmt * slab.rate;
            rem -= slabAmt;
            prev = slab.upto;
        }
        if (taxable <= 500000) tax = 0;
        return Math.round(tax);
    }

    function gatherInputs(){
        return {
            income: Number(salaryEl.value)||0,
            fyInterest: Number(fyInterestEl.value)||0,
            otherInterest: Number(otherInterestEl.value)||0,
            additionalIncome: Number(addlIncomeEl.value)||0,
            ded80c: Number(ded80CEl.value)||0,
            ded80d: Number(ded80DEl.value)||0,
            ded80tta: Number(ded80TTAEl.value)||0,
            dedOther: Number(dedOtherEl.value)||0
        };
    }

    function isSenior(person) {
        return ["Banumathi", "Subbaian"].includes(person);
    }

    function computeTaxes(inputs, personName) {
        const SENIOR = isSenior(personName);
        // Income parts
        const gross = inputs.income + inputs.fyInterest + inputs.otherInterest + inputs.additionalIncome;

        // Standard Deductions
        const stdDed = 50000;
        // 80TTA or 80TTB for interest (up to 50,000 for seniors)
        let ded80tta = 0, ded80ttb = 0;
        if (SENIOR) {
            ded80ttb = Math.min(inputs.ded80tta, 50000); // 80TTB
        } else {
            ded80tta = Math.min(inputs.ded80tta, 10000); // 80TTA
        }
        // Old Regime
        let oldDeductions = stdDed
                        + Math.min(inputs.ded80c, 150000)
                        + Math.min(inputs.ded80d, 100000) // safe cap for family/senior
                        + ded80tta
                        + ded80ttb
                        + (inputs.dedOther||0);
        let taxableOld = Math.max(0, gross - oldDeductions);
        let txOld = calcTaxOldSlabs(taxableOld, SENIOR);
        // 87A rebate (taxable <= 5,00,000)
        if(taxableOld <= 500000) txOld = 0;
        // Health and education cess
        if(txOld > 0) txOld = Math.round(txOld * 1.04);

        // New Regime
        let newStdDed = 75000;
        let allowNps = 0; // Could expand for 80CCD(2)
        let newDeductions = newStdDed; // Most deductions disallowed except stdDed
        let taxableNew = Math.max(0, gross - newDeductions);
        let txNew = calcTaxNewSlabs_2025(taxableNew);
        let newRebate = 0;
        if (taxableNew <= 1200000) {
          newRebate = Math.min(txNew, 60000);
          txNew = txNew - newRebate;
          if (txNew < 0) txNew = 0;
        }
        if(txNew > 0) txNew = Math.round(txNew * 1.04);

        return {
            gross,
            txOld,
            txNew,
            taxableOld,
            taxableNew,
            totalDeductionsOldRegime: oldDeductions,
            totalDeductionsNewRegime: newDeductions,
            stdDedOldRegime: stdDed,
            stdDedNewRegime: newStdDed,
            senior: SENIOR,
        };
    }

    // Update old and new regime slab logic
    function calcTaxOldSlabs(taxable, SENIOR){
        if(SENIOR){
            // Senior (60+/80+): 0-3L (0%), 3-5L (5%)
            const slabs = [
                { upto: 300000, rate: 0 },
                { upto: 500000, rate: 0.05 },
                { upto: 1000000, rate: 0.20 },
                { upto: Infinity, rate: 0.30 }
            ];
            let rem = taxable, tax = 0, prev = 0;
            for(const slab of slabs){
                if(rem <= 0) break;
                const amt = Math.min(rem, slab.upto-prev);
                tax += amt * slab.rate;
                rem -= amt;
                prev = slab.upto;
            }
            return Math.round(tax);
        } else {
            // Regular : 0-2.5L (0%), 2.5-5L (5%)
            const slabs = [
                { upto: 250000, rate: 0 },
                { upto: 500000, rate: 0.05 },
                { upto: 1000000, rate: 0.20 },
                { upto: Infinity, rate: 0.30 }
            ];
            let rem = taxable, tax = 0, prev = 0;
            for(const slab of slabs){
                if(rem <= 0) break;
                const amt = Math.min(rem, slab.upto-prev);
                tax += amt * slab.rate;
                rem -= amt;
                prev = slab.upto;
            }
            return Math.round(tax);
        }
    }

    function calcTaxNewSlabs_2025(taxable){
        const slabs = [
            { upto: 400000, rate: 0 },
            { upto: 800000, rate: 0.05 },
            { upto: 1200000, rate: 0.10 },
            { upto: 1600000, rate: 0.15 },
            { upto: 2000000, rate: 0.20 },
            { upto: 2400000, rate: 0.25 },
            { upto: Infinity, rate: 0.30 }
        ];
        let rem = taxable, tax = 0, prev = 0;
        for(const slab of slabs){
            if(rem <= 0) break;
            const amt = Math.min(rem, slab.upto-prev);
            tax += amt * slab.rate;
            rem -= amt;
            prev = slab.upto;
        }
        return Math.round(tax);
    }

    function computeSuggestions(inputs, computed, selection){
        const oldThreshold = 500000;
        const newThreshold = 700000;
        const remainingOld = oldThreshold - computed.taxableOld;
        const remainingNew = newThreshold - computed.gross;
        const selectionLabel = !selection || selection === 'All' ? 'All people' : selection;
        return {
            selection: selectionLabel,
            currentFyInterest: inputs.fyInterest,
            gross: computed.gross,
            taxableOld: computed.taxableOld,
            old: {
                remaining: remainingOld,
                threshold: oldThreshold
            },
            new: {
                remaining: remainingNew,
                threshold: newThreshold
            }
        };
    }

    function renderResult(
        taxOld, taxNew, gross, deductionsOld, taxableOld, taxableNew, deductionBreakdownOld, deductionsNewBreakdown, suggestions,
        oldBreakdownHtml, newBreakdownHtml
    ) {
        // Main summary HTML
        let summaryHTML = `<section class='summary-table-section'>
            <h3 class='summary-title'>Summary</h3>
            <table class='summary-table'>
              <tbody>
                <tr>
                  <th>Total Gross Income</th>
                  <td>₹${parseFloat(gross).toLocaleString()}</td>
                </tr>
                <tr>
                  <th>Total Deductions (Old Regime)</th>
                  <td>
                    ₹${parseFloat(deductionsOld).toLocaleString()}
                    ${deductionBreakdownOld ? `<div class="deduct-break">${deductionBreakdownOld.map(d => `<div class="deduction-item"><span>${d[0]}:</span> &#8377;${parseFloat(d[1]).toLocaleString()}</div>`).join('')}</div>` : ''}
                  </td>
                </tr>
                <tr>
                  <th>Total Deductions (New Regime)</th>
                  <td>
                    ₹${parseFloat(deductionsNewBreakdown.reduce((sum, d) => sum + d[1], 0)).toLocaleString()}
                    ${deductionBreakdownOld ? `<div class="deduct-break">${deductionsNewBreakdown.map(d => `<div class="deduction-item"><span>${d[0]}:</span> &#8377;${parseFloat(d[1]).toLocaleString()}</div>`).join('')}</div>` : ''}
                  </td>
                </tr>
                <tr>
                  <th>Taxable Income (Old Regime)</th>
                  <td class="taxable-income">₹${parseFloat(taxableOld).toLocaleString()}</td>
                </tr>
                <tr>
                  <th>Taxable Income (New Regime)</th>
                  <td class="taxable-income">₹${parseFloat(taxableNew).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section class="summary-table-section" style="margin-top:2.5em">
            <h3 class="summary-title">Tax Calculation Result <span class="summary-caption">(including 4% Cess)</span></h3>
            <table class="summary-table regime-comp-table">
              <thead>
                <tr><th>Regime</th><th>Tax Payable</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Old Regime (std deduction + entered deductions)</td>
                  <td class="${taxOld === 0 ? 'tax-zero' : ''}">${taxOld === 0 ? "<b>0 (no tax)</b>" : '₹'+taxOld.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>New Regime (std deduction 75,000)</td>
                  <td class="${taxNew === 0 ? 'tax-zero' : ''}">${taxNew === 0 ? "<b>0 (no tax)</b>" : '₹'+taxNew.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
            <div class="tax-best-info">${taxOld === taxNew ? 'Either regime' : taxOld < taxNew ? 'Old Regime is better!' : 'New Regime is better!'}${taxOld !== taxNew ? ` (<span>Save ₹${Math.abs(taxOld - taxNew).toLocaleString()}</span>)` : ''}</div>
          </section>
          ${suggestions ? `
          <section class="summary-table-section" style="margin-top:2.5em">
            <h3 class="summary-title">Investment Headroom</h3>
            <p class="section-lead" style="margin-top:0;margin-bottom:1.1em;">For <b>${suggestions.selection}</b>, current FY interest is ₹${suggestions.currentFyInterest.toLocaleString()} and total gross income entered is ₹${suggestions.gross.toLocaleString()}.</p>
            <table class="summary-table">
              <tbody>
                <tr>
                  <th>Old Regime</th>
                  <td>
                    ${suggestions.old.remaining > 0
                      ? `You can earn/invest an additional <b>₹${suggestions.old.remaining.toLocaleString()}</b> (after deductions) before old-regime tax becomes payable.`
                      : `You are <b>₹${Math.abs(suggestions.old.remaining).toLocaleString()}</b> over the rebate threshold. Additional tax applies unless deductions are increased.`
                    }
                    <div class="deduct-break">Target taxable income ≤ ₹${suggestions.old.threshold.toLocaleString()} to stay tax-free in the old regime.</div>
                  </td>
                </tr>
                <tr>
                  <th>New Regime</th>
                  <td>
                    ${suggestions.new.remaining > 0
                      ? `You can earn an additional <b>₹${suggestions.new.remaining.toLocaleString()}</b> before crossing the ₹${suggestions.new.threshold.toLocaleString()} rebate window.`
                      : `Gross income exceeds the ₹${suggestions.new.threshold.toLocaleString()} rebate limit by <b>₹${Math.abs(suggestions.new.remaining).toLocaleString()}</b>. Review income components to remain tax-free.`
                    }
                  </td>
                </tr>
              </tbody>
            </table>
          </section>` : ''}
          <button id="toggle-breakdown" class="secondary-btn" style="margin-top:1em;margin-bottom:1em">
            <i class="fa-solid fa-list"></i> Show Tax Calculation Breakdown
          </button>
          <div id="breakdown-section" style="display:none">
            <h3 class='summary-title'>Tax Calculation Breakdown</h3>
            <div class='breakdown-tables-container' style='display: flex; flex-wrap: wrap; gap: 2em; align-items:flex-start'>${oldBreakdownHtml}${newBreakdownHtml}</div>
          </div>`;
        resultArea.innerHTML = summaryHTML;
        let shown = breakdownVisible;
        const toggleBtn = document.getElementById('toggle-breakdown');
        const breakdownSection = document.getElementById('breakdown-section');
        if(shown) {
          breakdownSection.style.display = 'block';
          toggleBtn.innerHTML = '<i class="fa-solid fa-list"></i> Hide Tax Calculation Breakdown';
        } else {
          breakdownSection.style.display = 'none';
          toggleBtn.innerHTML = '<i class="fa-solid fa-list"></i> Show Tax Calculation Breakdown';
        }
        toggleBtn.onclick = function() {
          shown = !shown;
          breakdownVisible = shown;
          breakdownSection.style.display = shown ? 'block' : 'none';
          toggleBtn.innerHTML = shown ? '<i class="fa-solid fa-list"></i> Hide Tax Calculation Breakdown' : '<i class="fa-solid fa-list"></i> Show Tax Calculation Breakdown';
        };
    }

    function slabBreakdownTable(taxable, slabs, regimeName, rebateCutoff, rebateText, actualTax, taxBeforeCess, isSenior) {
        let html = `<table class='breakdown-table'><thead><tr><th colspan="5">${regimeName} Slab Calculation</th></tr><tr><th>Taxable Range</th><th>Rate</th><th>Amount</th><th>Tax in Slab</th></tr></thead><tbody>`;
        let rem = taxable, prev = 0, summary = [];
        let total = 0;
        for(const slab of slabs){
          if(rem <= 0) break;
          const amt = Math.min(rem, slab.upto-prev);
          if(amt > 0){
            const slabTax = amt * slab.rate;
            html += `<tr><td>${prev+1} – ${slab.upto}</td><td>${(slab.rate*100).toFixed(0)}%</td><td>₹${amt.toLocaleString()}</td><td>₹${Math.round(slabTax).toLocaleString()}</td></tr>`;
            total += slabTax;
            rem -= amt;
          }
          prev = slab.upto;
        }
        html += `</tbody><tfoot>`;
        html += `<tr><th colspan="3">Total Slab Tax</th><td>₹${Math.round(total).toLocaleString()}</td></tr>`;
        if(taxable <= rebateCutoff) {
          html += `<tr><th colspan="3">Section 87A Rebate</th><td>(- ₹${Math.round(total).toLocaleString()})</td></tr>`;
          html += `<tr><td colspan="4" class='info'>${rebateText}</td></tr>`;
          total = 0;
        }
        if (actualTax > 0) {
          html += `<tr><th colspan="3">Cess (4%)</th><td>₹${(actualTax-taxBeforeCess).toLocaleString()}</td></tr>`;
        }
        html += `<tr><th colspan="3">Final Tax</th><td><b>${actualTax === 0 ? "0 (no tax)" : '₹'+actualTax.toLocaleString()}</b></td></tr>`;
        html += `</tfoot></table>`;
        return html;
    }

    function calculateAndRender(scrollToSuggestions){
        const inputs = gatherInputs();
        const computed = computeTaxes(inputs, personSel ? personSel.value : 'All');
        const selection = personSel ? (personSel.value || 'All') : 'All';
        const suggestions = computeSuggestions(inputs, computed, selection);
        const dedBreakOld = [
            ['Standard deduction', computed.stdDedOldRegime],
            ['80C/CCC/CCD', inputs.ded80c],
            ['80D', inputs.ded80d],
            ['80TTA', inputs.ded80tta],
            ['Other', inputs.dedOther]
        ];
        const dedBreakNew = [
            ['Standard deduction', computed.stdDedNewRegime]
        ];
        let oldHtml = '';
        let newHtml = '';
        // Build old regime breakdown
        {
          let isSeniorReg = isSenior(personSel ? personSel.value : 'All');
          let oldSlabs = isSeniorReg ? [
            { upto: 300000, rate: 0 },
            { upto: 500000, rate: 0.05 },
            { upto: 1000000, rate: 0.20 },
            { upto: Infinity, rate: 0.30 }
          ] : [
            { upto: 250000, rate: 0 },
            { upto: 500000, rate: 0.05 },
            { upto: 1000000, rate: 0.20 },
            { upto: Infinity, rate: 0.30 }
          ];
          oldHtml = slabBreakdownTable(
            computed.taxableOld, oldSlabs, isSeniorReg?"Old Regime (Senior)":"Old Regime",
            500000,
            "Full tax rebate if taxable ≤ ₹5,00,000 (Section 87A)",
            computed.txOld, computed.txOld > 0 ? Math.round(computed.txOld/1.04) : 0,
            isSeniorReg
          );
        }
        {
          // New regime always same slabs
          let newSlabs = [
            { upto: 400000, rate: 0 },
            { upto: 800000, rate: 0.05 },
            { upto: 1200000, rate: 0.10 },
            { upto: 1600000, rate: 0.15 },
            { upto: 2000000, rate: 0.20 },
            { upto: 2400000, rate: 0.25 },
            { upto: Infinity, rate: 0.30 }
          ];
          newHtml = slabBreakdownTable(
            computed.taxableNew, newSlabs, "New Regime",
            1200000,
            "Full tax rebate if taxable ≤ ₹12,00,000 (Section 87A)",
            computed.txNew, computed.txNew > 0 ? Math.round(computed.txNew/1.04) : 0,false
          );
        }
        renderResult(
            computed.txOld,
            computed.txNew,
            computed.gross,
            computed.totalDeductionsOldRegime,
            computed.taxableOld,
            computed.taxableNew,
            dedBreakOld,
            dedBreakNew,
            suggestions,
            oldHtml, newHtml
        );
        if (scrollToSuggestions) {
            const target = resultArea.querySelector('.summary-title:last-of-type');
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    form.onsubmit = function(e){
        e.preventDefault();
        const inputs = gatherInputs();
        const computed = computeTaxes(inputs, personSel ? personSel.value : 'All');
        const dedBreakOld = [
            ['Standard deduction', computed.stdDedOldRegime],
            ['80C/CCC/CCD', inputs.ded80c],
            ['80D', inputs.ded80d],
            ['80TTA', inputs.ded80tta],
            ['Other', inputs.dedOther]
        ];
        const dedBreakNew = [
            ['Standard deduction', computed.stdDedNewRegime]
        ];
        let oldHtml = '';
        let newHtml = '';
        // Build old regime breakdown
        {
          let isSeniorReg = isSenior(personSel ? personSel.value : 'All');
          let oldSlabs = isSeniorReg ? [
            { upto: 300000, rate: 0 },
            { upto: 500000, rate: 0.05 },
            { upto: 1000000, rate: 0.20 },
            { upto: Infinity, rate: 0.30 }
          ] : [
            { upto: 250000, rate: 0 },
            { upto: 500000, rate: 0.05 },
            { upto: 1000000, rate: 0.20 },
            { upto: Infinity, rate: 0.30 }
          ];
          oldHtml = slabBreakdownTable(
            computed.taxableOld, oldSlabs, isSeniorReg?"Old Regime (Senior)":"Old Regime",
            500000,
            "Full tax rebate if taxable ≤ ₹5,00,000 (Section 87A)",
            computed.txOld, computed.txOld > 0 ? Math.round(computed.txOld/1.04) : 0,
            isSeniorReg
          );
        }
        {
          // New regime always same slabs
          let newSlabs = [
            { upto: 400000, rate: 0 },
            { upto: 800000, rate: 0.05 },
            { upto: 1200000, rate: 0.10 },
            { upto: 1600000, rate: 0.15 },
            { upto: 2000000, rate: 0.20 },
            { upto: 2400000, rate: 0.25 },
            { upto: Infinity, rate: 0.30 }
          ];
          newHtml = slabBreakdownTable(
            computed.taxableNew, newSlabs, "New Regime",
            1200000,
            "Full tax rebate if taxable ≤ ₹12,00,000 (Section 87A)",
            computed.txNew, computed.txNew > 0 ? Math.round(computed.txNew/1.04) : 0,false
          );
        }
        renderResult(
            computed.txOld,
            computed.txNew,
            computed.gross,
            computed.totalDeductionsOldRegime,
            computed.taxableOld,
            computed.taxableNew,
            dedBreakOld,
            dedBreakNew,
            null,
            oldHtml, newHtml
        );
    };

    form.addEventListener('reset', function(){
        setTimeout(() => { resultArea.innerHTML = ''; breakdownVisible = false; }, 0);
    });

    suggestBtn?.addEventListener('click', function(e){
        e.preventDefault();
        calculateAndRender(true);
    });

    function autofillFy(person) {
        if(fyInterestEl){
            // Only autofill if a specific person is selected
            if(person && person !== '' && person !== 'All') {
                fyInterestEl.value = getCurrentFyInterest(person);
            } else {
                fyInterestEl.value = '';
            }
        }
        fyLabelEl.textContent = window.InterestFY.getCurrentFyLabel() || '';
    }

    if(personSel){
        personSel.addEventListener('change', function() {
            fyInterestEl.value = '';
        });
        personSel.onchange = function(){
            autofillFy(personSel.value);
        };
    }

    window.addEventListener('DOMContentLoaded', function() {
        autofillFy(personSel ? personSel.value : 'All');
        const yearEl = document.getElementById("copyright-year");
        if(yearEl) yearEl.textContent = new Date().getFullYear();
        if(window.SavingsStore && window.SavingsStore.listenToStorageChanges){
            window.SavingsStore.listenToStorageChanges(()=>autofillFy(personSel ? personSel.value : 'All'));
        }
    });

})();
    