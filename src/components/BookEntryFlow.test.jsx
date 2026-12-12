import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar';
import Income from '../pages/Income';
import Expenses from '../pages/Expenses';
import { findMatchingBookRecord, openBookEntry } from '../lib/bookEntry';
import { incomeService, expensesService, transactionsService, paymentService } from '../services';

const authState = {
    user: { id: 'user-1', name: 'Test User' },
    activeModule: 'books',
    setActiveModule: vi.fn(),
};

vi.mock('../context', () => ({
    useAuth: () => authState,
    useCurrency: () => ({
        currency: { code: 'INR', symbol: '₹' },
        formatCurrency: (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`,
    }),
}));

vi.mock('../services', () => ({
    incomeService: {
        getIncome: vi.fn(),
        createIncome: vi.fn(),
        updateIncome: vi.fn(),
        deleteIncome: vi.fn(),
    },
    expensesService: {
        getExpenses: vi.fn(),
        createExpense: vi.fn(),
        updateExpense: vi.fn(),
        deleteExpense: vi.fn(),
    },
    transactionsService: {
        getTransactions: vi.fn(),
        createTransaction: vi.fn(),
        updateTransaction: vi.fn(),
        deleteTransaction: vi.fn(),
    },
    paymentService: {
        receivePayment: vi.fn(),
        paySupplier: vi.fn(),
    },
}));

function renderWithProviders(ui) {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return {
        queryClient,
        ...render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/books/dashboard']}>
                    {ui}
                </MemoryRouter>
            </QueryClientProvider>
        ),
    };
}

describe('Add Income and Add Expense synchronization', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        window.confirm = vi.fn(() => true);
        window.alert = vi.fn();
        transactionsService.getTransactions.mockResolvedValue([]);
    });

    it('creates an expense and matching transaction without calling paymentService.paySupplier', async () => {
        expensesService.createExpense.mockImplementation(async payload => {
            expensesService.getExpenses.mockResolvedValue([{ id: 'exp-1', ...payload }]);
            return { id: 'exp-1' };
        });
        transactionsService.createTransaction.mockResolvedValue({ id: 'tx-1' });
        const eventSpy = vi.fn();
        window.addEventListener('transaction-added', eventSpy);

        renderWithProviders(<Sidebar />);
        fireEvent.click(screen.getByRole('button', { name: /add expense/i }));

        fireEvent.change(screen.getByPlaceholderText(/office rent/i), { target: { value: 'Cloud Hosting' } });
        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '2500' } });
        fireEvent.change(screen.getByDisplayValue(/\d{4}-\d{2}-\d{2}/), { target: { value: '2026-11-30' } });

        const selects = screen.getAllByRole('combobox');
        fireEvent.change(selects[0], { target: { value: 'Utilities & Bills' } });
        fireEvent.change(selects[1], { target: { value: 'Credit Card' } });
        fireEvent.change(screen.getByPlaceholderText(/transaction id, receipt/i), { target: { value: 'INV-901' } });

        fireEvent.click(screen.getByRole('button', { name: /save expense entry/i }));

        await waitFor(() => {
            expect(eventSpy).toHaveBeenCalled();
            expect(expensesService.createExpense).toHaveBeenCalledWith({
                description: 'Cloud Hosting',
                name: 'Cloud Hosting',
                title: 'Cloud Hosting',
                amount: 2500,
                category: 'Utilities & Bills',
                date: '2026-11-30',
                payment_mode: 'Credit Card',
                payment_method: 'Credit Card',
                notes: 'INV-901',
            });
        });

        expect(transactionsService.createTransaction).toHaveBeenCalledWith({
            type: 'Expense',
            title: 'Cloud Hosting',
            category: 'Utilities & Bills',
            amount: 2500,
            date: '2026-11-30',
            notes: 'INV-901',
            payment_mode: 'Credit Card',
            payment_method: 'Credit Card',
        });
        expect(paymentService.paySupplier).not.toHaveBeenCalled();
        expect(paymentService.receivePayment).not.toHaveBeenCalled();
        expect(eventSpy).toHaveBeenCalled();

        window.removeEventListener('transaction-added', eventSpy);
    });

    it('creates income without calling paymentService.receivePayment', async () => {
        incomeService.createIncome.mockImplementation(async payload => {
            incomeService.getIncome.mockResolvedValue([{ id: 'inc-1', ...payload }]);
            return { id: 'inc-1' };
        });
        transactionsService.createTransaction.mockResolvedValue({ id: 'tx-2' });

        renderWithProviders(<Sidebar />);
        fireEvent.click(screen.getByRole('button', { name: /add income/i }));

        fireEvent.change(screen.getByPlaceholderText(/client payment/i), { target: { value: 'Design Retainer' } });
        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '15000' } });
        fireEvent.click(screen.getByRole('button', { name: /save income entry/i }));

        await waitFor(() => {
            expect(transactionsService.createTransaction).toHaveBeenCalledTimes(1);
            expect(incomeService.createIncome).toHaveBeenCalledWith(expect.objectContaining({
                source: 'Design Retainer',
                title: 'Design Retainer',
                name: 'Design Retainer',
                amount: 15000,
                payment_mode: 'UPI',
                payment_method: 'UPI',
            }));
        });
        expect(transactionsService.createTransaction).toHaveBeenCalledWith(expect.objectContaining({
            type: 'Income',
            title: 'Design Retainer',
            amount: 15000,
        }));
        expect(paymentService.receivePayment).not.toHaveBeenCalled();
        expect(paymentService.paySupplier).not.toHaveBeenCalled();
    });

    it('updates both the expense record and matching transaction when editing an entry', async () => {
        expensesService.updateExpense.mockImplementation(async (_id, payload) => {
            expensesService.getExpenses.mockResolvedValue([{ id: 'exp-5', ...payload }]);
            return { id: 'exp-5' };
        });
        transactionsService.getTransactions.mockResolvedValue([
            { id: 'tx-55', type: 'Expense', title: 'Tea & Snacks', amount: 120, date: '2026-11-28' },
        ]);
        transactionsService.updateTransaction.mockResolvedValue({ id: 'tx-55' });

        renderWithProviders(<Sidebar />);
        act(() => {
            openBookEntry('expense', {
                id: 'exp-5',
                description: 'Tea & Snacks',
                amount: 120,
                category: 'Meals & Coffee',
                date: '2026-11-28',
                payment_mode: 'Cash',
            });
        });

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: /edit expense/i })).toBeTruthy();
        });

        fireEvent.change(screen.getByDisplayValue('Tea & Snacks'), { target: { value: 'Team Coffee' } });
        fireEvent.change(screen.getByDisplayValue('120'), { target: { value: '240' } });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => {
            expect(transactionsService.updateTransaction).toHaveBeenCalledTimes(1);
            expect(expensesService.updateExpense).toHaveBeenCalledWith('exp-5', expect.objectContaining({
                description: 'Team Coffee',
                name: 'Team Coffee',
                amount: 240,
                payment_mode: 'Cash',
                payment_method: 'Cash',
            }));
        });

        expect(transactionsService.updateTransaction).toHaveBeenCalledWith('tx-55', expect.objectContaining({
            type: 'Expense',
            title: 'Team Coffee',
            amount: 240,
        }));
        expect(paymentService.paySupplier).not.toHaveBeenCalled();
    });

    it('renders payment_mode fallback in Expenses and deletes matching transaction', async () => {
        expensesService.getExpenses.mockResolvedValue([
            {
                id: 'exp-9',
                description: 'Broadband Bill',
                amount: 999,
                category: 'Utilities & Bills',
                date: '2026-11-25',
                payment_mode: 'Net Banking',
            },
        ]);
        expensesService.deleteExpense.mockResolvedValue({ success: true });
        transactionsService.getTransactions.mockResolvedValue([
            { id: 'tx-9', type: 'Expense', title: 'Broadband Bill', amount: 999, date: '2026-11-25' },
        ]);
        transactionsService.deleteTransaction.mockResolvedValue({ success: true });

        renderWithProviders(<Expenses />);

        await waitFor(() => {
            expect(screen.getByText('Broadband Bill')).toBeTruthy();
        });
        expect(screen.getByText('Net Banking')).toBeTruthy();
        expect(screen.getByText('-₹999')).toBeTruthy();

        fireEvent.click(screen.getByTitle('Delete'));

        await waitFor(() => {
            expect(expensesService.deleteExpense).toHaveBeenCalledWith('exp-9');
            expect(transactionsService.deleteTransaction).toHaveBeenCalledWith('tx-9');
        });
    });

    it('deletes matching transaction when deleting an income record', async () => {
        incomeService.getIncome.mockResolvedValue([
            {
                id: 'inc-7',
                source: 'Advisory Fee',
                amount: 5000,
                category: 'Consulting',
                date: '2026-11-26',
            },
        ]);
        incomeService.deleteIncome.mockResolvedValue({ success: true });
        transactionsService.getTransactions.mockResolvedValue([
            { id: 'tx-7', type: 'Income', title: 'Advisory Fee', amount: 5000, date: '2026-11-26' },
        ]);
        transactionsService.deleteTransaction.mockResolvedValue({ success: true });

        renderWithProviders(<Income />);

        await waitFor(() => {
            expect(screen.getByText('Advisory Fee')).toBeTruthy();
        });
        fireEvent.click(screen.getByTitle('Delete'));

        await waitFor(() => {
            expect(incomeService.deleteIncome).toHaveBeenCalledWith('inc-7');
            expect(transactionsService.deleteTransaction).toHaveBeenCalledWith('tx-7');
        });
    });

    it.each(['income', 'expense'])('renders saved %s fields and updates details, notes and totals through CRUD', async (type) => {
        const isIncome = type === 'income';
        const recordType = isIncome ? 'Income' : 'Expense';
        const Page = isIncome ? Income : Expenses;
        const service = isIncome ? incomeService : expensesService;
        const getRecords = isIncome ? service.getIncome : service.getExpenses;
        const createRecord = isIncome ? service.createIncome : service.createExpense;
        const updateRecord = isIncome ? service.updateIncome : service.updateExpense;
        const deleteRecord = isIncome ? service.deleteIncome : service.deleteExpense;
        const title = isIncome ? 'Consulting retainer' : 'Team lunch';
        let stored;
        let transaction;
        const saveFixture = (payload) => {
            stored = {
                id: 'entry-1',
                [isIncome ? 'sourceName' : 'expenseName']: payload.name,
                [isIncome ? 'incomeAmount' : 'expenseAmount']: String(payload.amount),
                category: { name: payload.category },
                [isIncome ? 'incomeDate' : 'expenseDate']: payload.date,
                paymentMode: payload.payment_mode,
                notes: payload.notes,
            };
            return { data: { id: stored.id } };
        };
        getRecords.mockImplementation(async () => ({
            data: { [isIncome ? 'income' : 'expenses']: { rows: stored ? [stored] : [] } },
        }));
        createRecord.mockImplementation(async payload => saveFixture(payload));
        updateRecord.mockImplementation(async (_id, payload) => saveFixture(payload));
        deleteRecord.mockImplementation(async () => { stored = null; });
        transactionsService.createTransaction.mockImplementation(async payload => {
            transaction = { ...payload, id: 'mirror-1' };
            return { id: transaction.id };
        });
        transactionsService.getTransactions.mockImplementation(async () => transaction ? [transaction] : []);
        transactionsService.updateTransaction.mockImplementation(async (id, payload) => { transaction = { ...payload, id }; });
        transactionsService.deleteTransaction.mockImplementation(async () => { transaction = null; });

        const { queryClient } = renderWithProviders(<><Sidebar /><Page /></>);
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        await screen.findByRole('heading', { name: isIncome ? 'Income' : 'Expenses' });
        fireEvent.click(document.querySelector(isIncome ? '[data-tour=income-record-button]' : '[data-tour=expense-add-button]'));
        const add = within(screen.getByRole('dialog', { name: 'Add ' + recordType }));
        expect(add.getByLabelText('Source Name *')).toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: 'Source Name' })).toBeInTheDocument();
        fireEvent.change(add.getByPlaceholderText(isIncome ? /client payment/i : /office rent/i), { target: { value: title } });
        fireEvent.change(add.getByPlaceholderText('0.00'), { target: { value: '1250.75' } });
        fireEvent.change(screen.getByRole('dialog', { name: 'Add ' + recordType }).querySelector('input[type=date]'), { target: { value: '2026-11-30' } });
        fireEvent.change(add.getAllByRole('combobox')[1], { target: { value: 'Cash' } });
        fireEvent.change(add.getByLabelText(/notes/i), { target: { value: 'Initial reference' } });
        fireEvent.click(add.getByRole('button', { name: new RegExp('save ' + type + ' entry', 'i') }));

        const buttonName = 'View ' + type + ' details for ' + title;
        const viewButton = await screen.findByRole('button', { name: buttonName }, { timeout: 5000 });
        const row = within(viewButton.closest('tr'));
        expect(row.getByText(/1,250\.75/)).toBeInTheDocument();
        expect(row.getByText('Nov 30, 2026')).toBeInTheDocument();
        const total = within(screen.getByText(isIncome ? 'Total Income' : 'Total Spend').parentElement);
        expect(total.getByText(/1,250\.75/)).toBeInTheDocument();
        expect(row.getByText(isIncome ? 'Sales & Revenue' : 'Office Rent')).toBeInTheDocument();
        expect(viewButton.querySelector('svg')).toBeNull();
        expect(row.getByText(isIncome ? 'Sales & Revenue' : 'Office Rent').closest('td').querySelector('svg')).toBeNull();
        const stat = label => within(screen.getByText(label).closest('.expense-stat-card'));
        if (!isIncome) {
            expect(row.getByText('Cash')).toBeInTheDocument();
            expect(stat('Daily Average').getByText(/41\.69/)).toBeInTheDocument();
            expect(stat('Total Transactions').getByText('1')).toBeInTheDocument();
            expect(stat('Total Transactions').getByText('Across 1 categories')).toBeInTheDocument();
        }
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ['books-dashboard-data'] });

        fireEvent.click(viewButton.closest('tr'));
        const details = within(await screen.findByRole('dialog', { name: 'View ' + recordType + ' Details' }));
        expect(details.getByText('Source Name', { selector: 'dt' })).toBeInTheDocument();
        expect(details.getByText(title)).toBeInTheDocument();
        expect(details.getByText('Cash')).toBeInTheDocument();
        expect(details.getByText('Initial reference')).toBeInTheDocument();
        expect(details.getByText(/1,250\.75/)).toBeInTheDocument();
        expect(details.getByText('Nov 30, 2026')).toBeInTheDocument();
        fireEvent.click(details.getByRole('button', { name: 'Edit' }));

        const edit = within(await screen.findByRole('dialog', { name: 'Edit ' + recordType }, { timeout: 3000 }));
        expect(edit.getByLabelText('Source Name *')).toHaveValue(title);
        expect(edit.getByLabelText(/notes/i)).toHaveValue('Initial reference');
        expect(edit.getAllByRole('combobox')[1]).toHaveValue('Cash');
        fireEvent.change(edit.getByLabelText(/notes/i), { target: { value: 'Updated reference' } });
        fireEvent.change(edit.getByPlaceholderText('0.00'), { target: { value: '1500.25' } });
        fireEvent.click(edit.getByRole('button', { name: 'Save Changes' }));
        await waitFor(() => expect(transactionsService.updateTransaction).toHaveBeenCalledTimes(1));
        expect(row.getByText(/1,500.25/)).toBeInTheDocument();
        expect(total.getByText(/1,500\.25/)).toBeInTheDocument();
        if (!isIncome) expect(stat('Daily Average').getByText(/50\.01/)).toBeInTheDocument();
        expect(updateRecord).toHaveBeenCalledWith('entry-1', expect.objectContaining({ amount: 1500.25, notes: 'Updated reference' }));
        expect(transactionsService.updateTransaction).toHaveBeenCalledWith('mirror-1', expect.objectContaining({
            amount: 1500.25,
            notes: 'Updated reference',
            payment_mode: 'Cash',
            payment_method: 'Cash',
        }));
        expect(transactionsService.createTransaction).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: buttonName }));
        const reopened = within(await screen.findByRole('dialog', { name: 'View ' + recordType + ' Details' }));
        expect(reopened.getByText('Updated reference')).toBeInTheDocument();
        fireEvent.click(reopened.getByRole('button', { name: 'Close' }));
        await waitFor(() => expect(screen.queryByRole('dialog', { name: 'View ' + recordType + ' Details' })).not.toBeInTheDocument());
        fireEvent.click(screen.getByTitle('Delete'));
        await screen.findByText('No ' + type + ' records found.');
        if (!isIncome) {
            expect(stat('Total Transactions').getByText('0')).toBeInTheDocument();
            expect(stat('Total Transactions').getByText('Across 0 categories')).toBeInTheDocument();
        }
        expect(deleteRecord).toHaveBeenCalledWith('entry-1');
        expect(transactionsService.deleteTransaction).toHaveBeenCalledWith('mirror-1');
        expect(screen.queryByRole('dialog', { name: 'View ' + recordType + ' Details' })).not.toBeInTheDocument();
    }, 15000);

    it('shows a display-only zero and reports incomplete expense data', async () => {
        expensesService.getExpenses.mockResolvedValue([{ id: 'incomplete', date: '2026-11-30', amount: '' }]);
        renderWithProviders(<Expenses />);
        expect(await screen.findByText(/missing amounts are excluded from totals/i)).toBeInTheDocument();
        const row = screen.getByRole('button', { name: 'View expense details' }).closest('tr');
        expect(row.cells[4]).toHaveTextContent(/^₹0$/);
        expect(row.cells[1]).toHaveTextContent(String.fromCharCode(8212));
        expect(row.cells[3]).toHaveTextContent(String.fromCharCode(8212));
    });

    it.each([
        ['income', Income, incomeService.getIncome, [
            ['Total Income', '₹0'],
            ['Recurring Revenue', '₹0'],
            ['Active Sources', '0'],
        ]],
        ['expense', Expenses, expensesService.getExpenses, [
            ['Total Spend', '₹0'],
            ['Daily Average', '₹0'],
            ['Total Transactions', '0'],
        ]],
    ])('displays zero defaults alongside error notice when %s loading fails', async (type, Page, getRecords, metrics) => {
        getRecords.mockRejectedValue(new Error(`${type} unavailable`));
        renderWithProviders(<Page />);

        expect(await screen.findByRole('alert')).toHaveTextContent(`${type} unavailable`);
        for (const [metric, expected] of metrics) {
            expect(screen.getByText(metric).parentElement).toHaveTextContent(expected);
        }
        expect(screen.getByText(`Unable to load ${type} records.`)).toBeInTheDocument();
    });

    it('renders expense API aliases in the table, totals, details and edit form', async () => {
        expensesService.getExpenses.mockResolvedValue([{
            id: 'expense-api-1',
            subcategory: 'Rent',
            payee_name: 'Rent',
            expense_amount: '18000',
            expense_date: '2026-12-07',
            category_name: 'Office Rent',
            payment_mode: 'UPI',
            notes: 'User-entered reference',
        }]);
        renderWithProviders(<><Sidebar /><Expenses /></>);

        const viewButton = await screen.findByRole('button', { name: 'View expense details for Rent' });
        const row = viewButton.closest('tr');
        expect(row.cells[0]).toHaveTextContent('Rent');
        expect(row.cells[1]).toHaveTextContent('Office Rent');
        expect(row.cells[2]).toHaveTextContent('Dec 7, 2026');
        expect(row.cells[3]).toHaveTextContent('UPI');
        expect(row.cells[4]).toHaveTextContent('-₹18,000');
        expect(within(screen.getByText('Total Spend').parentElement).getByText('₹18,000')).toBeInTheDocument();
        expect(within(screen.getByText('Daily Average').parentElement).getByText('₹600')).toBeInTheDocument();
        expect(within(screen.getByText('Total Transactions').parentElement).getByText('1')).toBeInTheDocument();

        fireEvent.click(viewButton);
        const details = within(await screen.findByRole('dialog', { name: 'View Expense Details' }));
        expect(details.getByText('User-entered reference')).toBeInTheDocument();
        fireEvent.click(details.getByRole('button', { name: 'Edit' }));
        const edit = within(await screen.findByRole('dialog', { name: 'Edit Expense' }));
        expect(edit.getByLabelText('Source Name *')).toHaveValue('Rent');
        expect(edit.getByLabelText(/notes/i)).toHaveValue('User-entered reference');
    });


    it('does not add a transaction mirror when the expense API returns an existing transaction id', async () => {
        expensesService.createExpense.mockImplementation(async payload => {
            expensesService.getExpenses.mockResolvedValue([{ id: 'exp-linked', ...payload }]);
            return { data: { id: 'exp-linked', transaction_id: 'tx-existing' } };
        });
        const { queryClient } = renderWithProviders(<Sidebar />);
        const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        fireEvent.click(screen.getByRole('button', { name: /^add expense$/i }));
        fireEvent.change(screen.getByPlaceholderText(/office rent/i), { target: { value: 'Already linked expense' } });
        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '100' } });
        fireEvent.click(screen.getByRole('button', { name: /save expense entry/i }));
        await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['transactions'] }));
        expect(transactionsService.createTransaction).not.toHaveBeenCalled();
    });

    it('reuses one matching transaction when the expense response has no link id', async () => {
        expensesService.createExpense.mockImplementation(async payload => {
            expensesService.getExpenses.mockResolvedValue([{ id: 'exp-existing', ...payload }]);
            return { id: 'exp-existing' };
        });
        transactionsService.getTransactions.mockResolvedValue([
            { id: 'tx-existing', type: 'Expense', title: 'Rent', amount: 18000, date: '2026-12-07' },
        ]);
        renderWithProviders(<Sidebar />);
        fireEvent.click(screen.getByRole('button', { name: /^add expense$/i }));
        fireEvent.change(screen.getByPlaceholderText(/office rent/i), { target: { value: 'Rent' } });
        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '18000' } });
        fireEvent.change(screen.getByDisplayValue(/\d{4}-\d{2}-\d{2}/), { target: { value: '2026-12-07' } });
        fireEvent.click(screen.getByRole('button', { name: /save expense entry/i }));

        await waitFor(() => expect(expensesService.getExpenses).toHaveBeenCalled());
        expect(transactionsService.createTransaction).not.toHaveBeenCalled();
        expect(window.alert).not.toHaveBeenCalled();
    });

    it('does not mirror an accepted save whose expense details were not persisted', async () => {
        expensesService.createExpense.mockResolvedValue({ data: { expense: { id: 'incomplete-save' } } });
        expensesService.getExpenses.mockResolvedValue([{ id: 'incomplete-save', amount: 0 }]);
        renderWithProviders(<Sidebar />);
        fireEvent.click(screen.getByRole('button', { name: /^add expense$/i }));
        fireEvent.change(screen.getByPlaceholderText(/office rent/i), { target: { value: 'Office supplies' } });
        fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '250' } });
        fireEvent.click(screen.getByRole('button', { name: /save expense entry/i }));

        await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('record list did not confirm')));
        expect(expensesService.createExpense).toHaveBeenCalledTimes(1);
        expect(transactionsService.createTransaction).not.toHaveBeenCalled();
    });

    it('keeps the edit dialog open with an error when the backend does not persist an expense update', async () => {
        expensesService.getExpenses.mockResolvedValue([{
            id: 'exp-stub-1',
            subcategory: 'Tea',
            category_name: 'Food & Beverages',
            expense_amount: 100,
            expense_date: '2026-12-07',
            payment_mode: 'UPI',
            transaction_reference: 'Initial note',
        }]);
        expensesService.updateExpense.mockResolvedValue({ data: { id: 'exp-stub-1', amount: 250 } });

        renderWithProviders(<><Sidebar /><Expenses /></>);
        fireEvent.click(await screen.findByRole('button', { name: 'View expense details for Tea' }));
        fireEvent.click(within(await screen.findByRole('dialog', { name: 'View Expense Details' })).getByRole('button', { name: 'Edit' }));

        const edit = within(await screen.findByRole('dialog', { name: 'Edit Expense' }));
        expect(edit.getByLabelText('Source Name *')).toHaveValue('Tea');
        expect(edit.getByLabelText(/notes/i)).toHaveValue('Initial note');

        fireEvent.change(edit.getByPlaceholderText('0.00'), { target: { value: '250' } });
        fireEvent.click(edit.getByRole('button', { name: 'Save Changes' }));

        await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('record list did not confirm')));
        expect(screen.getByRole('dialog', { name: 'Edit Expense' })).toBeInTheDocument();
        expect(edit.getByRole('alert')).toHaveTextContent(/Fields could not be verified: amount/i);
        expect(transactionsService.updateTransaction).not.toHaveBeenCalled();
    });

    it('renders the Method column on the Income page without the missing details banner', async () => {
        incomeService.getIncome.mockResolvedValue([
            { id: 'inc-1', source: 'Consulting', category: 'Services', date: '2026-12-07', payment_mode: 'UPI', amount: 5000 },
            { id: 'inc-2', source: 'Bonus', category: 'Other', date: '2026-12-08', amount: 1500 },
        ]);
        renderWithProviders(<Income />);

        const headers = await screen.findAllByRole('columnheader');
        expect(headers.map(h => h.textContent)).toEqual(['Source Name', 'Category', 'Date', 'Method', 'Amount', 'Action']);

        const firstRow = (await screen.findByRole('button', { name: 'View income details for Consulting' })).closest('tr');
        expect(firstRow.cells[3]).toHaveTextContent('UPI');

        const secondRow = screen.getByRole('button', { name: 'View income details for Bonus' }).closest('tr');
        expect(secondRow.cells[3]).toHaveTextContent(String.fromCharCode(8212));

        expect(screen.queryByText(/record(s)? (has|have) missing details/i)).not.toBeInTheDocument();
    });

    it('matches a normalized expense on the correct date for the Accounting view', () => {
        const criteria = { type: 'expense', title: 'Lunch', amount: 125, date: '2026-11-29' };
        const first = { expenseId: 1, expenseName: 'Lunch', expenseAmount: '125', expenseDate: '2026-11-30' };
        const match = { expenseId: 2, expenseName: 'Lunch', expenseAmount: '125', expenseDate: '2026-11-29' };
        expect(findMatchingBookRecord([first, match], criteria)?.id).toBe(2);
        expect(() => findMatchingBookRecord([match, { ...match, expenseId: 3 }], criteria)).toThrow(/multiple financial records/i);
    });

});
