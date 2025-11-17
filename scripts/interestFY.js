;(function(global){
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function addYears(dateStr, years) {
    const d = new Date(dateStr);
    const year = d.getUTCFullYear() + years;
    const month = d.getUTCMonth();
    const day = d.getUTCDate();
    const next = new Date(Date.UTC(year, month, day));
    return next.toISOString().slice(0,10);
}

function toISODate(date) {
    const d = new Date(date);
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0,10);
}

function getFyBoundsForDate(dateStr) {
    const d = new Date(dateStr);
    const year = d.getFullYear();
    const month = d.getMonth(); // 0=Jan
    // FY starts Apr 1. If before Apr (month < 3), FY = (year-1)-(year)
    const fyStartYear = month < 3 ? year - 1 : year;
    const start = new Date(fyStartYear, 3, 1); // Apr 1
    const end = new Date(fyStartYear + 1, 2, 31, 23, 59, 59, 999); // Mar 31 next year
    return { start, end, label: formatFyLabel(fyStartYear) };
}

function formatFyLabel(startYear) {
    const short = String((startYear + 1) % 100).padStart(2, "0");
    return `FY ${startYear}-${short}`;
}

function getCurrentFyLabel() {
    const today = new Date();
    const { label } = getFyBoundsForDate(today.toISOString().slice(0,10));
    return label;
}

function yearlySimpleInterest(amount, ratePct) {
    // Treat 'ratePct' as an annual interest amount (not percentage)
    return Number(ratePct) || 0;
}

function generateInterestEventsForSaving(saving) {
    const investmentDate = saving.investmentDate || saving.createdAt?.slice(0,10);
    if (!investmentDate) return [];
    const maturity = saving.maturityDate;
    if (!maturity) return [];

    if(saving.savingType === 'SCSS' && saving.interestType === 'Quarterly') {
        const quarters = [
            { month: 0, day: 1 },   // Jan 1
            { month: 3, day: 1 },   // Apr 1
            { month: 6, day: 1 },   // Jul 1
            { month: 9, day: 1 }    // Oct 1
        ];
        let events = [];
        let cur = new Date(investmentDate);
        let mat = new Date(maturity);
        function nextQuarterStart(d) {
            for (const q of quarters) {
                let qDate = new Date(Date.UTC(d.getUTCFullYear(), q.month, q.day));
                if (qDate > d) return qDate;
            }
            return new Date(Date.UTC(d.getUTCFullYear()+1, 0, 1));
        }
        let first = true;
        while (cur < mat) {
            let end = nextQuarterStart(cur);
            if (end > mat) end = mat;
            let interest = Number(saving.interest) || 0;
            let qInterest;
            if (first) {
                let quarterly = interest / 4;
                let monthly = quarterly / 3;
                let investDay = cur.getUTCDate();
                let investMonth = cur.getUTCMonth();
                let investYear = cur.getUTCFullYear();
                let lastDay = new Date(Date.UTC(investYear, investMonth+1, 0)).getUTCDate();
                let daysHeld = lastDay - investDay + 1;
                let dayInterest = monthly / lastDay;
                qInterest = Math.round(dayInterest * daysHeld);
                first = false;
            } else {
                qInterest = Math.round(interest/4);
            }
            events.push({
                date: end.toISOString().slice(0,10),
                amount: qInterest,
                savingId: saving.id,
                savingType: saving.savingType,
            });
            cur = end;
        }
        return events;
    }
    // Default (annual interest, old products, etc)
    const events = [];
    let yearIndex = 1;
    while (true) {
        const anniversary = addYears(investmentDate, yearIndex);
        if (new Date(anniversary) > new Date(maturity)) break;
        events.push({
            date: anniversary,
            amount: yearlySimpleInterest(saving.amount, saving.interest),
            savingId: saving.id,
            savingType: saving.savingType,
        });
        yearIndex += 1;
        if (yearIndex > 100) break; // guard
    }
    return events;
}

function generateAllInterestEvents(savings) {
    const all = [];
    savings.forEach((s) => {
        all.push(...generateInterestEventsForSaving(s));
    });
    return all.sort((a, b) => new Date(a.date) - new Date(b.date));
}

function groupEventsByFy(events) {
    const map = new Map();
    for (const ev of events) {
        const { label } = getFyBoundsForDate(ev.date);
        const arr = map.get(label) || [];
        arr.push(ev);
        map.set(label, arr);
    }
    return map;
}

function listFyLabelsForEvents(events) {
    return Array.from(groupEventsByFy(events).keys()).sort((a,b) => fyStartYear(a) - fyStartYear(b));
}

function fyStartYear(label) {
    // "FY 2024-25" -> 2024
    const m = /FY\s+(\d{4})-/.exec(label);
    return m ? Number(m[1]) : 0;
}

global.InterestFY = {
    addYears,
    toISODate,
    getFyBoundsForDate,
    formatFyLabel,
    getCurrentFyLabel,
    yearlySimpleInterest,
    generateInterestEventsForSaving,
    generateAllInterestEvents,
    groupEventsByFy,
    listFyLabelsForEvents,
};
})(window);


