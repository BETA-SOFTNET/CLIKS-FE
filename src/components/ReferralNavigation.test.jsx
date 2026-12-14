import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import ReferralModal from './ReferralModal';

vi.mock('../context', async (load) => ({
    ...await load(),
    useAuth: () => ({ user: { id: 'u1' } }),
    useCurrency: () => ({ currency: 'INR' }),
}));

function CurrentPath() {
    return <output>{useLocation().pathname}</output>;
}

it.each([
    ['Books', '/books/dashboard', 'Report', '/books'],
    ['Payments', '/payments/people', 'Planner', '/payments/planner'],
    ['Social', '/social/meetup', 'PARTNER LAUNCH DESK', '/social/meetup'],
])('keeps %s navigation on referral entry and reload', (name, origin, item, destination) => {
    const dashboard = '/' + name.toLowerCase() + '/referral';
    const page = path => render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={[path]}>
                <Topbar /><Sidebar isOpen onClose={vi.fn()} /><CurrentPath />
                {path === origin && <ReferralModal isOpen onClose={vi.fn()} />}
            </MemoryRouter>
        </QueryClientProvider>
    );
    const first = page(origin);
    fireEvent.click(screen.getByText('View Referral Dashboard'));
    expect(screen.getByText(dashboard)).toBeInTheDocument();
    expect(screen.getByLabelText(name)).toHaveClass('active');
    expect(screen.getByText(item)).toBeInTheDocument();
    first.unmount();
    page(dashboard);
    expect(screen.getByLabelText(name)).toHaveClass('active');
    fireEvent.click(screen.getByText(item));
    expect(screen.getByText(destination)).toBeInTheDocument();
});
