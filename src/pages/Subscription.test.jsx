import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { load } from '@cashfreepayments/cashfree-js';
import { apiClient } from '../api/client';
import { profileService } from '../services/profileService';
import Subscription from './Subscription';
import SubscriptionAllPlans from './SubscriptionAllPlans';

vi.mock('../context', () => ({ useAuth: () => ({ user: { id: 1 } }) }));
vi.mock('../services', () => ({ caService: {} }));
vi.mock('../services/profileService', () => ({ profileService: { getProfile: vi.fn() } }));
vi.mock('../api/client', () => ({ apiClient: { post: vi.fn() } }));
vi.mock('@cashfreepayments/cashfree-js', () => ({ load: vi.fn() }));

const checkout = vi.fn();
const profile = (plan, extra) => ({ active_subscriptions: JSON.stringify({ business: { plan, ...extra } }) });
const card = name => within(screen.getByRole('article', { name }));
const upgrade = name => fireEvent.click(card(name).getByRole('button', { name: 'Upgrade Plan' }));

beforeEach(() => {
    vi.stubGlobal('alert', vi.fn());
    load.mockResolvedValue({ checkout });
    apiClient.post.mockImplementation(async (_, { amount }) => ({
        data: { payment_session_id: 'mock', mode: 'sandbox', order_amount: amount, order_currency: 'INR' },
    }));
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

async function open(account = {}) {
    profileService.getProfile.mockResolvedValue(account);
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><MemoryRouter><Subscription /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(client.isFetching()).toBe(0));
}

it('shows the four offers and complete lists without assuming an active plan', async () => {
    await open();
    expect(screen.queryByText('Current Plan')).toBeNull();
    expect(screen.queryByText('View full plan details')).toBeNull();
    expect(screen.queryByText(/Cloud Storage/i)).toBeNull();
    expect(screen.queryByText(/Equivalent to/i)).toBeNull();
    expect(screen.queryByRole('region', { name: /Full Subscription Features/i })).toBeNull();
    for (const [name, badge, monthly, annual, original, savings, count, calcSummary, sampleCalc] of [
        ['Free', 'GET STARTED', '0', '0', null, null, 8, 'Basic Financial Calculators', 'EMI Calculator'],
        ['Standard', 'EVERYDAY FINANCE', '99', '1,188', '149', '600', 10, 'Standard Financial Calculators', 'Home Loan'],
        ['Growth', 'SMART INVESTING', '199', '2,388', '499', '3,600', 12, 'Advanced Financial Calculators', 'Loan Prepayment'],
        ['Elite', 'PREMIUM ACCESS', '299', '3,588', '699', '4,800', 15, 'Full Access to Financial Calculators', 'Gold Purchase Calculator'],
    ]) {
        const plan = card(name);
        expect(plan.getByText(badge)).toBeVisible();
        expect(plan.getByText('₹' + monthly)).toBeVisible();
        expect(plan.queryByText(/Equivalent to/i)).toBeNull();
        if (annual === '0') {
            expect(plan.getByText('Free Forever')).toBeVisible();
            expect(plan.queryByText(/Billed annually at/i)).toBeNull();
        } else {
            expect(plan.getByText('Billed annually at ₹' + annual + ' / yr')).toBeVisible();
        }
        if (original) {
            expect(plan.getByText('₹' + original + '/mo').tagName).toBe('S');
            expect(plan.getByText('Save ₹' + savings)).toBeVisible();
        }
        expect(screen.getByRole('article', { name }).querySelectorAll('section > ul > li')).toHaveLength(count);
        const summary = plan.getByText(calcSummary);
        const details = summary.closest('details');
        expect(details).not.toBeNull();
        expect(details.open).toBe(false);
        fireEvent.click(summary);
        expect(within(details).getByText(sampleCalc)).toBeVisible();
        expect(screen.getByRole('article', { name }).querySelectorAll('section > ul > li')).toHaveLength(count);
        const moreLink = plan.getByRole('link', { name: 'and a lot more' });
        expect(moreLink.getAttribute('href')).toMatch(/^\/subscription\/all-plans\?workspace=/);
    }
});

it.each([['Standard', 1188], ['Growth', 2388], ['Elite', 3588]])('opens the existing annual checkout for %s and waits for profile confirmation', async (name, amount) => {
    await open(profile('Starter Plan'));
    checkout.mockResolvedValue({ paymentDetails: {} });
    upgrade(name);
    const check = await screen.findByText('Check subscription status');
    expect(apiClient.post).toHaveBeenCalledWith('/payments/create-order', {
        orderId: expect.stringMatching(/^SUB_/), amount, currency: 'INR',
    });
    expect(checkout).toHaveBeenCalledWith({ paymentSessionId: 'mock', redirectTarget: '_modal' });
    expect(card('Free').getByText('Current Plan')).toBeVisible();
    profileService.getProfile.mockResolvedValue(profile(name === 'Elite' ? 'Elite Suite' : name + ' Plan'));
    fireEvent.click(check);
    expect(await card(name).findByText('Current Plan')).toBeVisible();
    expect(screen.getAllByText('Current Plan')).toHaveLength(1);
});

it('recognizes the combined Growth profile without displaying its old badge', async () => {
    await open({ tier: 'FIN-PRO GROWTH' });
    expect(card('Growth').getByText('Current Plan')).toBeVisible();
    expect(screen.queryByText('FIN-PRO GROWTH')).toBeNull();
});

it.each(['cancelled', 'failed'])('keeps the active plan when Cashfree reports %s', async message => {
    await open(profile('CLIKS PLUS'));
    checkout.mockResolvedValue({ error: { message } });
    upgrade('Growth');
    await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringContaining(message)));
    expect(card('Standard').getByText('Current Plan')).toBeVisible();
});

it.each([{ active: false }, { expiryDate: '2020-01-01' }, { status: 'expired' }])('excludes inactive subscriptions %j', async state => {
    await open(profile('Growth Plan', state));
    expect(screen.queryByText('Current Plan')).toBeNull();
});

it.each([[149, 'INR'], [1188, 'USD'], [undefined, 'INR']])('blocks unconfirmed checkout totals %s %s', async (order_amount, order_currency) => {
    await open();
    apiClient.post.mockResolvedValue({ data: { payment_session_id: 'mock', order_amount, order_currency } });
    upgrade('Standard');
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(load).not.toHaveBeenCalled();
});

it('renders the separate All Plans page expanded by default with colored headers, upgrade buttons, and persistent accordion state', async () => {
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <MemoryRouter initialEntries={['/subscription/all-plans']}>
                <SubscriptionAllPlans />
            </MemoryRouter>
        </QueryClientProvider>,
    );

    expect(screen.getByRole('button', { name: /Back to Subscription/i })).toBeVisible();
    const table = screen.getByRole('table');
    expect(within(table).getByText('All Plans')).toBeVisible();

    // Colored plan headers & Upgrade buttons
    const planHeaders = table.querySelectorAll('th.all-plans-th-plan');
    expect(planHeaders).toHaveLength(4);
    expect(within(table).getAllByRole('button', { name: /Upgrade Plan/i })).toHaveLength(3);

    // All 10 categories expanded by default (60 feature rows visible immediately)
    const toggles = table.querySelectorAll('button.all-plans-cat-toggle');
    expect(toggles).toHaveLength(10);
    toggles.forEach(btn => expect(btn).toHaveAttribute('aria-expanded', 'true'));
    expect(table.querySelectorAll('tr.all-plans-feature-row')).toHaveLength(60);

    // Collapse first category manually, then switch Monthly <-> Yearly without resetting accordion state
    fireEvent.click(toggles[0]);
    expect(toggles[0]).toHaveAttribute('aria-expanded', 'false');
    const afterCollapseCount = table.querySelectorAll('tr.all-plans-feature-row').length;
    expect(afterCollapseCount).toBeLessThan(60);

    // Default Yearly pricing & labels
    expect(within(table).getByRole('button', { name: 'Yearly' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(table).queryByText('Price per month')).toBeNull();
    expect(within(table).queryByText('/ mo')).toBeNull();
    expect(within(table).queryByText('/ yr')).toBeNull();
    expect(within(table).queryByText('Billed Annually')).toBeNull();
    expect(within(table).queryByText(/Billed annually at/i)).toBeNull();
    expect(within(table).getByText('₹0')).toBeVisible();
    expect(within(table).getByText('₹1,188')).toBeVisible();
    expect(within(table).getByText('₹2,388')).toBeVisible();
    expect(within(table).getByText('₹3,588')).toBeVisible();

    // Switch to Monthly pricing and ensure accordion state persists
    fireEvent.click(within(table).getByRole('button', { name: 'Monthly' }));
    expect(within(table).getByRole('button', { name: 'Monthly' })).toHaveAttribute('aria-pressed', 'true');
    expect(toggles[0]).toHaveAttribute('aria-expanded', 'false');
    expect(table.querySelectorAll('tr.all-plans-feature-row')).toHaveLength(afterCollapseCount);
    expect(within(table).getByText('₹0')).toBeVisible();
    expect(within(table).getByText('₹99')).toBeVisible();
    expect(within(table).getByText('₹199')).toBeVisible();
    expect(within(table).getByText('₹299')).toBeVisible();

    // Re-expand first category
    fireEvent.click(toggles[0]);
    expect(toggles[0]).toHaveAttribute('aria-expanded', 'true');
    expect(table.querySelectorAll('tr.all-plans-feature-row')).toHaveLength(60);

    const matrix = within(table);
    const rowValues = label => {
        const row = matrix.getByText(label).closest('tr');
        return Array.from(row.querySelectorAll('td')).map(td => td.textContent.trim());
    };

    expect(rowValues('Accounts')).toEqual(['Available', 'Available', 'Available', 'Available']);
    expect(matrix.queryByText('Accounts & Net Worth')).toBeNull();
    expect(matrix.queryByText('Debt-Free Date')).toBeNull();
    expect(matrix.queryByText('Bulk Voucher Audit')).toBeNull();

    expect(rowValues('Active Loans')).toEqual(['3', '5', '10', 'Unlimited']);
    expect(rowValues('Store Linking')).toEqual(['5 Stores', '10 Stores', '20 Stores', 'Unlimited']);
    expect(rowValues('Segregation Wallets')).toEqual(['5', '15', 'Unlimited', 'Unlimited']);
    expect(rowValues('Document Upload')).toEqual(['Locked', 'Locked', 'Available', 'Available']);
    expect(rowValues('Reminders')).toEqual(['Locked', 'Locked', 'Available', 'Available']);
    expect(rowValues('People Network')).toEqual(['Locked', 'Locked', 'Connected', 'Full Access']);
    expect(rowValues('Help & Support')).toEqual(['Available', 'Available', 'Available', 'Available']);
    expect(rowValues('Calculator')).toEqual(['Available', 'Available', 'Available', 'Available']);
    expect(rowValues('Keyboard Shortcuts')).toEqual(['Available', 'Available', 'Available', 'Available']);
    expect(rowValues('My Plans')).toEqual(['Available', 'Available', 'Available', 'Available']);
    expect(rowValues('Payment Planner')).toEqual(['Available', 'Available', 'Available', 'Available']);
    expect(rowValues('Financial Calculators (Falc)')).toEqual(['Basic', 'Standard', 'Advanced', 'Full Access']);

    expect(matrix.queryByRole('searchbox')).toBeNull();
    expect(matrix.queryByText('All Categories')).toBeNull();
    expect(matrix.queryByText('Expand All')).toBeNull();
    expect(matrix.queryByText('Cloud Storage')).toBeNull();
    expect(matrix.queryByText('Renewals Planner')).toBeNull();
    expect(matrix.queryByText('CA Tax Pack')).toBeNull();
    expect(matrix.queryByText('Financial Tools Hub')).toBeNull();
    expect(matrix.queryByText('Financial Planner')).toBeNull();
}, 15000);
