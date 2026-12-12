import { describe, expect, it } from 'vitest';
import { financialPeriodRows, monthlyFinancialTotals, reconcileFinancialActivity, sumFinancialActivity } from './financialActivity';

describe('confirmed financial activity', () => {
    it('reconciles December amounts across collection aliases, transfer and schedule status, and transaction mirrors', () => {
        const incomes = reconcileFinancialActivity('income', [
            { id: 'i1', income_amount: '20,000', income_date: '12/12/2026', source: 'Salary', frequency: 'monthly' },
            { id: 'i2', income_amount: '600', income_date: '2026-12-30', source: 'Expected payout', status: 'scheduled' },
            { id: 'i3', income_amount: '250', income_date: '2025-12-11', source: 'Last year' },
        ], [
            { id: 'mirror', type: 'income', title: 'Salary', transaction_date: '2026-12-12', amount: '20000' },
            { id: 'one-time', transaction_type: 'income', title: '[Add] Refund', amount: '1500', date: '2026-12-19' },
            { id: 'one-time', transaction_type: 'income', title: '[Add] Refund', amount: '1500', date: '2026-12-19' },
            { id: 'wrong-type', type: 'expense', amount: 50, date: '2026-12-19' },
        ]);
        const expenses = reconcileFinancialActivity('expense', [
            { id: 'e1', transaction_id: 'tx1', expense_amount: '13,577', expenseDate: '2026-12-31T23:59:00-05:00' },
            { id: 'e2', expense_amount: 123, expense_date: '2027-01-01' },
            { id: 'e3', expense_amount: 900, expense_date: '2026-12-23', category: 'Internal Transfer' },
        ], [{ id: 'tx1', type: 'Expense', amount: 500, date: '2026-12-31' }]);
        expect(monthlyFinancialTotals(incomes, expenses, new Date(2026, 11, 11))).toEqual({
            income: 21500, expense: 13577, savings: 7923,
        });
        expect(monthlyFinancialTotals(incomes, expenses, new Date(2027, 0, 11))).toEqual({
            income: 0, expense: 123, savings: -123,
        });
        expect(financialPeriodRows(incomes, '2025')).toHaveLength(1);
    });

    it('counts separate accounts, prefers linked entries after edits and drops orphaned mirrors after deletes', () => {
        const transaction = { id: 3, type: 'income', income_id: 4, amount: 12, date: '2026-12-01' };
        expect(sumFinancialActivity(reconcileFinancialActivity('income', [{ id: 4, amount: 20 }], [transaction]))).toBe(20);
        expect(sumFinancialActivity(reconcileFinancialActivity('income', [], [transaction]))).toBe(0);
        expect(sumFinancialActivity(reconcileFinancialActivity('income', undefined, []))).toBeNull();
        expect(sumFinancialActivity(reconcileFinancialActivity('income', [{ amount: 'NaN' }], []))).toBeNull();
        const original = { title: 'Gift', amount: 10, date: '2026-12-01', account_id: 1 };
        expect(sumFinancialActivity(reconcileFinancialActivity('income', [original], [
            { ...original, type: 'income', account_id: 2 },
        ]))).toBe(20);
    });
});
