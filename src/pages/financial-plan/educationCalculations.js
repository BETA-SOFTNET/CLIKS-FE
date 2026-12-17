// Use cents for allocations so fractional fees cannot create phantom excess.
const moneyFields = ['tuition', 'hostel', 'other', 'scholarship', 'loan', 'paid', 'savings'];
const loanFields = ['rate', 'years', 'moratorium'];

export function calculateEducation(values) {
    return calculateFunding(values);
}

// Without a supplied budget, derive the cost from education fees and duration.
export function calculateFunding(values, budget) {
    const errors = {};
    function read(key, required = false, whole = false) {
        const raw = String(values[key] ?? '').trim();
        if (!raw && !required) return 0;
        const number = Number(raw);
        if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw) || !Number.isFinite(number)) {
            errors[key] = 'Enter a non-negative number.';
        } else if (whole && (!Number.isSafeInteger(number) || (required && !number))) {
            errors[key] = required ? 'Enter a positive whole number.' : 'Enter whole months.';
        } else if (moneyFields.includes(key) && (raw.split('.')[1]?.length > 2 || !Number.isSafeInteger(Math.round(number * 100)))) {
            errors[key] = 'Enter a smaller amount with up to two decimal places.';
        }
        return errors[key] ? 0 : number;
    }

    const amounts = Object.fromEntries(moneyFields.map(key => [key, Math.round(read(key) * 100)]));
    const { tuition, hostel, other, scholarship, loan, paid, savings } = amounts;
    const periods = budget == null ? read('periods', Boolean(tuition || hostel || other || values.periods), true) : 1;
    const cost = budget == null ? (tuition + hostel + other) * periods : Math.round(budget * 100);
    if (![cost, scholarship + loan + paid + savings].every(Number.isSafeInteger)) {
        errors.total = 'Amounts or duration are too large.';
    }

    let estimate;
    if (loan) {
        const rate = read('rate', true) / 1200;
        const months = read('years', true, true) * 12;
        const delay = read('moratorium', false, true);
        if (!loanFields.some(key => errors[key])) {
            const original = loan / 100;
            const deferred = original * rate * delay;
            const capitalize = values.interest === 'capitalize';
            const principal = original + (capitalize ? deferred : 0);
            // Equivalent to the reducing-balance formula, stable near zero.
            const emi = rate ? principal * rate / -Math.expm1(-months * Math.log1p(rate)) : principal / months;
            const interest = rate ? deferred + Math.max(0, emi * months - principal) : 0;
            const repayment = original + interest;
            if (Number.isSafeInteger(months) && Number.isFinite(repayment) && repayment <= Number.MAX_SAFE_INTEGER / 100) {
                estimate = { emi, interest, repayment };
            } else errors.years = 'Check the loan amount, rate and duration.';
        }
    }

    if (Object.keys(errors).some(key => !loanFields.includes(key))) return { errors };
    let remaining = cost;
    const allocated = [scholarship, loan, paid, savings].map(amount => {
        const used = Math.min(amount, remaining);
        remaining -= used;
        return used / 100;
    });
    return {
        errors, estimate,
        cost: cost / 100, scholarship: allocated[0], net: cost / 100 - allocated[0],
        loan: loan / 100, paid: paid / 100, savings: savings / 100,
        remaining: remaining / 100,
        excess: Math.max(0, scholarship + loan + paid + savings - cost) / 100,
        breakdown: [...allocated, remaining / 100],
    };
}
