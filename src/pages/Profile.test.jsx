import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { useAuth } from '../context/auth-context';
import Register from './Register';
import Profile from './Profile';

vi.mock('../components/Topbar', () => ({ default: () => null }));

const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
});

function AccountIdentity() {
    const { user, accounts, switchAccount } = useAuth();
    return <>
        <output aria-label="Session name">{user?.name}</output>
        {accounts.filter(account => account.email !== user?.email).map(account => (
            <button key={account.email} onClick={() => switchAccount(account)}>{account.email}</button>
        ))}
    </>;
}

function renderPage(start = '/register') {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return {
        client,
        ...render(
            <QueryClientProvider client={client}>
                <AuthProvider>
                    <MemoryRouter initialEntries={[start]}>
                        <Routes>
                            <Route path="/register" element={<Register />} />
                            <Route path="/books/dashboard" element={<><AccountIdentity /><Profile /></>} />
                        </Routes>
                    </MemoryRouter>
                </AuthProvider>
            </QueryClientProvider>
        ),
    };
}

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

it('registers with all form fields, reads the server profile, and reloads a confirmed update', async () => {
    const token = 'registered-session';
    let saved;
    let ignorePatch = false;
    const fetch = vi.fn(async (url, options) => {
        const endpoint = new URL(url).pathname;
        if (endpoint.endsWith('/auth/register')) {
            const payload = JSON.parse(options.body);
            expect(payload).toEqual({
                fullName: 'Registered Person', businessName: 'Registered Shop', email: 'person@example.com',
                password: 'test-password', referralCode: 'CLIKS-CODE',
            });
            saved = { id: 'registered', fullName: payload.fullName, email: payload.email, businessName: payload.businessName };
            return json({ success: true, data: { accessToken: token, user: { id: saved.id, email: saved.email } } }, 201);
        }
        expect(options.headers.Authorization).toBe(`Bearer ${token}`);
        if (endpoint.endsWith('/accounts')) return json({ data: [] });
        expect(endpoint.endsWith('/profile')).toBe(true);
        if (options.method === 'PATCH') {
            const payload = JSON.parse(options.body);
            expect(payload).toEqual({ business_name: 'Updated Shop' });
            if (!ignorePatch) saved = { ...saved, businessName: payload.business_name };
            return json({ success: true });
        }
        return json({ success: true, data: { user: { id: saved.id, email: saved.email },
            profile: { full_name: saved.fullName, businessName: saved.businessName, accountType: 'Personal' } } });
    });
    vi.stubGlobal('fetch', fetch);

    const page = renderPage('/register?ref=CLIKS-CODE');
    fireEvent.change(screen.getByPlaceholderText('e.g. Rajesh Kumar'), { target: { value: ' Registered Person ' } });
    fireEvent.change(screen.getByLabelText('Business Name (optional)'), { target: { value: ' Registered Shop ' } });
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'PERSON@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Create a password'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByText('Registered Shop')).toBeInTheDocument();
    expect(screen.getByLabelText('Session name')).toHaveTextContent('Registered Person');
    expect(screen.getByText('Personal')).toBeInTheDocument();
    expect(localStorage.getItem('user')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Business Name' }), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Business Name' }), { target: { value: 'Updated Shop' } });
    ignorePatch = true;
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('did not confirm');
    expect(screen.getByRole('textbox', { name: 'Business Name' })).toHaveValue('Updated Shop');

    ignorePatch = false;
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Updated Shop')).toBeInTheDocument();
    page.unmount();

    renderPage('/books/dashboard');
    expect(await screen.findByText('Updated Shop')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Session name')).toHaveTextContent('Registered Person'));
    expect(fetch.mock.calls.filter(([, options]) => options.method === 'PATCH')).toHaveLength(2);
});

it('reports a rejected registration without opening an authenticated session', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => json({ success: false, message: 'Registration rejected' })));
    renderPage();
    fireEvent.change(screen.getByPlaceholderText('e.g. Rajesh Kumar'), { target: { value: 'Registrant' } });
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), { target: { value: 'person@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Create a password'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(await screen.findByText('Registration rejected')).toBeInTheDocument();
    expect(localStorage.getItem('books_auth_token')).toBeNull();
});
