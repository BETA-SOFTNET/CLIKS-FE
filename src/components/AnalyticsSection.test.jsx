import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AnalyticsSection from './AnalyticsSection';

const expectChartStructure = () => {
    const chart = screen.getByRole('img', { name: 'Monthly income and expense chart' });
    expect(within(chart).getAllByTestId('x-axis-month')).toHaveLength(12);
    expect(within(chart).getByText('January')).toBeInTheDocument();
    expect(within(chart).getByText('December')).toBeInTheDocument();
    expect(within(chart).getAllByTestId('chart-grid-line')).toHaveLength(5);
    expect(within(chart).getByTestId('chart-baseline')).toBeInTheDocument();
    return chart;
};

describe('Income vs Expense chart', () => {
    it('keeps the full chart structure and default currency scale for confirmed empty data', () => {
        render(<AnalyticsSection transactions={[]} dataAvailable />);

        const chart = expectChartStructure();
        expect(within(chart).queryAllByTestId('income-bar')).toHaveLength(0);
        expect(within(chart).queryAllByTestId('expense-bar')).toHaveLength(0);
        expect(within(chart).getByText('₹10,000')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('No matching transactions');
        expect(screen.getByLabelText('Analytics year')).toBeInTheDocument();
        expect(screen.getByLabelText('Analytics filter')).toBeInTheDocument();
    });

    it('plots actual monthly values with a data-driven axis and retains the flow filter', () => {
        render(
            <AnalyticsSection
                transactions={[
                    { type: 'Income', date: '2025-01-15', amount: '15000' },
                    { type: 'Expense', date: '2025-02-10', amount: '3000' },
                ]}
                dataAvailable
            />,
        );

        fireEvent.change(screen.getByLabelText('Analytics year'), { target: { value: '2025' } });
        const chart = expectChartStructure();
        expect(within(chart).getAllByTestId('income-bar')).toHaveLength(1);
        expect(within(chart).getAllByTestId('expense-bar')).toHaveLength(1);
        expect(within(chart).getByText('₹25,000')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Analytics filter'), { target: { value: 'Income' } });
        expect(within(chart).getAllByTestId('income-bar')).toHaveLength(1);
        expect(within(chart).queryAllByTestId('expense-bar')).toHaveLength(0);
    });

    it('keeps the axes visible while loading without drawing unavailable values', () => {
        render(<AnalyticsSection transactions={[]} dataAvailable={false} isLoading isFetching />);

        const chart = expectChartStructure();
        expect(screen.getByRole('status')).toHaveTextContent('Loading chart data');
        expect(within(chart).queryAllByTestId('income-bar')).toHaveLength(0);
        expect(within(chart).queryAllByTestId('expense-bar')).toHaveLength(0);
    });

    it('keeps the axes visible on API failure without presenting unavailable data as zero', () => {
        render(
            <AnalyticsSection
                transactions={[]}
                dataAvailable={false}
                error={new Error('Service unavailable')}
            />,
        );

        const chart = expectChartStructure();
        expect(screen.getByRole('alert')).toHaveTextContent('Service unavailable');
        expect(within(chart).queryAllByTestId('income-bar')).toHaveLength(0);
        expect(within(chart).queryAllByTestId('expense-bar')).toHaveLength(0);
    });

    it('retains previously loaded real bars and shows a refresh status after a background failure', () => {
        render(
            <AnalyticsSection
                transactions={[{ type: 'Income', date: '2025-01-15', amount: '15000' }]}
                dataAvailable
                error={new Error('Refresh failed')}
            />,
        );

        fireEvent.change(screen.getByLabelText('Analytics year'), { target: { value: '2025' } });
        const chart = expectChartStructure();
        expect(screen.getByRole('status')).toHaveTextContent('Showing the last available chart data');
        expect(within(chart).getAllByTestId('income-bar')).toHaveLength(1);
    });
});
