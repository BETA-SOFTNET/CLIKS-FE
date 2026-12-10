import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Settings from './Settings';

const { updateSettings } = vi.hoisted(() => ({
    updateSettings: vi.fn(),
}));

vi.mock('../services/settingsService', () => ({
    settingsService: { updateSettings },
}));

vi.mock('../lib/appearance', () => ({
    useAppearanceSettings: () => ({
        data: {},
        isLoading: false,
        queryKey: ['settings', 'local-user'],
    }),
}));

function renderSettings() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <Settings />
        </QueryClientProvider>,
    );
}

describe('Personal Settings appearance', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        document.documentElement.removeAttribute('data-theme');
        updateSettings.mockResolvedValue({});
    });

    it('opens after a fresh mount with no Accent Color state', () => {
        const firstMount = renderSettings();

        expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled();
        expect(screen.queryByLabelText(/accent color/i)).not.toBeInTheDocument();

        firstMount.unmount();
        renderSettings();

        expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });

    it('preserves dark mode and saves settings without an accent color field', async () => {
        renderSettings();
        fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));

        const darkMode = screen.getByRole('checkbox', { name: 'Dark Mode' });
        fireEvent.click(darkMode);

        expect(darkMode).toBeChecked();
        expect(localStorage.getItem('cliks_dark_mode')).toBe('true');
        expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

        fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

        await waitFor(() => expect(updateSettings).toHaveBeenCalledTimes(1));
        const saved = updateSettings.mock.calls[0][0].settings;
        expect(saved.darkMode).toBe(true);
        expect(saved).not.toHaveProperty('accentColor');
    });
});
