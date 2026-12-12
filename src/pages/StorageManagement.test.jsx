import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../App';
import { CurrencyProvider } from '../context/CurrencyContext';
import { LanguageProvider } from '../context/LanguageContext';
import { caService } from '../services/caService';
import { splitExpenseService } from '../services/splitExpenseService';
import { storageService } from '../services/storageService';

const { auth } = vi.hoisted(() => ({ auth: {} }));
vi.mock('../context/auth-context', async importOriginal => ({ ...await importOriginal(), useAuth: () => auth }));
vi.mock('./books/Dashboard', () => ({ default: () => <h1>Dashboard background</h1> }));

const bytes = 1024 ** 3;
const response = (data, options = {}) => new Response(JSON.stringify(data), {
    ...options,
    headers: { 'Content-Type': 'application/json' },
});
const usage = ({ id = '1', email = 'first@example.com', used = 1, quota = 5, fileOwner = id } = {}) => ({
    userEmail: email,
    totalCapacityBytes: quota * bytes,
    totalCapacityFormatted: `${quota.toFixed(2)} GB`,
    usedBytes: used * bytes,
    usedFormatted: used ? `${used.toFixed(2)} GB` : '0 KB',
    usedPercent: 99, // Usage must be calculated from the byte counts.
    freeFormatted: `${(quota - used).toFixed(2)} GB`,
    files: used ? [{ id: 7, user_id: fileOwner }] : [],
    moduleBreakdown: [{ module: 'Expenses', bytes: used * bytes, formatted: used ? `${used.toFixed(2)} GB` : '0 KB',
        typicalQuota: '15%', allocatedFormatted: '768 MB', color: '#8B5CF6', badgeBg: '#F5F3FF', files: 'Receipt Scans, Images' }],
});

const ringOffset = card => Number(card.querySelector('circle[stroke-dashoffset]').getAttribute('stroke-dashoffset'));

const setAccount = (id, email) => {
    auth.user = { id, email };
    auth.token = `session-${id}`;
    localStorage.setItem('books_auth_token', auth.token);
};

function renderApp() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const page = () => (
        <QueryClientProvider client={client}>
            <CurrencyProvider><LanguageProvider><App /></LanguageProvider></CurrencyProvider>
        </QueryClientProvider>
    );
    const view = render(page());
    return { update: () => view.rerender(page()), unmount: view.unmount };
}

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.replaceState(null, '', '/books/dashboard');
    Object.assign(auth, { isAuthenticated: true, isLoading: false, isSwitchingAccount: false });
    setAccount('1', 'first@example.com');
});

afterEach(() => vi.unstubAllGlobals());

it('opens the Business breakdown from above the Books subscription and refreshes after upload and delete', async () => {
    let stored = usage();
    const calls = vi.fn(async (url, options) => {
        const endpoint = new URL(url);
        if (!endpoint.pathname.includes('/storage')) return response({ success: true, data: [] });
        expect(options.headers.Authorization).toBe('Bearer session-1');
        expect(endpoint.search).toBe('');
        if (options.method === 'POST') {
            expect(options.body).toBeInstanceOf(FormData);
            expect(options.body.get('file').name).toBe('receipt.pdf');
            expect(options.body.has('userEmail')).toBe(false);
            expect(Object.keys(options.headers).some(key => key.toLowerCase() === 'content-type')).toBe(false);
            stored = usage({ used: 2 });
        }
        if (options.method === 'DELETE') stored = usage({ used: 0 });
        return response({ success: true, data: stored });
    });
    vi.stubGlobal('fetch', calls);
    renderApp();

    const card = await screen.findByRole('link', { name: 'Storage' }, { timeout: 5000 });
    const subscription = screen.getByRole('button', { name: 'Books Subscription' });
    expect(card.nextElementSibling).toContainElement(subscription);
    expect(await within(card).findByText('1.00 GB of 5.00 GB used')).toBeInTheDocument();
    expect(within(card).getByText('20%')).toBeInTheDocument();
    const initialOffset = ringOffset(card);
    expect(initialOffset).toBeCloseTo(2 * Math.PI * 15 * 0.8);
    fireEvent.click(card);
    expect(window.location.pathname).toBe('/books/storage');
    expect(await screen.findByRole('heading', { name: 'Dashboard background' })).toBeInTheDocument();
    const dialog = await screen.findByRole('dialog', { name: 'Storage Allocation & Content' });
    expect(within(dialog).getByRole('columnheader', { name: 'Allocated Quota' })).toBeInTheDocument();
    expect(within(dialog).getByText('1.00 GB (20%)')).toBeInTheDocument();

    await act(() => storageService.uploadFile(new File(['file'], 'receipt.pdf'), 'expenses'));
    expect(await within(dialog).findByText('2.00 GB (40%)')).toBeInTheDocument();
    expect(within(card).getByText('2.00 GB of 5.00 GB used')).toBeInTheDocument();
    expect(within(card).getByText('40%')).toBeInTheDocument();
    const increasedUsageOffset = ringOffset(card);
    expect(increasedUsageOffset).toBeCloseTo(2 * Math.PI * 15 * 0.6);
    expect(increasedUsageOffset).toBeLessThan(initialOffset);

    await act(() => storageService.deleteFile(7));
    expect(await within(dialog).findByText('0 KB (0%)')).toBeInTheDocument();
    expect(within(card).getByText('0%')).toBeInTheDocument();
    expect(within(card).getByText('0 KB of 5.00 GB used')).toBeInTheDocument();
    expect(card).not.toHaveAccessibleDescription(/unverified/i);
    expect(ringOffset(card)).toBeCloseTo(2 * Math.PI * 15);
    expect(ringOffset(card)).toBeGreaterThan(increasedUsageOffset);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close Breakdown' }));
    await waitFor(() => expect(window.location.pathname).toBe('/books/dashboard'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Storage Allocation & Content' })).not.toBeInTheDocument());
});

it('refreshes usage after Individual attachment uploads and document add/delete operations', async () => {
    let stored = usage();
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
        const endpoint = new URL(url);
        if (endpoint.pathname.endsWith('/storage')) return response({ success: true, data: stored });
        if (endpoint.pathname.endsWith('/split-expenses/upload')) stored = usage({ used: 2 });
        if (endpoint.pathname.endsWith('/ca/documents/files') && options.method === 'POST') stored = usage({ used: 3 });
        if (endpoint.pathname.includes('/ca/documents/files/') && options.method === 'DELETE') stored = usage({ used: 1 });
        return response({ success: true, data: { ok: true } });
    }));
    renderApp();

    const card = await screen.findByRole('link', { name: 'Storage' });
    expect(await within(card).findByText('1.00 GB of 5.00 GB used')).toBeInTheDocument();

    await act(() => splitExpenseService.uploadAttachment(new File(['file'], 'attachment.pdf')));
    expect(await within(card).findByText('2.00 GB of 5.00 GB used')).toBeInTheDocument();

    await act(() => caService.addFile({ name: 'supporting-document.pdf' }));
    expect(await within(card).findByText('3.00 GB of 5.00 GB used')).toBeInTheDocument();

    await act(() => caService.deleteFile(7));
    expect(await within(card).findByText('1.00 GB of 5.00 GB used')).toBeInTheDocument();
});

it('reloads the requested account, hides old usage when switching, and displays the quota returned by the server', async () => {
    window.history.replaceState(null, '', '/books/storage');
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
        if (!new URL(url).pathname.endsWith('/storage')) return response({ success: true, data: [] });
        if (options.headers.Authorization === 'Bearer session-1') return response({ data: usage({ quota: 1 }) });
        return response({ data: usage({ email: 'second@example.com', id: '2', used: 3 }) });
    }));
    const page = renderApp();
    const dialog = await screen.findByRole('dialog', { name: 'Storage Allocation & Content' });
    expect(await within(dialog).findByText('1.00 GB (100%)')).toBeInTheDocument();
    expect(within(dialog).getByText('Total Capacity').nextElementSibling).toHaveTextContent('1.00 GB');
    expect(within(dialog).queryByText(/5.00 GB/)).not.toBeInTheDocument();

    auth.isSwitchingAccount = true;
    page.update();
    expect(within(dialog).queryByText('1.00 GB (100%)')).not.toBeInTheDocument();
    setAccount('2', 'second@example.com');
    auth.isSwitchingAccount = false;
    page.update();
    expect(await within(dialog).findByText('3.00 GB (60%)')).toBeInTheDocument();
    page.unmount();

    renderApp();
    expect(await screen.findByText('3.00 GB (60%)')).toBeInTheDocument();
});

it('does not show storage data returned for another account', async () => {
    window.history.replaceState(null, '', '/books/storage');
    vi.stubGlobal('fetch', vi.fn(async (url) => {
        if (!new URL(url).pathname.endsWith('/storage')) return response({ success: true, data: [] });
        return response({ success: true, data: usage({ fileOwner: 'another-account' }) });
    }));
    renderApp();
    const dialog = await screen.findByRole('dialog', { name: 'Storage Allocation & Content' });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('could not be verified for this account');
    expect(within(dialog).queryByText('1.00 GB (20%)')).not.toBeInTheDocument();
});

it('keeps usage unavailable without a verified CLIKS session', async () => {
    window.history.replaceState(null, '', '/books/storage');
    auth.token = null;
    localStorage.removeItem('books_auth_token');
    const fetchSpy = vi.fn(() => response({ success: true, data: [] }));
    vi.stubGlobal('fetch', fetchSpy);
    renderApp();

    const dialog = await screen.findByRole('dialog', { name: 'Storage Allocation & Content' });
    const card = screen.getByRole('link', { name: 'Storage' });
    expect(within(card).getByText('0%')).toBeInTheDocument();
    expect(within(card).getByText('Usage unavailable')).toBeInTheDocument();
    expect(card).toHaveAccessibleDescription(/0% is unverified/i);
    expect(ringOffset(card)).toBeCloseTo(2 * Math.PI * 15);
    expect(within(dialog).getByRole('status')).toHaveTextContent('unavailable without a verified CLIKS account session');
    expect(within(dialog).queryByText('Total Capacity')).not.toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([url]) => new URL(url).pathname.endsWith('/storage'))).toBe(false);
});
