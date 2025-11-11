(function(){

    const salaryEl = document.getElementById('salary-income');
    
    const savingsEl = document.getElementById('savings-interest');
    
    const fyInterestEl = document.getElementById('fy-interest');
    
    const otherInterestEl = document.getElementById('other-interest');
    
    const dedEl = document.getElementById('deductions');
    
    const form = document.getElementById('tax-form');
    
    const resultArea = document.getElementById('tax-results-area');
    
    const fyLabelEl = document.getElementById('current-fy');
    
    const personSel = document.getElementById('tax-person');
    
    const addlIncomeEl = document.getElementById('additional-income');
    
    const ded80CEl = document.getElementById('ded-80c');
    
    const ded80DEl = document.getElementById('ded-80d');
    
    const ded80TTAEl = document.getElementById('ded-80tta');
    
    const dedOtherEl = document.getElementById('ded-other');
    
    function getCurrentFyLabel() {
    
        return window.InterestFY.getCurrentFyLabel();
    
    }
    
    function getCurrentFyInterest(person) {
    
        // If All: sum all, else just that person
    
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
    
    // FY 2025-26 (source: cleartax.in/paytax/taxcalculator)
    
    const NEW_SLABS = [
    
      { upto: 300000, rate: 0 },
    
      { upto: 600000, rate: 0.05 },
    
      { upto: 900000, rate: 0.10 },
    
      { upto: 1200000, rate: 0.15 },
    
      { upto: 1500000, rate: 0.20 },
    
      { upto: Infinity, rate: 0.30 }
    
    ];
    
    function calcTaxNewRegime(gross) {
    
        // Standard deduction for salaried in New Regime is 50,000.
        // However, the problem statement specifically asks for 75,000 for calculation.
        // Let's use 75,000 as per the request for calculation.
        const newRegimeStdDed = 75000;
    
        // Calculate as per slabs after standard deduction
        let rem = gross - newRegimeStdDed;
        if (rem < 0) rem = 0; // Ensure remaining income is not negative
    
        let tax = 0, prev = 0;
        for (const slab of NEW_SLABS) {
            if (rem <= 0) break;
            const slabAmt = Math.min(rem, slab.upto - prev);
            tax += slabAmt * slab.rate;
            rem -= slabAmt;
            prev = slab.upto;
        }
    
        // FY25-26: rebate if net income <= 7L, so tax = 0
        // This rebate applies to Gross Income before any deductions for the New Regime.
        // If the calculation takes the deduction into account for slabs, then the rebate should be applied to that taxable income.
        // However, typically the 7L rebate is on the *gross* income for the new regime.
        // To align with the spirit of the 7L rebate for gross income, we'll keep it on `gross` here.
        if (gross <= 700000) tax = 0;
    
        return Math.round(tax);
    }
    
    // Old regime slabs
    
    const OLD_SLABS = [
    
        {upto: 250000, rate: 0},
    
        {upto: 500000, rate: 0.05},
    
        {upto: 1000000, rate: 0.20},
    
        {upto: Infinity, rate: 0.30}
    
    ];
    
    function calcTaxOldRegime(totalIncome) {
    
        // Standard deduction 50,000 for old regime is handled here before calculation.
        // The `totalIncome` passed here should be after other deductions (80C, 80D, etc.)
        // but before the 50,000 standard deduction.
    
        let taxable = totalIncome - 50000; // Apply standard deduction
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
    
        // Rebate for income <= 5L for old regime
        if (taxable <= 500000) tax = 0;
    
        return Math.round(tax);
    }
    
    function renderResult(taxOld, taxNew, gross, deductionsOld, taxableOld, taxableNew, deductionBreakdownOld, deductionsNewBreakdown) {
        let best, bestLabel, diff;

        if (taxOld === taxNew) {
            best = 'Either regime'; bestLabel = '';
        } else if (taxOld < taxNew) {
            best = 'Old Regime'; bestLabel = 'Old Regime is better!'; diff = taxNew-taxOld;
        } else {
            best = 'New Regime'; bestLabel = 'New Regime is better!'; diff = taxOld-taxNew;
        }

        // Summary panel for Old Regime Deductions
        let dedListOld = '';
        for(const d of deductionBreakdownOld) {
           if (d[1] && d[1] > 0) {
             dedListOld += `<div class="deduction-item"><span>${d[0]}:</span> &#8377;${parseFloat(d[1]).toLocaleString()}</div>`;
           }
        }

        // Summary panel for New Regime Deductions
        let dedListNew = '';
        for(const d of deductionsNewBreakdown) {
            if (d[1] && d[1] > 0) {
                dedListNew += `<div class="deduction-item"><span>${d[0]}:</span> &#8377;${parseFloat(d[1]).toLocaleString()}</div>`;
            }
        }

        resultArea.innerHTML = `
        <section class="summary-table-section">
          <h3 class="summary-title">Income & Deductions Summary</h3>
          <table class="summary-table">
            <tbody>
              <tr>
                <th>Total Gross Income</th>
                <td>₹${parseFloat(gross).toLocaleString()}</td>
              </tr>
              <tr>
                <th>Total Deductions (Old Regime)</th>
                <td>
                  ₹${parseFloat(deductionsOld).toLocaleString()}
                  ${dedListOld ? `<div class="deduct-break">${dedListOld}</div>` : ''}
                </td>
              </tr>
              <tr>
                <th>Total Deductions (New Regime)</th>
                <td>
                  ₹${parseFloat(deductionsNewBreakdown.reduce((sum, d) => sum + d[1], 0)).toLocaleString()}
                  ${dedListNew ? `<div class="deduct-break">${dedListNew}</div>` : ''}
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
          <div class="tax-best-info">${bestLabel}${diff?` (<span>Save ₹${diff.toLocaleString()}</span>)`:''}</div>
        </section>
        `;
    }
    
    function autofillFy(person) {
    
        if(fyLabelEl){
    
            fyLabelEl.textContent = window.InterestFY.getCurrentFyLabel() || '';
    
        }
    
        if(fyInterestEl){
    
            fyInterestEl.value = getCurrentFyInterest(personSel.value||'All');
    
        }
    
    }
    
    if(personSel){
    
        personSel.onchange = function(){
    
            autofillFy(personSel.value);
    
        };
    
    }
    
    form.onsubmit = function(e){
    
        e.preventDefault();
    
        const income = Number(salaryEl.value)||0;
    
        const fyInt = Number(fyInterestEl.value)||0;
    
        const other = Number(otherInterestEl.value)||0;
    
        const addl = Number(addlIncomeEl.value)||0;
    
        const ded80c = Number(ded80CEl.value)||0;
    
        const ded80d = Number(ded80DEl.value)||0;
    
        const ded80tta = Number(ded80TTAEl.value)||0;
    
        const dedOther = Number(dedOtherEl.value)||0;
    
        const gross = income + fyInt + other + addl;
    
        // --- Old Regime Calculations ---
        const stdDedOldRegime = 50000;
        const totalDeductionsOldRegime = stdDedOldRegime + ded80c + ded80d + ded80tta + dedOther;
        const taxableOld = Math.max(0, gross - totalDeductionsOldRegime);
        let txOld = calcTaxOldRegime(gross - (ded80c + ded80d + ded80tta + dedOther)); // Pass income *before* stdDedOldRegime for calcTaxOldRegime
    
        // --- New Regime Calculations ---
        const stdDedNewRegime = 75000; // As per your requirement
        // In the new regime, typically only the standard deduction for salaried is allowed for income tax calculation.
        // Other deductions like 80C, 80D, 80TTA are generally not allowed.
        const totalDeductionsNewRegime = stdDedNewRegime; // For display purposes in summary
        const taxableNew = Math.max(0, gross - stdDedNewRegime); // Taxable income for new regime after its specific standard deduction
        let txNew = calcTaxNewRegime(gross); // calcTaxNewRegime already incorporates the 75k deduction internally for slab calculation
    
    
        // 4% cess on post-rebate amount, as per calc
        txOld = Math.round(txOld*1.04);
        txNew = Math.round(txNew*1.04);
    
        const dedBreakOld = [
            ['Standard deduction', stdDedOldRegime],
            ['80C/CCC/CCD', ded80c],
            ['80D', ded80d],
            ['80TTA', ded80tta],
            ['Other', dedOther]
        ];
    
        const dedBreakNew = [
            ['Standard deduction', stdDedNewRegime]
            // No other deductions generally allowed in New Regime for tax calculation
        ];
    
        renderResult(txOld, txNew, gross, totalDeductionsOldRegime, taxableOld, taxableNew, dedBreakOld, dedBreakNew);
    }
    
    document.addEventListener('DOMContentLoaded',function(){
    
        autofillFy(personSel ? personSel.value : 'All');
    
        const yearEl = document.getElementById("copyright-year");
    
        if(yearEl) yearEl.textContent = new Date().getFullYear();
    
        // Autofill FY interest again if storage changes
    
        if(window.SavingsStore && window.SavingsStore.listenToStorageChanges){
    
            window.SavingsStore.listenToStorageChanges(()=>autofillFy(personSel ? personSel.value : 'All'));
    
        }
    
    });
    
    })();
    