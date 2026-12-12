import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ALL_REPORTS } from './reportsCatalog';
import { buildReportOutput } from './reportDataBuilder';
import ReportDetailsModal from './ReportDetailsModal';

const fixtures = {
    incomes: [{ source: 'Client project', category: 'Consulting', amount: 1250, date: '2026-11-18' }],
    expenses: [{ title: 'Rent', category: 'Housing', amount: 400, date: '2026-11-16' }],
    accounts: [{ name: 'Savings account', balance: 2400 }],
    budgets: [{ category: 'Housing', amount: 500 }],
    goals: [{ title: 'Travel fund', target_amount: 2000, current_amount: 800 }],
    investments: [{ name: 'Index fund', type: 'Mutual Fund', amount_invested: 1200, current_value: 1350 }],
    peopleTransactions: [
        { person_name: 'Asha', type: 'lent', amount: 700, date: '2026-11-14' },
        { person_name: 'Jay', type: 'borrowed', amount: 900, date: '2026-11-15' },
    ],
    taxRecords: [{ tax_year: '2025-26', tds_paid: 100, notes: JSON.stringify({ gross_income: 150000, regime: 'new' }) }],
    transactions: [{ title: 'Client project', type: 'Income', amount: 1250, date: '2026-11-18' }],
    splits: [{ title: 'Team dinner', total_amount: 1200, collected_amount: 600, date: '2026-11-17' }],
    purchases: [{ merchant_name: 'Bookshop', invoice_number: 'INV-02', total_amount: 800, date: '2026-11-18' }],
    loyaltyWallet: { points_balance: 180, total_redeemed: 20, total_earned: 200 },
    renewals: [{ name: 'Library membership', amount: 600, expiry_date: '2099-12-01', status: 'Active' }],
    plannedPayments: [{ title: 'Internet', amount: 400, due_date: '2099-12-03', status: 'upcoming' }],
};

const renderReport = (report, props = {}) => {
    const onExportPdf = vi.fn();
    const onClose = vi.fn();
    const view = (values = {}) => <ReportDetailsModal report={report} currencySymbol="$"
        onClose={onClose} onExportPdf={onExportPdf} {...values} />;
    const rendered = render(view(props));
    return { ...rendered, onExportPdf, update: values => rendered.rerender(view(values)) };
};
const mode = label => fireEvent.click(screen.getByRole('button', { name: label }));

describe('Individual report views', () => {
    it.each(ALL_REPORTS.map(report => [report.title, report]))(
        'renders the %s chart and table in every supported view with empty and populated data',
        (_title, report) => {
            const { update } = renderReport(report);
            const getChart = () => screen.getByRole('region', { name: `${report.title} chart` });
            const getTable = () => screen.getByRole('table', { name: `${report.title} table` });
            const chart = getChart();
            const table = getTable();

            expect(chart.parentElement.parentElement).toHaveClass('reports-modal-body--split');
            expect(chart.parentElement.nextElementSibling).toContainElement(table);
            expect(within(table).getAllByRole('columnheader').length).toBeGreaterThan(0);
            expect(within(table).getByText('No records found for the selected period.')).toBeVisible();
            expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
            expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
            const supported = within(chart).getByRole('group', { name: 'Chart type' });
            expect(within(supported).getAllByRole('button').map(button => button.textContent.toLowerCase())).toEqual(
                expect.arrayContaining(report.supportedCharts),
            );

            mode('Tabular View');
            expect(getTable()).toBeVisible();
            expect(screen.queryByRole('region', { name: `${report.title} chart` })).not.toBeInTheDocument();
            mode('Integrated Graph View');
            expect(getChart()).toBeVisible();
            expect(screen.queryByRole('table')).not.toBeInTheDocument();

            const output = buildReportOutput({ reportId: report.id, datasets: fixtures, currencySymbol: '$' });
            expect(output.rows.length).toBeGreaterThan(0);
            update({ datasets: fixtures });
            expect(getChart()).toBeVisible();
            for (const chartType of report.supportedCharts) {
                fireEvent.click(within(chart).getByRole('button', { name: chartType[0].toUpperCase() + chartType.slice(1) }));
                if (chartType === 'pie') {
                    const hasPositiveSlice = output.chartData.some(item => Number(item.value) > 0);
                    expect(within(chart).getByRole('img', { name: hasPositiveSlice ? 'Pie chart' : 'Empty pie chart' })).toBeVisible();
                    if (hasPositiveSlice) expect(within(chart).getByRole('list', { name: 'Pie chart categories' })).toBeVisible();
                } else {
                    const image = within(chart).getByRole('img', { name: `${chartType[0].toUpperCase() + chartType.slice(1)} chart` });
                    expect(image.querySelectorAll(chartType === 'bar' ? 'rect' : 'circle').length).toBeGreaterThan(0);
                    if (report.chartCategoryLabel === 'Month') {
                        expect(image).toHaveTextContent('Jan');
                        expect(image).toHaveTextContent('Dec');
                        expect(image).not.toHaveTextContent('Month');
                        expect(image).not.toHaveTextContent(/20\d{2}/);
                    }
                }
            }
            mode('Dual Split View');
            expect(within(getTable()).getAllByRole('row')).toHaveLength(output.rows.length + 1);
            expect(screen.getByRole('button', { name: 'Export CSV' })).toBeEnabled();
            mode('Tabular View');
            expect(within(getTable()).getAllByRole('row')).toHaveLength(output.rows.length + 1);
        },
    );

    it('matches the Business monthly scale and marks unavailable zero baselines as visual placeholders', () => {
        const report = ALL_REPORTS.find(item => item.id === 'income-statement');
        const { update } = renderReport(report, { isLoading: true });
        const bar = screen.getByRole('img', { name: 'Bar chart' });
        const getMonthLabels = chart => [...chart.querySelectorAll('text')]
            .filter(node => node.querySelector('title'));
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        expect(bar).toHaveTextContent('Jan');
        expect(bar).toHaveTextContent('Dec');
        expect(getMonthLabels(bar).map(node => node.querySelector('title').textContent)).toEqual(months);
        expect(getMonthLabels(bar).every(node => Number(node.getAttribute('x')) <= 680)).toBe(true);
        expect(bar).not.toHaveTextContent('Month');
        expect(bar).not.toHaveTextContent('Amount');
        expect(bar).toHaveTextContent('$0');
        expect(bar).toHaveTextContent('$250');
        expect(bar).toHaveTextContent('$500');
        expect(bar).toHaveTextContent('$750');
        expect(bar).toHaveTextContent('$1,000');
        expect(bar.querySelectorAll('rect')).toHaveLength(0);
        expect(screen.getByRole('complementary', { name: 'About this chart' })).toHaveTextContent(report.chartDescription);

        fireEvent.click(screen.getByRole('button', { name: 'Line' }));
        const loadingLine = screen.getByRole('img', { name: 'Line chart' });
        expect(getMonthLabels(loadingLine).map(node => node.querySelector('title').textContent)).toEqual(months);
        expect(getMonthLabels(loadingLine).every(node => Number(node.getAttribute('x')) <= 675)).toBe(true);
        expect(loadingLine.querySelectorAll('circle, polyline')).toHaveLength(0);
        update({});
        const confirmedZeroLine = screen.getByRole('img', { name: 'Line chart' });
        expect(confirmedZeroLine.querySelectorAll('circle')).toHaveLength(12);
        expect(confirmedZeroLine.querySelector('polyline')).toBeInTheDocument();
        expect(confirmedZeroLine.querySelector('polyline').getAttribute('points').split(' ')).toHaveLength(12);
        expect(confirmedZeroLine.querySelector('circle')).toHaveAttribute('fill', '#FFFFFF');
        expect(confirmedZeroLine.querySelector('circle')).toHaveAttribute('stroke', '#1B6B3A');

        update({ errorMessages: ['Income'] });
        const unavailableLine = screen.getByRole('img', { name: 'Line chart' });
        expect(unavailableLine).toHaveAttribute('data-visual-placeholder', 'true');
        expect(unavailableLine.querySelectorAll('circle')).toHaveLength(12);
        expect(unavailableLine.querySelector('polyline').getAttribute('points').split(' ')).toHaveLength(12);
        expect(getMonthLabels(unavailableLine).map(node => node.querySelector('title').textContent)).toEqual(months);
        expect([...unavailableLine.querySelectorAll('circle')].every(circle =>
            circle.parentElement.querySelector('title').textContent.includes('visual placeholder'),
        )).toBe(true);
        expect(unavailableLine).toHaveTextContent('$1,000');
        expect(screen.getByRole('status'))
            .toHaveClass('personal-report-empty-chart--placeholder');
        expect(screen.getByRole('status')).toHaveTextContent('Visual placeholder only');
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to load report sources');
        expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
        expect(screen.queryByText('Total Income')).not.toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('From Date'), { target: { value: '2026-11-01' } });
        fireEvent.change(screen.getByLabelText('To Date'), { target: { value: '2026-12-31' } });
        const filteredUnavailableLine = screen.getByRole('img', { name: 'Line chart' });
        expect(getMonthLabels(filteredUnavailableLine).map(node => node.querySelector('title').textContent))
            .toEqual(['Nov', 'Dec']);
        expect(filteredUnavailableLine.querySelectorAll('circle')).toHaveLength(2);
        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

        fireEvent.click(screen.getByRole('button', { name: 'Bar' }));
        const unavailableBar = screen.getByRole('img', { name: 'Bar chart' });
        expect(unavailableBar).toHaveAttribute('data-visual-placeholder', 'true');
        expect(unavailableBar.querySelectorAll('rect')).toHaveLength(12);
        expect([...unavailableBar.querySelectorAll('rect')].every(rect => Number(rect.getAttribute('height')) === 3)).toBe(true);
        expect(getMonthLabels(unavailableBar).map(node => node.querySelector('title').textContent)).toEqual(months);

        update({ datasets: { incomes: [fixtures.incomes[0], { ...fixtures.incomes[0], date: '2026-12-01', amount: 2500 }] } });
        const loadedBar = screen.getByRole('img', { name: 'Bar chart' });
        expect(loadedBar).not.toHaveAttribute('data-visual-placeholder');
        const bars = loadedBar.querySelectorAll('rect');
        const november = bars[10];
        const december = bars[11];
        expect(bars).toHaveLength(12);
        expect(Number(december.getAttribute('height'))).toBeGreaterThan(Number(november.getAttribute('height')));
        expect(december.parentElement).toHaveTextContent('$2,500');
    });

    it('keeps the selected chart and period while records arrive, change, and disappear', () => {
        const report = ALL_REPORTS.find(item => item.id === 'income-statement');
        const { update, onExportPdf } = renderReport(report, { isLoading: true });
        const chart = screen.getByRole('region', { name: 'Income Statement chart' });
        const table = screen.getByRole('table', { name: 'Income Statement table' });
        const date = label => screen.getByLabelText(label);

        expect(within(table).getByText('Loading report data...')).toBeVisible();
        expect(within(chart).getByRole('img', { name: 'Bar chart' }).querySelectorAll('rect')).toHaveLength(0);
        fireEvent.change(date('From Date'), { target: { value: '2026-11-01' } });
        fireEvent.change(date('To Date'), { target: { value: '2026-12-31' } });
        fireEvent.click(within(chart).getByRole('button', { name: 'Line' }));
        const line = within(chart).getByRole('img', { name: 'Line chart' });
        expect(line).toHaveTextContent('Nov');
        expect(line).toHaveTextContent('Dec');
        expect(line).not.toHaveTextContent('2026');
        expect(line.querySelectorAll('circle, polyline')).toHaveLength(0);
        expect(line.querySelectorAll('line').length).toBeGreaterThan(1);

        fireEvent.click(within(chart).getByRole('button', { name: 'Pie' }));
        const ring = within(chart).getByRole('img', { name: 'Empty pie chart' });
        expect(ring.querySelector('circle')).toHaveAttribute('stroke', '#CBD5E1');
        expect(within(chart).queryByRole('list', { name: 'Pie chart categories' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
        expect(onExportPdf).not.toHaveBeenCalled();

        update({ datasets: fixtures });
        expect(within(chart).getByRole('button', { name: 'Pie' })).toHaveAttribute('aria-pressed', 'true');
        expect(within(chart).getByRole('img', { name: 'Pie chart' })).toBeVisible();
        expect(within(table).getByText('Client project')).toBeVisible();
        expect(within(table).getByText('$1,250')).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
        expect(onExportPdf).toHaveBeenCalledWith(expect.objectContaining({ rows: [expect.objectContaining({ source: 'Client project' })] }));

        update({ datasets: { incomes: [{ ...fixtures.incomes[0], amount: 2300 }] } });
        expect(within(table).getByText('$2,300')).toBeVisible();
        expect(within(chart).getByRole('list', { name: 'Pie chart categories' })).toHaveTextContent('$2,300');

        update({ datasets: fixtures, errorMessages: ['Income'] });
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to load report sources');
        expect(within(chart).queryByRole('alert')).not.toBeInTheDocument();
        expect(within(table).queryByText('Client project')).not.toBeInTheDocument();
        expect(screen.queryByText('$0')).not.toBeInTheDocument();
        expect(within(chart).getByRole('img', { name: 'Empty pie chart' })).toBeVisible();
        expect(within(table).getByText('Report data is unavailable.')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Export PDF' })).toBeDisabled();
    });
});
