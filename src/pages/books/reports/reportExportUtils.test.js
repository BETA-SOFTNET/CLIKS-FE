import { expect, it, vi } from 'vitest';
import { exportReportExcel } from './reportExportUtils';

const { writeFile } = vi.hoisted(() => ({ writeFile: vi.fn() }));
vi.mock('xlsx', async (importOriginal) => ({ ...await importOriginal(), writeFile }));

it('loads the Excel exporter and builds a workbook with the selected rows and totals', async () => {
    const exported = await exportReportExcel({
        title: 'Finance Report',
        periodLabel: 'Dec 2026',
        columns: [{ label: 'Title', key: 'title' }, { label: 'Amount', key: 'amount' }],
        rows: [{ title: 'Salary', amount: 20000 }, { title: 'Rent', amount: 13577 }],
        summaryItems: [{ label: 'Savings', value: 6423 }],
    });

    expect(exported).toBe(true);
    expect(writeFile).toHaveBeenCalledOnce();
    const [workbook, filename] = writeFile.mock.calls[0];
    expect(filename).toBe('Finance_Report_Dec_2026.xlsx');
    expect(workbook.Sheets.Report.A5.v).toBe('Salary');
    expect(workbook.Sheets.Report.B5.v).toBe(20000);
    expect(workbook.Sheets.Report.A6.v).toBe('Rent');
    expect(workbook.Sheets.Report.B8.v).toBe(6423);
});
