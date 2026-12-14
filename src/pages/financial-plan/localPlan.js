import { calculatePlan, categories } from './planCalculations';

const cents = value => Math.round(Number(value || 0) * 100);
export function today() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function planTotals(draft, history = []) {
    const { category, common } = draft;
    const values = draft[category] || {};
    const base = calculatePlan(category, values);
    if (base.cost == null || Object.keys(base.errors).length) return base;
    let balance = cents(values.savings);
    let paid = cents(values.paid);
    for (const item of history) {
        const amount = cents(item.amount);
        if (item.type === 'savings') balance += amount;
        else {
            paid += amount;
            if (item.fromSavings) balance -= amount;
        }
        if (balance < 0) return { errors: { savings: 'This payment exceeds the available savings.' } };
        if (![balance, paid].every(Number.isSafeInteger)) return { errors: { total: 'Amount too large.' } };
    }
    const result = calculatePlan(category, { ...values, savings: balance / 100, paid: paid / 100 });
    if (!result.cost) return result;
    const status = common?.status === 'Completed' || result.paid >= result.cost ? 'Completed'
        : history.length || result.paid || common?.status === 'In Progress' ? 'In Progress' : 'Upcoming';
    return { ...result, status, available: balance / 100, openingPaid: base.paid,
        funding: (result.cost - result.remaining) / result.cost * 100,
        payment: Math.min(100, result.paid / result.cost * 100) };
}

export function checkedDraft(draft, history) {
    const { category, common } = draft;
    if (!common?.name?.trim()) throw new Error('Enter a plan name.');
    if (!Object.hasOwn(categories, category)) throw new Error('Choose a category.');
    if (category === 'Other' && !draft.Other?.customName?.trim()) throw new Error('Enter a custom planner name.');
    const totals = planTotals(draft, history);
    if (Object.keys(totals.errors).length) throw new Error(Object.values(totals.errors)[0]);
    if (!totals.cost) throw new Error('Enter the required details and a positive planned budget.');
    if (totals.paid > totals.cost) throw new Error('Payments exceed the planned budget.');
    return { category, common: { ...common, name: common.name.trim() }, [category]: draft[category] };
}

export function checkedEntry(entry) {
    const { type, date, amount, notes, fromSavings } = entry;
    if (!['savings', 'payment'].includes(type) || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date > today()) {
        throw new Error('Choose an entry type and a valid date no later than today.');
    }
    if (!/^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(amount) || !Number.isSafeInteger(cents(amount)) || cents(amount) <= 0) {
        throw new Error('Enter a positive amount with up to two decimals.');
    }
    return { type, date, amount: cents(amount) / 100, notes: notes?.trim() || '', fromSavings: type === 'payment' && Boolean(fromSavings) };
}
