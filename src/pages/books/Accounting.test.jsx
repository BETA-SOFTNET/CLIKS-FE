import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { getCurrentIndianFinancialYear } from '../../lib/indianTaxCalculator';
import Accounting from './Accounting';
import { normalizeEntryDate } from '../../lib/bookEntry';

const api = vi.hoisted(() => ({
    getWallets: vi.fn(async () => []),
    getHomeStats: vi.fn(async () => ({ netWorth: '-2500' })),
    updateSettings: vi.fn(),
    session: { user: { id: 'finance-test' }, isSwitchingAccount: false },
}));

vi.mock('../../context', () => ({
    useCurrency: () => ({ currency: { symbol: '₹' } }),
    useAuth: () => api.session,
}));

vi.mock('../../services', () => ({
    goalWalletService: { getWallets: api.getWallets },
    homeService: { getHomeStats: api.getHomeStats },
    financePlusService: {
        updateSettings: api.updateSettings,
        getSalaryRecords: async () => [],
        getPropertyRecords: async () => [],
        getPensionRecords: async () => [],
        getNotifications: async () => [],
        getTaxRecords: async () => [{
            tax_year: getCurrentIndianFinancialYear(),
            income_tax: '1000',
            tds_paid: '200',
            advance_tax: '300',
            self_assessment_tax: '100',
        }],
    },
    transactionsService: { getTransactions: async () => [] },
    plannedPaymentsService: { getPayments: async () => [] },
    expensesService: { getExpenses: async () => [] },
    incomeService: { getIncome: async () => [] },
    accountsService: {},
    investmentsService: {},
}));

vi.mock('./components/LoanMap', () => ({ default: () => null }));
vi.mock('./components/FinanceReports', () => ({ default: () => null }));
vi.mock('./components/FinanceAnalytics', () => ({ default: () => null }));

it('displays the server net worth and current-year annual tax with numeric defaults for missing values', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter>
                <Accounting />
            </MemoryRouter>
        </QueryClientProvider>,
    );

    const netWorthValue = screen.getByText('Net Worth').nextElementSibling;
    expect(netWorthValue).toHaveTextContent(/^₹0$/);
    await waitFor(() => expect(netWorthValue).toHaveTextContent('-₹2,500'));
    const taxCard = screen.getByText(/^estimated tax due$/i).parentElement.parentElement;
    await waitFor(() => expect(taxCard).toHaveTextContent('₹400'));
    expect(taxCard).toHaveTextContent('₹600');

    act(() => client.setQueryData(['finance-dashboard-enhanced'], { netWorth: '0' }));
    await waitFor(() => expect(netWorthValue).toHaveTextContent('₹0'));
    act(() => client.setQueryData(['finance-dashboard-enhanced'], { netWorth: 'invalid' }));
    await waitFor(() => expect(netWorthValue).toHaveTextContent(/^₹0$/));
});

it('uses the current-month expense list even when the transaction subtotal is positive', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter><Accounting /></MemoryRouter>
        </QueryClientProvider>,
    );
    await waitFor(() => expect(client.getQueryState(['expenses'])?.status).toBe('success'));
    const date = normalizeEntryDate(new Date());
    act(() => {
        client.setQueryData(['finance-dashboard-enhanced'], { globalBudget: 3000 });
        client.setQueryData(['expenses'], [{ id: 'e1', expense_date: date, expense_amount: '13577', transaction_id: 't1' }]);
        client.setQueryData(['transactions'], [{ id: 't1', type: 'Expense', date, amount: '500' }]);
    });
    expect(await screen.findByText('452.57%')).toBeInTheDocument();
    expect(screen.getByTestId('budget-remaining-display')).toHaveTextContent('-₹10,577.00');
    act(() => {
        client.setQueryData(['expenses'], [{ id: 'e1', expense_date: date, expense_amount: '2500', transaction_id: 't1' }]);
    });
    await waitFor(() => expect(screen.getByTestId('budget-remaining-display')).toHaveTextContent('₹500.00'));
});

it('orders Segregation goals, recalculates after invalidation and account switching, and links to the creation flow', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const late = { id: 'late', name: 'Travel', target_date: '2099-12-12', target_amount: 500, current_amount: 500 };
    const early = { id: 'early', name: 'Home', target_date: '2000-01-01', target_amount: 800, current_amount: 200 };
    const undated = { id: 'undated', name: 'Education', target_amount: 200, current_amount: 50 };
    api.getWallets.mockResolvedValue([late, undated, early]);

    function SegregationDestination() {
        return <p>{useLocation().state?.createGoal ? 'Open wallet creation' : 'Segregation'}</p>;
    }
    const page = () => (
        <QueryClientProvider client={client}>
            <MemoryRouter>
                <Routes>
                    <Route path="/" element={<Accounting />} />
                    <Route path="/payments/segregation" element={<SegregationDestination />} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
    try {
        const view = render(page());
        const metric = label => screen.getByText(label).nextElementSibling;
        await screen.findByRole('heading', { name: 'Travel' });
        const timeline = screen.getByRole('region', { name: 'Goal timeline' });
        expect(screen.getByRole('heading', { name: 'Segregation Goals' })).toBeInTheDocument();
        expect(within(timeline).getAllByRole('heading').map(node => node.textContent)).toEqual(['Home', 'Travel', 'Education']);
        expect(metric('Goals Created')).toHaveTextContent('3');
        expect(metric('Total Goal Value')).toHaveTextContent('₹1,500');
        expect(metric('Total Amount Saved')).toHaveTextContent('₹750');
        expect(metric('Remaining Amount')).toHaveTextContent('₹750');
        expect(metric('Monthly Contribution Required')).toHaveTextContent('₹600');
        expect(metric('Overall Progress (%)')).toHaveTextContent('50%');

        api.getWallets.mockRejectedValueOnce(new Error('Offline'));
        await act(() => client.invalidateQueries({ queryKey: ['purpose-wallets'] }));
        expect(await screen.findByText(/last successful update/)).toBeInTheDocument();
        expect(metric('Total Amount Saved')).toHaveTextContent('₹750');

        api.getWallets.mockResolvedValue([{ ...early, name: 'Home deposit', current_amount: 800 }]);
        await act(() => client.invalidateQueries({ queryKey: ['purpose-wallets'] }));
        await screen.findByText('Create more than 2 goals to see timeline.');
        expect(metric('Goals Created')).toHaveTextContent('1');
        expect(metric('Overall Progress (%)')).toHaveTextContent('100%');

        api.session = { user: api.session.user, isSwitchingAccount: true };
        view.rerender(page());
        expect(screen.getByRole('region', { name: 'Goal timeline' })).toBeInTheDocument();
        expect(screen.getByText(/Loading goals/)).toBeInTheDocument();

        act(() => client.clear());
        api.getWallets.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue([]);
        api.session = { user: { id: 'other-account' }, isSwitchingAccount: false };
        view.rerender(page());
        await screen.findByText(/Zero values are unconfirmed/);
        expect([...view.container.querySelectorAll('.goals-summary dd')].map(node => node.textContent))
            .toEqual(['0', '₹0', '₹0', '₹0', '₹0', '0%']);
        await act(() => client.invalidateQueries({ queryKey: ['purpose-wallets'] }));
        await waitFor(() => expect(screen.queryByText(/Zero values are unconfirmed/)).toBeNull());
        await screen.findByText('Create more than 2 goals to see timeline.');
        expect(screen.getByRole('region', { name: 'Goal timeline' })).toBeInTheDocument();
        expect(metric('Goals Created')).toHaveTextContent('0');
        expect(metric('Overall Progress (%)')).toHaveTextContent('0%');

        api.getWallets.mockRejectedValueOnce(new Error('Wallet API offline'));
        await act(() => client.invalidateQueries({ queryKey: ['purpose-wallets'] }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load financial goals');
        expect(metric('Goals Created')).toHaveTextContent(/^0$/);
        expect(metric('Total Amount Saved')).toHaveTextContent(/^₹0$/);
        expect(metric('Overall Progress (%)')).toHaveTextContent(/^0%$/);

        fireEvent.click(screen.getByRole('link', { name: 'Add Goal' }));
        expect(await screen.findByText('Open wallet creation')).toBeInTheDocument();
    } finally {
        api.session = { user: { id: 'finance-test' }, isSwitchingAccount: false };
        api.getWallets.mockResolvedValue([]);
    }
});

it('displays empty account values, recalculates savings and confirms budget changes through the API', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    api.getHomeStats.mockResolvedValue({});
    api.updateSettings.mockImplementation(async ({ global_budget }) => {
        api.getHomeStats.mockResolvedValue({ globalBudget: global_budget });
        return { success: true };
    });
    try {
        render(<QueryClientProvider client={client}><MemoryRouter><Accounting /></MemoryRouter></QueryClientProvider>);
        const amount = label => screen.getByText(label).nextElementSibling;
        await waitFor(() => expect(amount('Total Income')).toHaveTextContent(/^₹0$/));
        expect(amount('Net Worth')).toHaveTextContent(/^₹0$/);
        expect(screen.getByTestId('budget-amount-display')).toHaveTextContent(/^₹0$/);
        expect(screen.getByTestId('budget-usage-display')).toHaveTextContent(/^0%$/);

        const date = normalizeEntryDate(new Date());
        act(() => {
            client.setQueryData(['income'], [{ id: 'i1', date, amount: '100' }]);
            client.setQueryData(['expenses'], [{ id: 'e1', date, amount: '400' }]);
        });
        await waitFor(() => expect(amount('Monthly Savings')).toHaveTextContent('-₹300'));
        act(() => client.setQueryData(['expenses'], []));
        await waitFor(() => expect(amount('Monthly Savings')).toHaveTextContent('₹100'));

        fireEvent.click(screen.getByTestId('budget-edit-btn'));
        fireEvent.change(screen.getByTestId('budget-input'), { target: { value: '1000' } });
        fireEvent.click(screen.getByTestId('budget-save-btn'));
        await screen.findByText('Monthly budget updated.');
        expect(api.updateSettings).toHaveBeenCalledWith({ global_budget: 1000 });
        expect(screen.getByTestId('budget-amount-display')).toHaveTextContent('₹1,000.00');

        api.getHomeStats.mockRejectedValueOnce(new Error('Accounts API offline'));
        await act(() => client.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }));
        expect(await screen.findByText(/unconfirmed zeros/i)).toBeInTheDocument();
        expect(amount('Net Worth')).toHaveTextContent(/^₹0$/);
        expect(screen.getByTestId('budget-amount-display')).toHaveTextContent('₹1,000.00');
    } finally {
        api.getHomeStats.mockResolvedValue({ netWorth: '-2500' });
    }
});
