import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import Books from './Books';

const {
    getIncome,
    getExpenses,
    getHomeStats,
    getAccounts,
    getBudgets,
    getSavings,
    getGoals,
    getInvestments,
    getPropertyRecords,
    getDebts,
    getAllTransactions,
    getTaxRecords,
    getTransactions,
    getSplits,
    getPurchaseHistory,
    getPurchases,
    getLoyaltyWallet,
    getMerchants,
    getLoyaltyStats,
    getRenewals,
    getPayments,
} = vi.hoisted(() => ({
    getIncome: vi.fn(),
    getExpenses: vi.fn(),
    getHomeStats: vi.fn(),
    getAccounts: vi.fn(),
    getBudgets: vi.fn(),
    getSavings: vi.fn(),
    getGoals: vi.fn(),
    getInvestments: vi.fn(),
    getPropertyRecords: vi.fn(),
    getDebts: vi.fn(),
    getAllTransactions: vi.fn(),
    getTaxRecords: vi.fn(),
    getTransactions: vi.fn(),
    getSplits: vi.fn(),
    getPurchaseHistory: vi.fn(),
    getPurchases: vi.fn(),
    getLoyaltyWallet: vi.fn(),
    getMerchants: vi.fn(),
    getLoyaltyStats: vi.fn(),
    getRenewals: vi.fn(),
    getPayments: vi.fn(),
}));

vi.mock('../services', () => ({
    incomeService: { getIncome },
    expensesService: { getExpenses },
    homeService: { getHomeStats },
    accountsService: { getAccounts },
    budgetsService: { getBudgets },
    savingsService: { getSavings },
    financePlusService: { getGoals, getPropertyRecords, getTaxRecords },
    investmentsService: { getInvestments },
    debtsService: { getDebts },
    peopleService: { getAllTransactions },
    transactionsService: { getTransactions },
    splitExpenseService: { getSplits },
    customerLoyaltyService: { getPurchaseHistory, getLoyaltyWallet, getMerchants, getLoyaltyStats },
    purchasesService: { getPurchases },
    renewalService: { getRenewals },
    plannedPaymentsService: { getPayments },
}));

vi.mock('../context', () => ({
    useCurrency: () => ({ currency: { symbol: '₹' } }),
    useAuth: () => ({ user: { id: 'u1', email: 'test@cliks.app' } }),
}));

function renderBooks() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <MemoryRouter>
            <QueryClientProvider client={queryClient}>
                <Books />
            </QueryClientProvider>
        </MemoryRouter>,
    );
}

describe('Financial Reports Page (/books/reports)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getIncome.mockResolvedValue([]);
        getExpenses.mockResolvedValue([]);
        getHomeStats.mockResolvedValue({});
        getAccounts.mockResolvedValue([]);
        getBudgets.mockResolvedValue([]);
        getSavings.mockResolvedValue([]);
        getGoals.mockResolvedValue([]);
        getInvestments.mockResolvedValue([]);
        getPropertyRecords.mockResolvedValue([]);
        getDebts.mockResolvedValue([]);
        getAllTransactions.mockResolvedValue([]);
        getTaxRecords.mockResolvedValue([]);
        getTransactions.mockResolvedValue([]);
        getSplits.mockResolvedValue([]);
        getPurchaseHistory.mockResolvedValue([]);
        getPurchases.mockResolvedValue([]);
        getLoyaltyWallet.mockResolvedValue({});
        getMerchants.mockResolvedValue([]);
        getLoyaltyStats.mockResolvedValue({});
        getRenewals.mockResolvedValue([]);
        getPayments.mockResolvedValue([]);
    });

    it('renders Financial Reports heading, 3 summary cards, 8 tabs, and 24 reports', async () => {
        getIncome.mockResolvedValue([{ id: 1, source: 'Salary', amount: 40000, date: '2026-11-01' }]);
        getExpenses.mockResolvedValue([{ id: 2, title: 'Rent', amount: 55000, date: '2026-11-03' }]);

        renderBooks();

        expect(await screen.findByRole('heading', { name: 'Financial Reports' })).toBeInTheDocument();
        expect(screen.getByText('Total Income')).toBeInTheDocument();
        expect(screen.getByText('Total Expenses')).toBeInTheDocument();
        expect(screen.getByText('Net Savings')).toBeInTheDocument();
        await waitFor(() => expect(screen.getByText('Net Savings').nextElementSibling).toHaveTextContent('-₹15,000'));
        expect(screen.getAllByRole('tab')).toHaveLength(8);
        expect(screen.getAllByText('View Report')).toHaveLength(24);
    });

    it('handles failed income/expense API calls by falling back to ₹0 with a separate warning', async () => {
        getIncome.mockRejectedValue(new Error('Network error'));
        getExpenses.mockRejectedValue(new Error('Server unavailable'));

        renderBooks();

        expect(await screen.findByRole('heading', { name: 'Financial Reports' })).toBeInTheDocument();
        expect(await screen.findByText(/Could not refresh financial activity/)).toBeInTheDocument();
        expect(screen.queryByText('Unavailable')).not.toBeInTheDocument();
        expect(screen.queryByText(/Unable to load summary totals/i)).not.toBeInTheDocument();
        expect(screen.getAllByText('₹0').length).toBeGreaterThanOrEqual(3);
        expect(screen.getByText('Reports Engine')).toBeInTheDocument();
    });
    it('includes a saved December income record when the transactions API returns expenses only', async () => {
        getIncome.mockResolvedValue([{ id: 'income-1', income_date: '2026-12-07', income_amount: '20,000', source: 'December salary' }]);
        getExpenses.mockResolvedValue([{ id: 'expense-1', expense_date: '2026-12-07', expense_amount: '13,577', title: 'December rent' }]);
        getTransactions.mockResolvedValue([{ id: 'tx-1', type: 'Expense', date: '2026-12-07', amount: 13577, title: 'December rent' }]);
        getHomeStats.mockResolvedValue({ global_budget: '3000' });
        renderBooks();
        const engine = within((await screen.findByText('Reports Engine')).closest('[data-tour="books-report-ready"]'));
        fireEvent.change(engine.getByLabelText('Report year'), { target: { value: '2026' } });
        fireEvent.change(engine.getByLabelText('Report month'), { target: { value: '12' } });
        expect(await engine.findByText('December salary')).toBeInTheDocument();
        expect(engine.getAllByText('December rent')).toHaveLength(1);
        expect(engine.getByText('Savings Summary').nextElementSibling).toHaveTextContent('₹6,423');
        expect(engine.getByText('Budget Summary').nextElementSibling).toHaveTextContent('₹3,000');
    });

});
