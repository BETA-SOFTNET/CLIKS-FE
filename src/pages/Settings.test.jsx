import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/auth-context';
import Settings from './Settings';

const { getIcaiVerification, submitIcaiVerification, activateFinproSubscription, getSettings, updateSettings, getProfile, updateProfile, changePassword } = vi.hoisted(() => ({
  getIcaiVerification: vi.fn(),
  submitIcaiVerification: vi.fn(),
  activateFinproSubscription: vi.fn(),
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  changePassword: vi.fn(),
}));

vi.mock('../services/caService', () => ({
  caService: {
    getIcaiVerification,
    submitIcaiVerification,
    activateFinproSubscription,
    simulateVerifyIcai: vi.fn(),
  },
}));

vi.mock('../services/settingsService', () => ({
  settingsService: {
    getSettings,
    updateSettings,
  },
}));

vi.mock('../services/profileService', () => ({
  profileService: {
    getProfile,
    updateProfile,
    changePassword,
  },
}));

vi.mock('../context', () => ({
  useAuth: () => ({ user: { id: 'u1', name: 'CA Test', email: 'ca@cliks.in' } }),
}));

function renderSettings() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user: { id: 'u1', name: 'CA Test', email: 'ca@cliks.in' } }}>
        <MemoryRouter>
          <Settings />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
    vi.clearAllMocks();
    getProfile.mockResolvedValue({ name: 'CA Test', email: 'ca@cliks.in' });
    getSettings.mockResolvedValue({ settings: {} });
    updateProfile.mockResolvedValue({ success: true });
    changePassword.mockResolvedValue({ success: true });
    updateSettings.mockResolvedValue({ success: true });
    getIcaiVerification.mockResolvedValue({ status: 'UNVERIFIED', isSubscribed: false });
    submitIcaiVerification.mockResolvedValue({ success: true });
    activateFinproSubscription.mockResolvedValue({ success: true });
});

describe('Settings FIN-PRO Tab', () => {
  it('places FIN-PRO immediately after Advanced with CLIKS active-tab styling and ICAI verification flow', async () => {
    renderSettings();

    const finProTab = await screen.findByRole('button', { name: 'FIN-PRO' });
    const buttons = screen.getAllByRole('button');
    const tabLabels = buttons
      .map((b) => b.textContent?.trim())
      .filter((t) => ['Profile', 'General', 'Security', 'Notifications', 'Appearance', 'Billing', 'Integrations', 'Advanced', 'FIN-PRO'].includes(t));

    expect(tabLabels).toEqual(['Profile', 'General', 'Security', 'Notifications', 'Appearance', 'Billing', 'Advanced', 'FIN-PRO']);

    fireEvent.click(finProTab);

    expect(finProTab.style.background).toBe('rgb(255, 255, 255)');
    expect(finProTab.style.color).toBe('var(--accent-ink)');
    expect(finProTab.style.borderRadius).toBe('10px');

    expect(await screen.findByText('Chartered Accountant (ICAI) Credential Gate')).toBeInTheDocument();
    expect(screen.getByText('FIN-PRO Dashboard & Subscription Locked')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Verify ICAI Credentials$/i }));
    const dialog = await screen.findByRole('dialog', { name: 'ICAI Credential Audit & Verification' });
    fireEvent.change(within(dialog).getByPlaceholderText('e.g. CA Rajesh Sharma'), { target: { value: 'CA Rajesh Sharma' } });
    fireEvent.change(within(dialog).getByPlaceholderText('e.g. 084921'), { target: { value: '084921' } });
    fireEvent.change(within(dialog).getByPlaceholderText('e.g. Sharma & Associates LLP'), { target: { value: 'Sharma & Associates' } });
    fireEvent.change(within(dialog).getByPlaceholderText('e.g. ca.sharma@bnxmail.com'), { target: { value: 'ca@bnxmail.com' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Submit for Institutional Verification/i }));

    await waitFor(() => expect(submitIcaiVerification).toHaveBeenCalledWith(expect.objectContaining({
      fullName: 'CA Rajesh Sharma',
      membershipNo: '084921',
      firmName: 'Sharma & Associates',
    })));
  });

  it('shows subscription plans when verified and dashboard access when subscribed', async () => {
    getIcaiVerification.mockResolvedValueOnce({
      status: 'VERIFIED',
      isSubscribed: false,
      fullName: 'CA Meera Nair',
      membershipNo: '123456',
    });

    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'FIN-PRO' }));

    expect(await screen.findByText(/Choose Your FIN-PRO Subscription/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Subscribe to Fin-Pro Solo/i }));
    await waitFor(() => expect(activateFinproSubscription).toHaveBeenCalledWith({ planName: 'Fin-Pro Solo' }));
  });
});

const saveButton = () => screen.getByRole('button', { name: /^save changes$/i });
const changeField = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Settings saves', () => {
  it('loads the profile, submits the normalized changed fields once, and confirms by refetching', async () => {
    let finish;
    updateProfile.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    getProfile.mockResolvedValueOnce({ name: 'CA Test', email: 'ca@cliks.in', account_type: 'BUSINESS', address: 'Old address' });
    renderSettings();

    expect(await screen.findByDisplayValue('CA Test')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    changeField('Full Name', '  CA Test  ');
    expect(saveButton()).toBeDisabled();
    changeField('Company Address', '  New address  ');
    expect(saveButton()).toBeEnabled();
    fireEvent.click(saveButton());
    const pending = await screen.findByRole('button', { name: /saving/i });
    expect(pending).toBeDisabled();
    fireEvent.click(pending);
    expect(updateProfile).toHaveBeenCalledExactlyOnceWith({ address: 'New address' });
    expect(updateSettings).not.toHaveBeenCalled();
    expect(screen.queryByText('Profile saved successfully.')).not.toBeInTheDocument();

    getProfile.mockResolvedValue({ name: 'CA Test', email: 'ca@cliks.in', account_type: 'BUSINESS', address: 'New address' });
    await act(async () => finish({ success: true }));
    expect(await screen.findByText('Profile saved successfully.')).toBeInTheDocument();
    expect(getProfile).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Company Address')).toHaveValue('New address');
    expect(saveButton()).toBeDisabled();
  });

  it('validates profile edits and preserves the failed draft', async () => {
    updateProfile.mockRejectedValueOnce(new Error('Email is already in use.'));
    renderSettings();
    await screen.findByDisplayValue('CA Test');
    expect(screen.queryByLabelText('Business Name')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Company Address')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('GST Number')).not.toBeInTheDocument();

    changeField('Email Address', 'invalid');
    changeField('Phone Number', '123');
    changeField('Full Name', ' ');
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText(/Enter a valid Indian/)).toBeInTheDocument();
    expect(screen.getByText('Enter your full name.')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    changeField('Full Name', 'CA Test');
    changeField('Email Address', 'new@cliks.in');
    changeField('Phone Number', '+91 98765 43210');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());
    expect(await screen.findByText('Email is already in use.')).toBeInTheDocument();
    expect(updateProfile).toHaveBeenCalledExactlyOnceWith({ email: 'new@cliks.in', phone: '+919876543210' });
    expect(screen.getByLabelText('Email Address')).toHaveValue('new@cliks.in');
    expect(saveButton()).toBeEnabled();
  });

  it('keeps a draft if a successful HTTP response does not persist the change', async () => {
    renderSettings();
    await screen.findByDisplayValue('CA Test');
    changeField('Full Name', 'Unconfirmed');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());
    expect(await screen.findByText('The server did not confirm the saved profile changes.')).toBeInTheDocument();
    expect(screen.getByLabelText('Full Name')).toHaveValue('Unconfirmed');
    expect(saveButton()).toBeEnabled();
  });

  it('validates image type and size and keeps supported images as previews', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const { unmount } = renderSettings();
    const input = await screen.findByLabelText('Profile image');
    fireEvent.change(input, { target: { files: [new File(['x'], 'invalid.pdf', { type: 'application/pdf' })] } });
    expect(screen.getByText('Choose a JPG, PNG, or GIF image.')).toBeInTheDocument();
    const large = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [large] } });
    expect(screen.getByText('Choose an image that is 2 MB or smaller.')).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [new File(['image'], 'avatar.png', { type: 'image/png' })] } });
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Preview only/)).toBeInTheDocument();
    expect(updateProfile).not.toHaveBeenCalled();
    unmount();
    expect(revoke).toHaveBeenCalledWith('blob:preview');
    create.mockRestore();
    revoke.mockRestore();
  });

  it('saves only the active preference tab and restores server-backed values', async () => {
    getSettings.mockResolvedValue({ settings: { currency: 'USD', emailNotif: true } });
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'General' }));
    expect(screen.getByLabelText('Default Currency')).toHaveValue('USD');
    changeField('Application Name', 'Local draft');
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(saveButton()).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Email Notifications'));
    getSettings.mockResolvedValue({ settings: { currency: 'USD', emailNotif: false } });
    fireEvent.click(saveButton());
    expect(await screen.findByText('Settings saved successfully.')).toBeInTheDocument();
    expect(updateSettings).toHaveBeenCalledExactlyOnceWith({ settings: { emailNotif: false } });
    expect(saveButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'General' }));
    expect(screen.getByLabelText('Application Name')).toHaveValue('Local draft');
    expect(saveButton()).toBeEnabled();
  });

  it('validates passwords, provides visibility, and submits the existing password API separately', async () => {
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Security' }));
    expect(screen.getByLabelText('Session Timeout (minutes)')).toBeDisabled();
    expect(saveButton()).toBeDisabled();
    changeField('Current Password', 'original');
    changeField('New Password', 'abc');
    expect(screen.getByText('Use at least 4 characters.')).toBeInTheDocument();
    changeField('New Password', 'updated password');
    changeField('Confirm Password', 'mismatch');
    expect(saveButton()).toBeDisabled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Show password' })[0]);
    expect(screen.getByLabelText('Current Password')).toHaveAttribute('type', 'text');
    changeField('Confirm Password', 'updated password');
    fireEvent.click(saveButton());
    expect(await screen.findByText('Password changed successfully.')).toBeInTheDocument();
    expect(changePassword).toHaveBeenCalledExactlyOnceWith({ current_password: 'original', new_password: 'updated password' });
    expect(updateSettings).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Current Password')).toHaveValue('');
  });

  it('saves a changed session timeout only when the server exposes a supported value', async () => {
    getSettings.mockResolvedValue({ settings: { sessionTimeout: 30 } });
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Security' }));
    expect(screen.getByLabelText('Session Timeout (minutes)')).toHaveValue('30');
    changeField('Session Timeout (minutes)', '999');
    expect(saveButton()).toBeDisabled();
    changeField('Session Timeout (minutes)', '60');
    getSettings.mockResolvedValue({ settings: { sessionTimeout: 60 } });
    fireEvent.click(saveButton());
    expect(await screen.findByText('Settings saved successfully.')).toBeInTheDocument();
    expect(updateSettings).toHaveBeenCalledExactlyOnceWith({ settings: { sessionTimeout: 60 } });
    expect(saveButton()).toBeDisabled();
  });
});
