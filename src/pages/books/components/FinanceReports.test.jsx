import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import FinanceReports from './FinanceReports';
import { reconcileFinancialActivity } from '../../../lib/financialActivity';

const { csv, excel, pdf } = vi.hoisted(() => ({ csv: vi.fn(), excel: vi.fn(), pdf: vi.fn() }));
vi.mock('../reports/reportExportUtils', () => ({ exportReportCsv: csv, exportReportExcel: excel }));
vi.mock('../../../lib/pdfGenerator', () => ({ generateFinanceReportPdfBytes: pdf }));
vi.mock('../../../hooks/useProtectedPdfDownload', () => ({
    useProtectedPdfDownload: () => ({ requestPdfDownload: request => request.source(), downloadModalProps: { open: false } }),
}));

it('reports the selected year and month and exports the same confirmed rows and totals', () => {
    const income = reconcileFinancialActivity('income', [
        { id: 1, source: 'December salary', income_amount: '20,000', income_date: '2026-12-07' },
        { id: 2, source: 'Prior year salary', income_amount: 400, income_date: '2025-12-07' },
        { id: 3, source: 'January salary', income_amount: 1500, income_date: '2026-01-07' },
    ], []);
    const expenses = reconcileFinancialActivity('expense', [
        { id: 4, title: 'December rent', expense_amount: 13577, expense_date: '2026-12-07' },
    ], []);
    render(<FinanceReports transactions={[...income, ...expenses]} budget={3000} />);

    fireEvent.change(screen.getByLabelText('Report year'), { target: { value: '2026' } });
    fireEvent.change(screen.getByLabelText('Report month'), { target: { value: '12' } });
    expect(within(screen.getByRole('table')).getByText('December salary')).toBeInTheDocument();
    expect(screen.queryByText('Prior year salary')).not.toBeInTheDocument();
    expect(screen.getByText('Savings Summary').nextElementSibling).toHaveTextContent('₹6,423');

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
    const exportData = csv.mock.calls[0][0];
    expect(excel).toHaveBeenCalledExactlyOnceWith(exportData);
    expect(exportData.rows.map(row => row.title)).toEqual(['December salary', 'December rent']);
    expect(exportData.summaryItems.map(item => item.value)).toEqual(['₹20,000', '₹13,577', '₹6,423', '₹3,000']);
    expect(pdf).toHaveBeenCalledWith(expect.objectContaining({
        periodLabel: 'Dec 2026', totalIncome: 20000, totalExpense: 13577, netSavings: 6423, budget: 3000,
        transactions: expect.arrayContaining([
            expect.objectContaining({ title: 'December salary' }),
            expect.objectContaining({ title: 'December rent' }),
        ]),
    }));
    expect(pdf.mock.calls[0][0].transactions).toHaveLength(2);

    fireEvent.change(screen.getByLabelText('Report year'), { target: { value: '2025' } });
    expect(screen.getByText('Prior year salary')).toBeInTheDocument();
    expect(screen.queryByText('December rent')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Report year'), { target: { value: '2026' } });
    fireEvent.change(screen.getByLabelText('Report month'), { target: { value: '01' } });
    expect(screen.getByText('January salary')).toBeInTheDocument();
    expect(screen.queryByText('December salary')).not.toBeInTheDocument();
});
