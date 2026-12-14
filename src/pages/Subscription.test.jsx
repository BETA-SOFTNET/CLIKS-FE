import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { load } from '@cashfreepayments/cashfree-js';
import { apiClient } from '../api/client';
import { profileService } from '../services/profileService';
import Subscription from './Subscription';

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
    for (const [name, badge, monthly, annual, original, savings, count] of [
        ['Free', 'GET STARTED', '0', '0', null, null, 6],
        ['Standard', 'EVERYDAY FINANCE', '99', '1,188', '149', '600', 7],
        ['Growth', 'SMART INVESTING', '199', '2,388', '499', '3,600', 8],
        ['Elite', 'PREMIUM ACCESS', '299', '3,588', '699', '4,800', 10],
    ]) {
        const plan = card(name);
        expect(plan.getByText(badge)).toBeVisible();
        expect(plan.getByText('₹' + monthly)).toBeVisible();
        expect(plan.getByText('Billed annually at ₹' + annual + ' / yr')).toBeVisible();
        if (original) {
            expect(plan.getByText('₹' + original + '/mo').tagName).toBe('S');
            expect(plan.getByText('Save ₹' + savings)).toBeVisible();
        }
        expect(screen.getByRole('article', { name }).querySelectorAll('section > ul > li')).toHaveLength(count);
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
