import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { localDateKey, getWalletDeadline } from '../lib/walletDeadline';
import Segregation from './Segregation';

vi.mock('../context', () => ({
    useAuth: () => ({ user: { id: 'wallet-test' } }),
    useCurrency: () => ({ currency: { symbol: '₹' }, formatCurrency: String }),
}));

vi.mock('../utils/customConfirm', () => ({ customConfirm: async () => true }));

function renderWallets(initialEntries) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={initialEntries}><Segregation /></MemoryRouter></QueryClientProvider>);
}

const dateOffset = days => {
    const now = new Date();
    now.setDate(now.getDate() + days);
    return localDateKey(now);
};

function mockWalletApi({ keepDate = true } = {}) {
    let wallets = [{ id: 'legacy', name: 'Legacy wallet', target_amount: 300, current_amount: 0 }];
    const fetch = vi.fn(async (_url, { method, body }) => {
        if (method === 'GET') return json({ data: { rows: wallets } });
        const payload = JSON.parse(body);
        if (!keepDate) delete payload.target_date;
        const wallet = { ...payload, id: 'new', current_amount: 0 };
        wallets = [...wallets.filter(row => row.id !== wallet.id), wallet];
        return json({ data: wallet });
    });
    vi.stubGlobal('fetch', fetch);
    return fetch;
}

const json = data => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });

async function openCreate() {
    fireEvent.click(await screen.findByRole('button', { name: 'Setup Purpose Wallet' }));
    fireEvent.change(screen.getByPlaceholderText(/office printer/i), { target: { value: 'Savings plan' } });
    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '500' } });
    return screen.getByLabelText('Target Date (Expiry Date)');
}

afterEach(() => vi.unstubAllGlobals());

it('saves and edits dates through the wallet API and reloads the persisted date', async () => {
    const fetch = mockWalletApi();
    const page = renderWallets();
    const input = await openCreate();
    expect(input).toHaveAttribute('min', localDateKey());
    fireEvent.change(input, { target: { value: dateOffset(-1) } });
    expect(input.validity.rangeUnderflow).toBe(true);
    fireEvent.submit(input.form);
    expect(fetch.mock.calls.some(([, options]) => options.method === 'POST')).toBe(false);

    fireEvent.change(input, { target: { value: dateOffset(2) } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate Isolated Container' }));
    await screen.findByText(/2 days remaining/);
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/goal-wallets$/), expect.objectContaining({
        method: 'POST', body: expect.stringContaining(`"target_date":"${dateOffset(2)}"`),
    }));

    const title = screen.getByRole('heading', { name: 'Savings plan' });
    fireEvent.click(title.parentElement.parentElement.querySelector('[title="More actions"]'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Wallet' }));
    const editDate = screen.getByLabelText('Target Date (Expiry Date)');
    expect(editDate).toHaveValue(dateOffset(2));
    fireEvent.change(editDate, { target: { value: localDateKey() } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await screen.findByText(/Due Today/);
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/goal-wallets\/new$/), expect.objectContaining({
        method: 'PATCH', body: expect.stringContaining(`"target_date":"${localDateKey()}"`),
    }));

    page.unmount();
    renderWallets();
    await screen.findByText(/Due Today/);
    expect(screen.getByRole('heading', { name: 'Legacy wallet' })).toBeInTheDocument();
    expect(screen.getByText('Goal Status')).toBeInTheDocument();
}, 15000);

it('reports an unconfirmed deadline when the server does not persist it', async () => {
    mockWalletApi({ keepDate: false });
    renderWallets();
    const input = await openCreate();
    fireEvent.change(input, { target: { value: dateOffset(1) } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate Isolated Container' }));
    await waitFor(() => expect(screen.getByText(/server did not confirm the target date/)).toBeInTheDocument());
    expect(screen.queryByText(/1 day remaining/)).not.toBeInTheDocument();
}, 10000);

it('counts calendar days and prioritizes Target Met over a passed deadline', () => {
    expect(getWalletDeadline('2026-03-09T00:00:00Z', '2026-03-08', false).label).toBe('1 day remaining');
    expect(getWalletDeadline('2026-03-08', '2026-03-08', false).label).toBe('Due Today');
    expect(getWalletDeadline('2026-03-07', '2026-03-08', false).label).toBe('Overdue');
    expect(getWalletDeadline('2026-03-07', '2026-03-08', true).label).toBe('Target Met');
    expect(getWalletDeadline(null, '2026-03-08', false).date).toBe('');
});

it('opens the existing Add Goal form and reloads funded and deleted wallets from the API', async () => {
    let wallets = [{ id: 'goal', name: 'Travel', target_amount: 500, current_amount: 0 }];
    const fetch = vi.fn(async (url, { method, body }) => {
        if (method === 'GET') return json({ wallets });
        if (method === 'POST' && url.endsWith('/goal/add-money')) {
            const { amount } = JSON.parse(body);
            wallets = wallets.map(wallet => ({ ...wallet, current_amount: wallet.current_amount + amount }));
            return json({ data: wallets[0] });
        }
        if (method === 'DELETE' && url.endsWith('/goal')) {
            wallets = [];
            return json({ success: true });
        }
        throw new Error('Unexpected wallet request');
    });
    vi.stubGlobal('fetch', fetch);
    renderWallets([{ pathname: '/payments/segregation', state: { createGoal: true } }]);
    expect(screen.getByPlaceholderText(/office printer/i)).toBeInTheDocument();
    const createForm = screen.getByPlaceholderText(/office printer/i).form;
    fireEvent.click(within(createForm.parentElement).getAllByRole('button')[0]);

    fireEvent.click(await screen.findByRole('button', { name: 'Add Cash' }));
    fireEvent.change(screen.getByPlaceholderText('100'), { target: { value: '125' } });
    fireEvent.click(screen.getByRole('button', { name: 'Execute Push' }));
    await screen.findByText('Funds allocated successfully!');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/goal\/add-money$/), expect.objectContaining({ method: 'POST', body: '{"amount":125}' }));

    const title = screen.getByRole('heading', { name: 'Travel' });
    fireEvent.click(title.parentElement.parentElement.querySelector('[title="More actions"]'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Travel' })).not.toBeInTheDocument());
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/goal$/), expect.objectContaining({ method: 'DELETE' }));
});
