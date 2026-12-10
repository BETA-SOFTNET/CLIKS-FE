import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeBookEntry } from '../lib/bookEntry';
import { expensesService } from './expensesService';
import { incomeService } from './incomeService';
import { transactionsService } from './transactionsService';
import { homeService } from './homeService';
import { goalWalletService } from './goalWalletService';
import { peopleService } from './peopleService';

const json = data => new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
});

afterEach(() => vi.unstubAllGlobals());

describe('Books HTTP contract fixtures', () => {
    it.each([
        ['income', 'income', incomeService.createIncome, incomeService.getIncome],
        ['expense', 'expenses', expensesService.createExpense, expensesService.getExpenses],
    ])('serializes %s values and reads the persisted list with a new request', async (type, collection, create, list) => {
        const payload = {
            title: 'November entry', description: 'November entry', name: 'November entry',
            category: 'Utilities', amount: 123.45, date: '2026-11-30',
            payment_mode: 'Cash', payment_method: 'Cash', notes: 'Receipt 72',
        };
        const fetch = vi.fn()
            .mockImplementationOnce(async () => json({ data: { [type]: { id: 10 } } }))
            .mockImplementationOnce(async () => json({ data: { [collection]: { rows: [{
                id: 10, [type + '_name']: payload.title, [type + '_amount']: '123.45', amount: 0,
                [type + '_date']: payload.date, category: { name: payload.category },
                paymentMode: payload.payment_mode, notes: payload.notes,
            }] } } }));
        vi.stubGlobal('fetch', fetch);

        expect(normalizeBookEntry(await create(payload), type).id).toBe(10);
        expect(fetch).toHaveBeenNthCalledWith(1, expect.stringMatching(new RegExp('/' + collection + '$')), expect.objectContaining({
            method: 'POST',
        }));
        expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject(payload);
        const [saved] = await list();
        expect(normalizeBookEntry(saved, type)).toMatchObject({
            id: 10, title: payload.title, amount: 123.45, category: 'Utilities',
            date: payload.date, paymentMethod: 'Cash', notes: 'Receipt 72',
        });
        expect(fetch).toHaveBeenNthCalledWith(2, expect.stringMatching(new RegExp('/' + collection + '$')), expect.objectContaining({ method: 'GET' }));
    });

    it('reads nested ledger and wallet lists and flat dashboard summaries', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockImplementationOnce(async () => json({ data: { transactions: { rows: [
                { id: 23, transaction_type: 'expense', expense_amount: '1,250.50', expense_name: 'Hosting', notes: 'Renewal' },
            ] } } }))
            .mockImplementationOnce(async () => json({ data: { wallets: { rows: [{ id: 4 }] } } }))
            .mockImplementationOnce(async () => json({ people: { count: 2 }, expenses: 0 }))
            .mockImplementationOnce(async () => json({ data: { unexpected: true } })));

        expect(await transactionsService.getTransactions()).toMatchObject([
            { id: 23, type: 'Expense', amount: 1250.5, name: 'Hosting', notes: 'Renewal' },
        ]);
        expect(await goalWalletService.getWallets()).toEqual([{ id: 4 }]);
        expect(await homeService.getBooksDashboardData()).toEqual({ people: { count: 2 }, expenses: 0 });
        await expect(transactionsService.getTransactions()).rejects.toThrow('invalid transactions list');
    });

    it('preserves the server contact count when the list is paginated', async () => {
        const data = [{ id: 1 }];
        const meta = { summary: { total_contacts: 24 } };
        vi.stubGlobal('fetch', vi.fn(async () => json({ data: { data }, meta })));
        expect(await peopleService.getPeople()).toEqual({ data, meta });
    });

    it('accepts plural income wrappers and null/empty list envelopes without throwing', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockImplementationOnce(async () => json({ success: true, data: { incomes: [{ id: 1, source: 'Salary', amount: 1000 }] } }))
            .mockImplementationOnce(async () => json({ success: true, data: null })));

        expect(await incomeService.getIncome()).toEqual([{ id: 1, source: 'Salary', amount: 1000 }]);
        expect(await incomeService.getIncome()).toEqual([]);
    });

    it('round-trips an expense response using the fields sent by the expense API adapter', async () => {
        const payload = {
            title: 'Rent',
            name: 'Rent',
            description: 'Rent',
            amount: 18000,
            date: '2026-12-07',
            category: 'Office Rent',
            payment_mode: 'UPI',
            payment_method: 'UPI',
            notes: 'User-entered reference',
        };
        const fetch = vi.fn()
            .mockImplementationOnce(async (_url, options) => {
                const request = JSON.parse(options.body);
                expect(request).toMatchObject({
                    subcategory: 'Rent',
                    payee_name: 'Rent',
                    expense_amount: 18000,
                    expense_date: '2026-12-07',
                    category_name: 'Office Rent',
                    payment_mode: 'UPI',
                    payment_method: 'UPI',
                    notes: 'User-entered reference',
                });
                return json({ data: { id: 'expense-1' } });
            })
            .mockImplementationOnce(async () => json({
                data: {
                    expenses: {
                        rows: [{
                            id: 'expense-1',
                            subcategory: 'Rent',
                            payee_name: 'Rent',
                            expense_amount: '18000',
                            expense_date: '2026-12-07',
                            category_name: 'Office Rent',
                            payment_mode: 'UPI',
                            notes: 'User-entered reference',
                        }],
                    },
                },
            }));
        vi.stubGlobal('fetch', fetch);

        await expensesService.createExpense(payload);
        const [saved] = await expensesService.getExpenses();

        expect(normalizeBookEntry(saved, 'expense')).toMatchObject({
            id: 'expense-1',
            title: 'Rent',
            amount: 18000,
            date: '2026-12-07',
            category: 'Office Rent',
            paymentMethod: 'UPI',
            notes: 'User-entered reference',
        });
    });

    it('does not invent a zero expense amount when a caller omits it', async () => {
        const fetch = vi.fn(async (_url, options) => {
            expect(JSON.parse(options.body)).not.toHaveProperty('expense_amount');
            return json({ id: 'expense-without-amount' });
        });
        vi.stubGlobal('fetch', fetch);

        await expensesService.createExpense({ title: 'Unpriced expense' });

        expect(fetch).toHaveBeenCalledTimes(1);
    });
});
