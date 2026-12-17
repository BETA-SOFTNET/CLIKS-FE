import { describe, expect, it } from 'vitest';
import {
    calculatePayoffPlan,
    getEmiReminderStatus,
    isLoanCompleted,
    normalizeLoan,
} from './loanMapUtils';

const makeLoan = ({
    id = 'loan-1',
    name = 'Test loan',
    balance = 1200,
    rate = 0,
    emi = 300,
    charges = 0,
} = {}) => ({
    id,
    loan_name: name,
    loan_type: 'Personal Loan',
    original_amount: balance,
    outstanding_principal: balance,
    annual_interest_rate: rate,
    monthly_emi: emi,
    remaining_payable_charges: charges,
});

describe('Loan Map calculations', () => {
    it('projects zero-interest loans without adding interest and clamps month-end dates', () => {
        const plan = calculatePayoffPlan(
            [makeLoan()],
            'snowball',
            0,
            new Date(2026, 0, 31),
        );

        expect(plan.estimatedMonths).toBe(4);
        expect(plan.totalInterest).toBe(0);
        expect(plan.estimatedDebtFreeDate).toBe('2026-05-31');
        expect(plan.schedules['loan-1'][0]).toMatchObject({
            payment: 300,
            principal: 300,
            interest: 0,
            remainingBalance: 900,
        });
    });

    it('uses reducing-balance interest and separates interest from principal', () => {
        const plan = calculatePayoffPlan(
            [makeLoan({ balance: 1000, rate: 12, emi: 100 })],
            'avalanche',
            0,
            new Date(2026, 0, 15),
        );

        expect(plan.schedules['loan-1'][0]).toMatchObject({
            payment: 100,
            principal: 90,
            interest: 10,
            remainingBalance: 910,
        });
        expect(plan.estimatedMonths).toBe(11);
        expect(plan.totalInterest).toBeCloseTo(58.984879, 5);
    });

    it('orders Snowball by smallest balance and Avalanche by highest rate', () => {
        const loans = [
            makeLoan({ id: 'small', name: 'Small balance', balance: 1000, rate: 5, emi: 300 }),
            makeLoan({ id: 'high-rate', name: 'High rate', balance: 1500, rate: 20, emi: 300 }),
        ];

        expect(calculatePayoffPlan(loans, 'snowball').firstLoan.id).toBe('small');
        expect(calculatePayoffPlan(loans, 'avalanche').firstLoan.id).toBe('high-rate');
    });

    it('uses additional budget and reallocated minimums to reduce estimated interest', () => {
        const loan = makeLoan({ balance: 12000, rate: 12, emi: 1200 });
        const baseline = calculatePayoffPlan([loan], 'avalanche', 0);
        const accelerated = calculatePayoffPlan([loan], 'avalanche', 500);

        expect(accelerated.totalInterest).toBeLessThan(baseline.totalInterest);
        expect(accelerated.interestSavings).toBeGreaterThan(0);
        expect(accelerated.estimatedMonths).toBeLessThan(baseline.estimatedMonths);
        expect(accelerated.allocationByLoan['loan-1']).toBe(1700);
    });

    it('marks insufficient EMIs as unprojectable unless an added budget amortizes them', () => {
        const loan = makeLoan({ balance: 1000, rate: 12, emi: 5 });
        const minimumOnly = calculatePayoffPlan([loan], 'snowball', 0);
        const withAdditionalBudget = calculatePayoffPlan([loan], 'snowball', 10);

        expect(minimumOnly.estimatedDebtFreeDate).toBeNull();
        expect(minimumOnly.totalInterest).toBeNull();
        expect(withAdditionalBudget.estimatedDebtFreeDate).not.toBeNull();
    });

    it('returns validation errors for invalid EMIs and repayment budgets', () => {
        const invalidEmi = calculatePayoffPlan([makeLoan({ emi: 0 })]);
        const invalidBudget = calculatePayoffPlan([makeLoan()], 'snowball', -1);

        expect(invalidEmi.errors).toContain('Test loan needs a positive monthly EMI to estimate payoff.');
        expect(invalidBudget.errors).toContain('Additional monthly repayment must be a non-negative amount.');
    });

    it('does not mark a loan completed until its principal and charges are settled', () => {
        expect(isLoanCompleted(makeLoan({ balance: 0, charges: 0 }))).toBe(true);
        expect(isLoanCompleted(makeLoan({ balance: 0, charges: 10 }))).toBe(false);
        expect(isLoanCompleted(normalizeLoan({ outstanding_principal: 0 }))).toBe(false);
    });
});

describe('Loan Map EMI reminder status', () => {
    const today = new Date(2026, 3, 10, 12);

    it.each([
        ['2026-04-10', 'Due Today'],
        ['2026-04-11', 'Upcoming'],
        ['2026-04-09', 'Overdue'],
    ])('labels a due date %s as %s', (dueDate, status) => {
        expect(getEmiReminderStatus({ next_emi_due_date: dueDate }, [], today)).toBe(status);
    });

    it('reports a server-confirmed paid installment without changing scheduled dates', () => {
        expect(getEmiReminderStatus({
            next_emi_due_date: '2026-04-10',
            next_emi_status: 'paid',
        }, [], today)).toBe('Paid');
        expect(getEmiReminderStatus({
            next_emi_due_date: '2026-04-10',
        }, [{
            payment_type: 'regular_emi',
            scheduled_due_date: '2026-04-10',
        }], today)).toBe('Paid');
    });
});
