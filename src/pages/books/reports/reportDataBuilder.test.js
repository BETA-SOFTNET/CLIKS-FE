import { describe, expect, it } from 'vitest';
import { REPORT_CATEGORIES, ALL_REPORTS } from './reportsCatalog';
import { buildReportOutput, computeTopSummary } from './reportDataBuilder';
import { buildReportFilename } from './reportExportUtils';

describe('Financial Reports Catalog & Data Builder', () => {
    it('defines 8 category tabs and 24 reports across 7 categories', () => {
        expect(REPORT_CATEGORIES).toHaveLength(8);
        expect(ALL_REPORTS).toHaveLength(24);
        const categories = new Set(ALL_REPORTS.map((r) => r.category));
        expect(categories.size).toBe(7);
    });

    it('computes Total Income, Total Expenses, and negative Net Savings accurately while excluding transfers', () => {
        const incomes = [
            { amount: '40000', type: 'income', date: '2026-11-01' },
            { amount: 10000, type: 'transfer', category: 'Transfer', date: '2026-11-02' },
        ];
        const expenses = [
            { amount: '55000', type: 'expense', date: '2026-11-05' },
            { amount: 5000, category: 'Internal Transfer', date: '2026-11-06' },
        ];

        const summary = computeTopSummary(incomes, expenses);
        expect(summary.totalIncome).toBe(40000);
        expect(summary.totalExpenses).toBe(55000);
        expect(summary.netSavings).toBe(-15000);
    });

    it('calculates Net Worth numerically without string concatenation', () => {
        const out = buildReportOutput({
            reportId: 'net-worth',
            datasets: {
                accounts: [{ name: 'HDFC', balance: '221000' }, { name: 'Cash', balance: '5000' }],
                investments: [{ current_value: '50000' }],
                properties: [{ security_deposit: '10000' }],
                peopleTransactions: [
                    { type: 'lent', amount: '4000', status: 'open' },
                    { type: 'borrowed', amount: '15000', status: 'open' },
                ],
                debts: [{ amount: '25000', amount_paid: '5000' }],
            },
        });

        const netWorthItem = out.summaryItems.find((s) => s.label === 'Calculated Net Worth');
        // Assets: 221000 + 5000 + 50000 + 10000 + 4000 = 290,000
        // Liabilities: 20,000 + 15,000 = 35,000 -> Net Worth = 255,000
        expect(netWorthItem.value).toBe('₹2,55,000');
    });

    it('builds all 24 reports cleanly and filters by date range', () => {
        const datasets = {
            incomes: [
                { source: 'Salary', category: 'Salary', amount: 100000, date: '2026-11-01' },
                { source: 'Bonus', category: 'Salary', amount: 20000, date: '2026-10-01' },
            ],
            expenses: [{ title: 'Rent', category: 'Housing', amount: 30000, date: '2026-11-03' }],
            accounts: [{ name: 'Bank', type: 'Savings', balance: 50000 }],
            budgets: [{ category: 'Housing', amount: 35000 }],
            savings: [{ current_amount: 20000 }],
            goals: [{ title: 'Emergency Fund', target_amount: 100000, current_amount: 40000 }],
            investments: [{ name: 'Nifty 50', type: 'Mutual Fund', amount_invested: 50000, current_value: 62000 }],
            properties: [],
            debts: [],
            peopleTransactions: [{ person_name: 'Alex', type: 'lent', amount: 5000, status: 'open', date: '2026-11-02' }],
            taxRecords: [{
                tax_year: '2024-25',
                income_tax: 0,
                tds_paid: 5000,
                advance_tax: 0,
                epf: 0,
                esi: 0,
                prof_tax: 0,
                tax_savings: 0,
                notes: JSON.stringify({ version: 1, regime: 'new', gross_income: 100000, self_assessment_tax: 0 }),
            }],
            transactions: [{ title: 'Salary', type: 'Income', category: 'Salary', amount: 100000, date: '2026-11-01' }],
            splits: [{ title: 'Dinner', total_amount: 2000, collected_amount: 1000, date: '2026-11-04' }],
            purchases: [{ merchant_name: 'Store', invoice_number: 'INV-1', total_amount: 1500, date: '2026-11-05' }],
            loyaltyWallet: { total_earned: 150, total_redeemed: 50, points_balance: 100 },
            loyaltyMerchants: [],
            renewals: [{ name: 'Cloud', category: 'Software', expiry_date: '2026-12-20', amount: 1200 }],
            plannedPayments: [{ title: 'Electricity', due_date: '2026-12-15', category: 'Utilities', amount: 2200, status: 'upcoming' }],
        };

        ALL_REPORTS.forEach((rep) => {
            const res = buildReportOutput({ reportId: rep.id, datasets });
            expect(Array.isArray(res.columns)).toBe(true);
            expect(res.columns.length).toBeGreaterThan(0);
            expect(Array.isArray(res.rows)).toBe(true);
        });

        const filteredIncome = buildReportOutput({
            reportId: 'income-statement',
            datasets,
            filters: { fromDate: '2026-11-01', toDate: '2026-11-30' },
        });
        expect(filteredIncome.rows).toHaveLength(1);
        expect(filteredIncome.rows[0].source).toBe('Salary');
    });

    it('generates clean export filenames', () => {
        expect(buildReportFilename('Income Statement', '2026-11-01 to 2026-11-30', 'pdf')).toBe(
            'Income_Statement_2026_11_01_to_2026_11_30.pdf',
        );
    });
});
