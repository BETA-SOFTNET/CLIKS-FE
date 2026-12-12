import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { CurrencyProvider } from '../../context/CurrencyContext';
import BitcoinView from './BitcoinView';
import SIPView from './SIPView';

const { getInvestments } = vi.hoisted(() => ({ getInvestments: vi.fn() }));
vi.mock('../../services', () => ({ investmentsService: { getInvestments } }));

function renderInvestments(view) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><CurrencyProvider>{view}</CurrencyProvider></QueryClientProvider>);
    return client;
}

it('renders Bitcoin results before prices arrive and updates them without creating price history', async () => {
    let resolvePrices;
    getInvestments.mockReturnValue(new Promise(resolve => { resolvePrices = resolve; }));
    renderInvestments(<BitcoinView />);
    expect(screen.getByText('No historical prices to display')).toBeVisible();
    expect(screen.getByText('Current Price').nextElementSibling).toHaveTextContent(/^₹0$/);
    const [buy] = screen.getAllByRole('spinbutton');
    expect(buy).toHaveValue(null);
    fireEvent.change(buy, { target: { value: '100' } });
    expect(screen.getByText('₿ 0')).toBeVisible();

    await act(() => resolvePrices([{ name: 'Bitcoin', symbol: 'BTC', price: 200 }]));
    expect(await screen.findByText('₿ 0.5')).toBeVisible();
    expect(screen.getByText('Current Price').nextElementSibling).toHaveTextContent('₹200');
});

it('reuses loaded SIP holdings after a failed refresh and keeps the summary visible', async () => {
    getInvestments.mockResolvedValue([{ id: 'sip', type: 'SIP', name: 'Monthly SIP', amount: 100, current_value: 125 }]);
    const client = renderInvestments(<SIPView />);
    expect(screen.getByText('Portfolio Value').nextElementSibling).toHaveTextContent(/^₹0$/);
    await screen.findByText('Monthly SIP');
    expect(screen.getByText('Portfolio Value').nextElementSibling).toHaveTextContent('₹125');

    getInvestments.mockRejectedValue(new Error('Investments offline'));
    await act(() => client.invalidateQueries({ queryKey: ['investments'] }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not refresh SIPs');
    expect(screen.getByText('Portfolio Value').nextElementSibling).toHaveTextContent('₹125');
});
