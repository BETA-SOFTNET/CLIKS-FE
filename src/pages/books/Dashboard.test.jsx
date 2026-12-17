import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { goalWalletService, homeService, investmentsService, incomeService, expensesService, peopleService, transactionsService } from '../../services';
import Dashboard from './Dashboard';
import { refreshBookEntryViews } from '../../lib/bookEntry';

vi.mock('../../context', () => ({
    useAuth: () => ({ user: { id: 'shortcut-test' } }),
    useCurrency: () => ({ formatCurrency: value => String(value) }),
    useLanguage: () => ({ t: (_key, fallback) => fallback }),
}));

vi.mock('../../services', () => ({
    homeService: { getBooksDashboardData: vi.fn(async () => ({})) },
    incomeService: { getIncome: vi.fn(async () => []) },
    expensesService: { getExpenses: vi.fn(async () => []) },
    peopleService: { getPeople: vi.fn(async () => []) },
    investmentsService: { getInvestments: vi.fn(async () => []) },
    goalWalletService: { getWallets: vi.fn(async () => []) },
    transactionsService: { getTransactions: vi.fn(async () => []) },
}));

// The browser check exercises the real exit animation. These tests cover selection state.
vi.mock('framer-motion', () => ({
    AnimatePresence: ({ children }) => children,
    motion: { div: ({ initial, animate, exit, transition, ...props }) => <div {...props} /> },
}));

const storageKey = 'cliks_books_shortcuts_shortcut-test';
const legacyKey = 'cliks_books_shortcuts';

function renderDashboard() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const page = render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter><Dashboard /></MemoryRouter>
        </QueryClientProvider>
    );
    return { ...page, queryClient };
}

async function openManager() {
    fireEvent.click(await screen.findByRole('button', { name: 'Manage Shortcuts' }));
    return within(screen.getByRole('dialog', { name: 'Configure Quick Actions' }));
}

function savedButtons() {
    return within(document.querySelector('.dashboard-shortcuts-container'));
}

function toggle(manager, name) {
    fireEvent.click(manager.getByRole('checkbox', { name }));
}

function expectClosed() {
    expect(document.querySelector('.dashboard-configure-modal')).toBeNull();
}

describe('Manage Shortcuts', { timeout: 12000 }, () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
    });

    afterEach(() => vi.restoreAllMocks());

    it('applies an add and a remove only after Save and restores them after reloading', async () => {
        localStorage.setItem(storageKey, JSON.stringify(['income']));
        const write = vi.spyOn(Storage.prototype, 'setItem');
        const page = renderDashboard();
        const manager = await openManager();
        const save = manager.getByRole('button', { name: 'Save Configuration' });
        const initialRequests = homeService.getBooksDashboardData.mock.calls.length;
        expect(save).toBeDisabled();
        toggle(manager, 'Planner');
        toggle(manager, 'Income');
        expect(savedButtons().getByRole('button', { name: 'Income' })).toBeInTheDocument();
        expect(savedButtons().queryByRole('button', { name: 'Planner' })).not.toBeInTheDocument();
        expect(write).not.toHaveBeenCalled();
        expect(homeService.getBooksDashboardData).toHaveBeenCalledTimes(initialRequests);

        expect(save).toBeEnabled();
        fireEvent.click(save);
        expectClosed();
        expect(write).toHaveBeenCalledExactlyOnceWith(storageKey, '["planner"]');
        expect(savedButtons().getByRole('button', { name: 'Planner' })).toBeInTheDocument();
        expect(savedButtons().queryByRole('button', { name: 'Income' })).not.toBeInTheDocument();

        page.unmount();
        renderDashboard();
        const reopened = await openManager();
        expect(reopened.getByRole('checkbox', { name: 'Planner' })).toBeChecked();
        expect(reopened.getByRole('checkbox', { name: 'Income' })).not.toBeChecked();
        expect(reopened.getByRole('button', { name: 'Save Configuration' })).toBeDisabled();
        expect(write).toHaveBeenCalledTimes(1);
    });

    it.each(['Cancel', 'Close modal', 'backdrop', 'Escape'])('discards edits on %s', async (dismissal) => {
        localStorage.setItem(legacyKey, JSON.stringify(['accounts', 'income']));
        const write = vi.spyOn(Storage.prototype, 'setItem');
        renderDashboard();
        const manager = await openManager();
        toggle(manager, 'Income');
        toggle(manager, 'Income');
        expect(manager.getByRole('button', { name: 'Save Configuration' })).toBeDisabled();
        toggle(manager, 'Accounts');
        toggle(manager, 'Planner');

        const dialog = screen.getByRole('dialog');
        if (dismissal === 'backdrop') fireEvent.click(dialog.parentElement);
        else if (dismissal === 'Escape') fireEvent.keyDown(dialog, { key: 'Escape' });
        else fireEvent.click(manager.getByRole('button', { name: dismissal }));
        expectClosed();

        const reopened = await openManager();
        expect(reopened.getByRole('checkbox', { name: 'Accounts' })).toBeChecked();
        expect(reopened.getByRole('checkbox', { name: 'Planner' })).not.toBeChecked();
        expect(reopened.getByRole('button', { name: 'Save Configuration' })).toBeDisabled();
        expect(write).not.toHaveBeenCalled();
    });

    it('persists an intentionally empty selection and ignores unsaved changes on reload', async () => {
        localStorage.setItem(storageKey, JSON.stringify(['income']));
        const firstPage = renderDashboard();
        toggle(await openManager(), 'Income');
        firstPage.unmount();

        const secondPage = renderDashboard();
        const manager = await openManager();
        expect(manager.getByRole('checkbox', { name: 'Income' })).toBeChecked();
        toggle(manager, 'Income');
        fireEvent.click(manager.getByRole('button', { name: 'Save Configuration' }));
        expectClosed();
        expect(localStorage.getItem(storageKey)).toBe('[]');
        secondPage.unmount();

        renderDashboard();
        expect((await openManager()).queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
    });

    it('offers Loan Map as a configurable Books Dashboard shortcut', async () => {
        renderDashboard();
        const manager = await openManager();

        expect(manager.getByRole('checkbox', { name: 'Loan Map' })).not.toBeChecked();
        toggle(manager, 'Loan Map');
        fireEvent.click(manager.getByRole('button', { name: 'Save Configuration' }));

        expect(savedButtons().getByRole('button', { name: 'Loan Map' })).toBeInTheDocument();
    });
});



const card = name => within(screen.getByText(name).closest('.dashboard-stat-card'));

it('refreshes income and expense totals from the saved record queries after create, edit and delete', async () => {
    homeService.getBooksDashboardData.mockResolvedValue({ income: 0, expenses: 0, people: { total: 0 } });
    incomeService.getIncome.mockResolvedValue([{ income_amount: '500', amount: 0 }]);
    expensesService.getExpenses.mockResolvedValue([{ expense_amount: '120.25' }]);
    investmentsService.getInvestments.mockResolvedValue({ data: { rows: [
        { current_value: '355' }, { status: 'sold', current_value: '100' },
    ] } });
    goalWalletService.getWallets.mockResolvedValue([{ id: 1 }, { id: 2, status: 'claimed' }]);
    peopleService.getPeople.mockResolvedValue({ data: [{ id: 1 }], meta: { summary: { total_contacts: 2 } } });

    const page = renderDashboard();
    await screen.findByText('Total Income');
    fireEvent.click(screen.getByRole('button', { name: 'All Time' }));
    await waitFor(() => {
        expect(card('Total Income').getByText('500')).toBeInTheDocument();
        expect(card('Total Expenses').getByText('120.25')).toBeInTheDocument();
        expect(card('Net Balance').getByText('379.75')).toBeInTheDocument();
        expect(card('Active Investments').getByText('355')).toBeInTheDocument();
        expect(card('Active Segregations').getByText('1 Records')).toBeInTheDocument();
        expect(card('Active People').getByText('2 Contacts')).toBeInTheDocument();
    });
    for (const [action, rows, balance] of [
        ['create', [{ amount: 120.25 }, { amount: 30 }], '349.75'],
        ['update', [{ amount: 120.25 }, { amount: 50 }], '329.75'],
        ['delete', [], '500'],
    ]) {
        expensesService.getExpenses.mockResolvedValue(rows);
        refreshBookEntryViews(page.queryClient, { type: 'expense', action });
        await waitFor(() => expect(card('Net Balance').getByText(balance)).toBeInTheDocument());
    }
    expect(card('Total Expenses').getByText('0')).toBeInTheDocument();

    for (const [action, rows, balance] of [
        ['create', [{ amount: 500 }, { amount: 25 }], '525'],
        ['update', [{ amount: 500 }, { amount: 75 }], '575'],
        ['delete', [], '0'],
    ]) {
        incomeService.getIncome.mockResolvedValue(rows);
        refreshBookEntryViews(page.queryClient, { type: 'income', action });
        await waitFor(() => expect(card('Total Income').getByText(balance)).toBeInTheDocument());
        expect(card('Net Balance').getByText(balance)).toBeInTheDocument();
    }
});

it('distinguishes a failed or incomplete response from a confirmed empty response', async () => {
    homeService.getBooksDashboardData.mockRejectedValue(new Error('Summary unavailable'));
    incomeService.getIncome.mockRejectedValue(new Error('Income unavailable'));
    expensesService.getExpenses.mockResolvedValue([]);
    investmentsService.getInvestments.mockResolvedValue([{ id: 1 }]);
    goalWalletService.getWallets.mockResolvedValue([]);
    peopleService.getPeople.mockRejectedValue(new Error('People unavailable'));
    renderDashboard();

    await screen.findByText('Total Income');
    await waitFor(() => {
        for (const name of ['Total Income', 'Net Balance', 'Active Investments']) {
            expect(card(name).getByRole('heading', { level: 2 })).toHaveTextContent('0');
        }
        expect(card('Active People').getByRole('heading', { level: 2 })).toHaveTextContent('0 Contacts');
        expect(screen.getByRole('alert')).toHaveTextContent(/Unable to load Income, People data/i);
        expect(screen.queryByText(/^(unavailable|live|loading|last known)$/i)).toBeNull();
        expect(card('Total Expenses').getByText('0')).toBeInTheDocument();
        expect(card('Active Segregations').getByText('0 Records')).toBeInTheDocument();
    });
});

it('falls back to homeService summary when list queries fail and syncs investments, people, and segregations on invalidation', async () => {
    homeService.getBooksDashboardData.mockResolvedValue({
        income: 1200,
        expenses: 450,
        investments: 800,
        people: 5,
        wallets: { total: 3 },
    });
    incomeService.getIncome.mockRejectedValue(new Error('List unavailable'));
    expensesService.getExpenses.mockRejectedValue(new Error('List unavailable'));
    investmentsService.getInvestments.mockRejectedValue(new Error('List unavailable'));
    goalWalletService.getWallets.mockRejectedValue(new Error('List unavailable'));
    peopleService.getPeople.mockRejectedValue(new Error('List unavailable'));

    const page = renderDashboard();
    await screen.findByText('Total Income');
    fireEvent.click(screen.getByRole('button', { name: 'All Time' }));
    await waitFor(() => {
        expect(card('Total Income').getByText('1200')).toBeInTheDocument();
        expect(card('Total Expenses').getByText('450')).toBeInTheDocument();
        expect(card('Net Balance').getByText('750')).toBeInTheDocument();
        expect(card('Active Investments').getByText('800')).toBeInTheDocument();
        expect(card('Active People').getByText('5 Contacts')).toBeInTheDocument();
        expect(card('Active Segregations').getByText('3 Records')).toBeInTheDocument();
    });

    investmentsService.getInvestments.mockResolvedValue({ data: { rows: [{ current_value: 950 }] } });
    goalWalletService.getWallets.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    peopleService.getPeople.mockResolvedValue({ data: [{ id: 1 }, { id: 2 }, { id: 3 }], meta: { summary: { total_contacts: 6 } } });

    await page.queryClient.invalidateQueries({ queryKey: ['investments'] });
    await page.queryClient.invalidateQueries({ queryKey: ['purpose-wallets'] });
    await page.queryClient.invalidateQueries({ queryKey: ['people-list'] });

    await waitFor(() => {
        expect(card('Active Investments').getByText('950')).toBeInTheDocument();
        expect(card('Active Segregations').getByText('2 Records')).toBeInTheDocument();
        expect(card('Active People').getByText('6 Contacts')).toBeInTheDocument();
    });
});

it('reflects income and expense totals from transactions when /income or /expenses are empty', async () => {
    incomeService.getIncome.mockResolvedValue([]);
    expensesService.getExpenses.mockResolvedValue([]);
    transactionsService.getTransactions.mockResolvedValue([
        { id: 't1', type: 'Income', amount: 6000 },
        { id: 't2', type: 'Expense', amount: 5000 },
    ]);

    renderDashboard();
    await screen.findByText('Total Income');
    fireEvent.click(screen.getByRole('button', { name: 'All Time' }));
    await waitFor(() => {
        expect(card('Total Income').getByText('6000')).toBeInTheDocument();
        expect(card('Total Expenses').getByText('5000')).toBeInTheDocument();
        expect(card('Net Balance').getByText('1000')).toBeInTheDocument();
    });
});

it('removes the search bar and filters income/expenses across Today, This Month, dynamic FY, All Time, and Calendar without filtering non-transaction counts', async () => {
    const now = new Date();
    const year = now.getFullYear();
    const startYear = now.getMonth() >= 3 ? year : year - 1;
    const expectedFyLabel = `FY ${startYear}-${String(startYear + 1).slice(-2)}`;
    const pad = n => String(n).padStart(2, '0');
    const todayDate = `${year}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const otherDayInMonth = `${year}-${pad(now.getMonth() + 1)}-${now.getDate() === 1 ? '02' : '01'}`;
    const fyOtherMonth = now.getMonth() === 3 ? `${startYear}-05-10` : `${startYear}-04-10`;
    const priorYearDate = `${startYear - 1}-02-15`;

    incomeService.getIncome.mockResolvedValue([
        { id: 'i1', amount: 100, date: todayDate },
        { id: 'i2', amount: 200, date: otherDayInMonth },
        { id: 'i3', amount: 400, date: fyOtherMonth },
        { id: 'i4', amount: 800, date: priorYearDate },
    ]);
    expensesService.getExpenses.mockResolvedValue([
        { id: 'e1', amount: 25, date: todayDate },
        { id: 'e2', amount: 50, date: otherDayInMonth },
        { id: 'e3', amount: 100, date: fyOtherMonth },
        { id: 'e4', amount: 200, date: priorYearDate },
    ]);
    transactionsService.getTransactions.mockResolvedValue([]);
    investmentsService.getInvestments.mockResolvedValue([{ current_value: 999 }]);
    goalWalletService.getWallets.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    peopleService.getPeople.mockResolvedValue({ data: [], meta: { summary: { total_contacts: 4 } } });

    renderDashboard();
    await screen.findByText('Total Income');

    expect(screen.queryByPlaceholderText('Find modules, assets...')).toBeNull();
    expect(screen.getByRole('button', { name: expectedFyLabel })).toHaveAttribute('aria-pressed', 'true');

    // Default: Current Financial Year (i1 + i2 + i3 = 700, e1 + e2 + e3 = 175)
    await waitFor(() => {
        expect(card('Total Income').getByText('700')).toBeInTheDocument();
        expect(card('Total Expenses').getByText('175')).toBeInTheDocument();
        expect(card('Net Balance').getByText('525')).toBeInTheDocument();
        expect(card('Active Investments').getByText('999')).toBeInTheDocument();
        expect(card('Active People').getByText('4 Contacts')).toBeInTheDocument();
        expect(card('Active Segregations').getByText('2 Records')).toBeInTheDocument();
    });

    // Today
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(card('Total Income').getByText('100')).toBeInTheDocument();
    expect(card('Total Expenses').getByText('25')).toBeInTheDocument();

    // This Month
    fireEvent.click(screen.getByRole('button', { name: 'This Month' }));
    expect(card('Total Income').getByText('300')).toBeInTheDocument();
    expect(card('Total Expenses').getByText('75')).toBeInTheDocument();

    // All Time
    fireEvent.click(screen.getByRole('button', { name: 'All Time' }));
    expect(card('Total Income').getByText('1500')).toBeInTheDocument();
    expect(card('Total Expenses').getByText('375')).toBeInTheDocument();

    // Calendar custom range
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: priorYearDate } });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: priorYearDate } });
    expect(card('Total Income').getByText('800')).toBeInTheDocument();
    expect(card('Total Expenses').getByText('200')).toBeInTheDocument();
    expect(card('Active Investments').getByText('999')).toBeInTheDocument();
    expect(card('Active People').getByText('4 Contacts')).toBeInTheDocument();
    expect(card('Active Segregations').getByText('2 Records')).toBeInTheDocument();
});
