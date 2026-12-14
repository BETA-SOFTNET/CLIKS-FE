import { expect, it } from 'vitest';
import { planPayload, planRecord, readPlan, paymentHistory } from './planRecords';
import { categories, suggestTemplate } from './planCalculations';

it('has exactly twenty distinct categories', () => {
    expect(Object.keys(categories)).toHaveLength(20);
});
it.each(Object.entries(categories))('round-trips %s financial inputs, status and notes', (category, config) => {
    const inputs = {
        Education: { tuition: '500', periods: '2', loan: '300', rate: '10', years: '1', scholarship: '100', moratorium: '5' },
        Emergency: { essential: '500', coverage: '2' },
        Retirement: { living: '500', age: '50', retire: '60', life: '80', growth: '5', inflation: '4' },
        Other: { customName: 'New phone', fields: suggestTemplate('phone').fields.map((f,i) => ({ ...f, id: 'custom-' + i })), 'custom-0': '1000' },
    };
    const fields = inputs[category] || { [config.expenses[0]]: '1000' };
    const draft = {
        common: { name: 'Plan', date: '', status: 'In Progress', notes: 'Notes\nwith "quotes"' },
        category, [category]: { ...fields, paid: '20', savings: '50' },
    };
    const payload = planPayload(draft);
    const saved = { id: 1, ...payload, contributions: [{ amount: 10 }], budget_items: [{ actual_spent: 5 }] };
    expect(readPlan(saved)).toEqual(draft);
    const record = planRecord(saved);
    expect(record.metrics).toMatchObject({ totalSaved: 60, actualExpenses: 25, estimatedBudget: payload.estimatedBudget });
    expect(record.notes).toBe(draft.common.notes);
    expect(record.result.breakdown.reduce((a,b) => a+b, 0)).toBeCloseTo(payload.estimatedBudget);
    if (category === 'Education') expect(record.result.remaining).toBe(515);
});

it('keeps plain notes intact, blocks invalid detailed edits and rejects invalid input', () => {
    const legacy = { id: 1, name: 'Vacation', notes: 'My notes', estimated_budget: 400, already_saved: 50 };
    expect(planRecord(legacy)).toMatchObject({ notes: 'My notes', metrics: { fundingRemaining: 350 } });
    expect(planRecord({ ...legacy, notes: 'CLIKS My Plans v1\n{' }).unreadable).toBe(true);
    expect(() => planPayload({ category: 'Wedding', common: { name: 'Test' }, Wedding: { 'Venue Cost': '-50' } })).toThrow();
});

it('allocates payments from savings once and ignores unpaid or already linked schedules', () => {
    const event = {
        id: 1, estimated_budget: 1000, already_saved: 100, contributions: [{ amount: 200 }],
        budget_items: [{ name: 'From savings [2026-02-01] Supplies', actual_spent: 60 }],
    };
    const expenses = [{ id: 8, life_event_id: 1, amount: 100, planned_payment_id: 7 }];
    const payments = [
        { id: 7, life_event_id: 1, status: 'Paid', amount: 100 },
        { id: 9, life_event_id: 1, status: 'Paid', amount: 20 },
        { id: 10, life_event_id: 2, status: 'Paid', amount: 50 },
        { id: 11, life_event_id: 1, status: 'Pending', amount: 200 },
    ];
    expect(paymentHistory(event, expenses, payments)).toHaveLength(2);
    expect(planRecord(event, expenses, payments).metrics).toMatchObject({ totalSaved: 240, actualExpenses: 180, fundingRemaining: 580 });
});
