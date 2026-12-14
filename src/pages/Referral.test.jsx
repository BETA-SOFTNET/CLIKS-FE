import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../api/client';
import referralService from '../services/referralService';
import Referral from './Referral';

vi.mock('../context', () => ({ useAuth: () => ({ user: { id: 'account' } }) }));

const history = wallet => ({ success: true, data: [], meta: { wallet } });
const initial = { available_points: 0, pending_points: 0, total_earned_points: 0, welcome_reward_claimed: false };
const credited = { available_points: 173, pending_points: 4, total_earned_points: 177, welcome_reward_claimed: true };

beforeEach(() => {
    vi.spyOn(referralService, 'getUserReferralCode').mockReturnValue('OWN');
    vi.spyOn(apiClient, 'get').mockResolvedValue(history(initial));
    vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true, data: { welcome_points: 177 } });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.removeItem('cliks_referrals_list');
});

async function openForm(code) {
    render(<Referral />);
    const button = screen.getByRole('button', { name: 'Claim 200 Welcome Points' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Referral code'), { target: { value: code } });
    return button;
}

it('refreshes all cards from the server, blocks repeat clicks and reads the wallet on remount', async () => {
    const button = await openForm(' invite ');
    apiClient.get.mockResolvedValue(history(credited));
    fireEvent.click(button);
    fireEvent.click(button);
    expect(await screen.findByRole('status')).toHaveTextContent('177 Welcome Points credited');
    expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/referrals/apply', { code: 'INVITE' });
    expect(screen.getByText('173')).toBeInTheDocument();
    expect(screen.getByText('173 Pts')).toBeInTheDocument();
    expect(screen.getByText('4 Pts')).toBeInTheDocument();
    expect(screen.getByText('177 Pts')).toBeInTheDocument();
    expect(button).toBeDisabled();
    cleanup();
    localStorage.clear();
    render(<Referral />);
    expect(await screen.findByText('173 Pts')).toBeInTheDocument();
    expect(screen.getByLabelText('Referral code')).toBeDisabled();
});

it.each([' own ', 'bad code', ' '])('rejects invalid or self input %s without posting', async code => {
    fireEvent.click(await openForm(code));
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeInTheDocument();
});

it.each([undefined, initial, { ...initial, welcome_reward_claimed: true }])(
    'does not announce a credit when wallet confirmation is missing or stale (%j)', async wallet => {
        const button = await openForm('INVITE');
        apiClient.get.mockResolvedValue(history(wallet));
        fireEvent.click(button);
        expect(await screen.findByRole('status')).toHaveTextContent('could not be confirmed');
    }
);

it.each([404, 409, 422])('keeps the form and never claims success after HTTP %i', async status => {
    apiClient.post.mockRejectedValue({ status });
    fireEvent.click(await openForm('INVITE'));
    expect(await screen.findByRole('status')).not.toHaveTextContent('credited');
    expect(screen.getByLabelText('Referral code')).toBeInTheDocument();
    if (status === 409) expect(screen.getByLabelText('Referral code')).toBeDisabled();
});
