import { describe, expect, it } from 'vitest';
import { DASHBOARD_WIDGETS } from './widgetsCatalog';
import {
    calcBalanceTrend,
    calcCashFlowTrend,
    calcDailySpendingAllowance,
    calcExpenseCategoryTrend,
    calcExpensesStructure,
    calcFinancialOverview,
    calcLastRecords,
    calcNatureOfSpending,
    calcNoSpendStreak,
    calcSavingsRate,
    calcSpendingCalendar,
    calcUpcomingCommitments,
} from './widgetCalculations';

describe('Dashboard Widgets Catalog & Calculations', () => {
    it('contains exactly the 12 approved widgets and excludes Financial Runway, Safe to Spend & Money Leakage Detector', () => {
        expect(DASHBOARD_WIDGETS).toHaveLength(12);
        const titles = DASHBOARD_WIDGETS.map((w) => w.title);
        expect(titles).not.toContain('Financial Runway');
        expect(titles).not.toContain('Safe to Spend');
        expect(titles).not.toContain('Money Leakage Detector');
    });

    it('computes Financial Overview, Expenses Structure, Cash Flow Trend, and Savings Rate accurately', () => {
        const now = new Date('2026-12-09T12:00:00');
        const accounts = [{ balance: 50000 }, { balance: 25000 }];
        const incomes = [
            { amount: 40000, date: '2026-12-01' },
            { amount: 10000, type: 'transfer', category: 'Transfer', date: '2026-12-02' },
        ];
        const expenses = [
            { amount: 55000, category: 'Rent', date: '2026-12-03' },
            { amount: 5000, category: 'Internal Transfer', date: '2026-12-04' },
        ];

        const overview = calcFinancialOverview({ accounts, incomes, expenses, period: 'month', now });
        expect(overview.availableBalance).toBe(75000);
        expect(overview.totalIncome).toBe(40000);
        expect(overview.totalExpenses).toBe(55000);
        expect(overview.netSavings).toBe(-15000);
        expect(overview.expensePct).toBeCloseTo(137.5);
        expect(overview.savingsPct).toBeCloseTo(-37.5);

        const structure = calcExpensesStructure({ expenses, period: 'month', now });
        expect(structure.totalExpenses).toBe(55000);
        expect(structure.items[0].percentage).toBeCloseTo(100);

        const zeroStructure = calcExpensesStructure({ expenses: [], period: 'month', now });
        expect(zeroStructure.totalExpenses).toBe(0);
        expect(zeroStructure.items).toEqual([]);

        const cashFlow = calcCashFlowTrend({ incomes, expenses, interval: 'monthly' });
        expect(cashFlow).toHaveLength(1);
        expect(cashFlow[0].netCashFlow).toBe(-15000);

        const savings = calcSavingsRate({ incomes, expenses, period: 'month', now });
        expect(savings.netSavings).toBe(-15000);
        expect(savings.savingsRate).toBeCloseTo(-37.5);

        const zeroIncomeSavings = calcSavingsRate({ incomes: [], expenses, period: 'month', now });
        expect(zeroIncomeSavings.savingsRate).toBeNull();
    });

    it('computes Balance Trend, Expense Category Trend, Nature of Spending, and Last Records', () => {
        const now = new Date('2026-12-09T12:00:00');
        const accounts = [{ balance: 60000 }];
        const incomes = [{ id: 1, source: 'Salary', amount: 50000, date: '2026-12-01' }];
        const expenses = [{ id: 2, title: 'Groceries', category: 'Food', amount: 10000, date: '2026-12-05' }];

        const trend = calcBalanceTrend({ accounts, incomes, expenses, period: '30d', now });
        expect(trend.hasHistory).toBe(true);
        expect(trend.currentBalance).toBe(60000);
        expect(trend.previousBalance).toBe(20000);
        expect(trend.percentageChange).toBeCloseTo(200);

        const noHist = calcBalanceTrend({ accounts, incomes: [], expenses: [], period: '30d', now });
        expect(noHist.hasHistory).toBe(false);
        expect(noHist.percentageChange).toBeNull();

        const catTrend = calcExpenseCategoryTrend({ expenses, period: 'all', now });
        expect(catTrend.categories).toEqual(['Food']);
        expect(catTrend.series[0].total).toBe(10000);

        const nature = calcNatureOfSpending({ expenses, natureMap: { '2': 'Must' }, period: 'month', now });
        expect(nature.totals.Must).toBe(10000);
        expect(nature.totals.Unclassified).toBe(0);

        const last = calcLastRecords({ incomes, expenses, limit: 5 });
        expect(last[0].type).toBe('expense');
        expect(last[1].type).toBe('income');
    });

    it('computes Daily Spending Allowance, Financial Runway, No-Spend Streak, Commitments, and Calendar', () => {
        const now = new Date('2026-12-09T12:00:00'); // 31 days in Dec -> 23 remaining days incl. today
        const allowance = calcDailySpendingAllowance({
            expenses: [{ amount: 15000, date: '2026-12-02' }],
            globalBudget: 38000,
            now,
        });
        expect(allowance.hasBudget).toBe(true);
        expect(allowance.remainingDays).toBe(23);
        expect(allowance.remainingBudget).toBe(23000);
        expect(allowance.dailyAllowance).toBeCloseTo(1000);

        const exceeded = calcDailySpendingAllowance({
            expenses: [{ amount: 45000, date: '2026-12-02' }],
            globalBudget: 38000,
            now,
        });
        expect(exceeded.dailyAllowance).toBe(0);
        expect(exceeded.exceededAmount).toBe(7000);

        const streak = calcNoSpendStreak({
            expenses: [
                { amount: 500, date: '2026-12-05' },
                { amount: 200, date: '2026-12-20' }, // future date must be ignored
            ],
            now,
        });
        expect(streak.currentStreak).toBe(4); // Dec 6, 7, 8, 9

        const commitments = calcUpcomingCommitments({
            plannedPayments: [
                { title: 'Internet', due_date: '2026-12-12', amount: 1000, status: 'upcoming' },
                { title: 'Overdue Rent', due_date: '2026-12-01', amount: 15000, status: 'upcoming' },
                { title: 'Paid Bill', due_date: '2026-12-12', amount: 500, status: 'paid' },
            ],
            renewals: [{ name: 'Internet', expiry_date: '2026-12-12', amount: 1000, status: 'active' }],
            daysFilter: 7,
            now,
        });
        expect(commitments.items).toHaveLength(2); // deduplicated & paid excluded, overdue included
        expect(commitments.items[0].isOverdue).toBe(true);
        expect(commitments.totalUpcoming).toBe(16000);

        const cal = calcSpendingCalendar({
            expenses: [{ title: 'Coffee', amount: 300, date: '2026-12-05' }],
            year: 2026,
            month: 11,
            now,
        });
        expect(cal.totalMonthlySpending).toBe(300);
        expect(cal.highestSpendingDay).toEqual({ date: '2026-12-05', total: 300 });
        expect(cal.noSpendDays).toBe(4); // Dec 6, 7, 8, 9 (Dec 1-4 are before earliest record, Dec 10-31 are future)
    });
});

it('uses API spending nature before widget mappings and counts each expense ID once', () => {
    const result = calcNatureOfSpending({
        expenses: [
            { id: 1, amount: '100', nature_of_spending: ' need ' },
            { expense_id: '1', amount: 100, nature_of_spending: 'Must' },
            { id: 2, amount: 60, nature_of_spending: 'unknown' },
            { id: 3, amount: 20, nature_of_spending: 'Unclassified' },
            { id: 4, amount: '-10', spending_nature: 'Want' },
            { amount: 15, title: 'Unidentified purchase', date: '2026-12-01' },
            { amount: 15, title: 'Unidentified purchase', date: '2026-12-01' },
            { id: 5, amount: 990, category: 'Internal Transfer' },
        ],
        natureMap: { 1: 'Must', 2: 'Must', 3: 'Want' },
        period: 'all',
    });
    expect(result.items).toHaveLength(6);
    expect(result.items[0]).toMatchObject({ nature: 'Need', editable: false });
    expect(result.items[1]).toMatchObject({ nature: 'Must', editable: true });
    expect(result.totals).toEqual({ Must: 60, Need: 100, Want: -10, Unclassified: 50 });
    expect(result.grandTotal).toBe(200);
    expect(result.percentages).toEqual({ Must: 30, Need: 50, Want: -5, Unclassified: 25 });
    expect(calcNatureOfSpending({ expenses: [] }).percentages).toEqual({ Must: 0, Need: 0, Want: 0, Unclassified: 0 });
});
