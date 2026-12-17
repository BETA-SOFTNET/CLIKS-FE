import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitForElementToBeRemoved } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ReferralModal from './ReferralModal';
import Referral from '../pages/Referral';
import referralService from '../services/referralService';

vi.mock('../context', () => ({ useAuth: () => ({ user: {} }) }));

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it.each(['modal', 'dashboard'])('copies code separately from URL in the %s', async view => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    vi.spyOn(referralService, 'fetchReferrals').mockResolvedValue([]);
    const code = crypto.randomUUID();
    vi.spyOn(referralService, 'getUserReferralCode').mockReturnValue(code);
    const url = referralService.getReferralLink();
    const modal = view === 'modal';
    const previous = document.body.style.overflow;
    const { unmount } = render(<MemoryRouter>
        {modal ? <ReferralModal isOpen onClose={vi.fn()} /> : <Referral />}
    </MemoryRouter>);
    if (modal) {
        expect(document.body.style.overflow).toBe('hidden');
        const dialog = screen.getByRole('dialog', { name: 'Refer & Earn' });
        expect(dialog.querySelector('img[src="/ReferralGift.svg"]')).not.toBeNull();
    } else await screen.findByText('Code: ' + code);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Code' }));
    expect(writeText).toHaveBeenCalledWith(code);
    await screen.findByText('Copied!');
    await waitForElementToBeRemoved(() => screen.queryByText('Copied!'), { timeout: 3000 });
    fireEvent.click(screen.getByRole('button', { name: modal ? 'Copy Link' : 'Copy Referral Link' }));
    expect(writeText).toHaveBeenLastCalledWith(url);
    unmount();
    expect(document.body.style.overflow).toBe(previous);
});
