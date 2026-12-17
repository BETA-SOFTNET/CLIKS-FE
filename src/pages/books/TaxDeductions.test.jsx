import { CurrencyProvider } from '../../context/CurrencyContext';
import { selectAnnualTaxRecord } from './components/taxSavedRecordsUtils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TaxDeductions from './TaxDeductions';
import {
    calculateTaxFromState,
    getAssessmentYearLabel,
    getTaxSummaryFromRecord,
    parseTaxRecordToFormState,
    serializeTaxRecordPayload,
} from '../../lib/indianTaxCalculator';

const { getTaxRecords, saveTaxRecord, updateTaxRecord, deleteTaxRecord } = vi.hoisted(() => ({
    getTaxRecords: vi.fn(),
    saveTaxRecord: vi.fn(),
    updateTaxRecord: vi.fn(),
    deleteTaxRecord: vi.fn(),
}));

vi.mock('../../services', () => ({
    financePlusService: {
        getTaxRecords,
        saveTaxRecord,
        updateTaxRecord,
        deleteTaxRecord,
    },
}));

vi.mock('../../lib/pdfGenerator', () => ({
    generateTaxSummaryPdfBytes: vi.fn(async () => new Uint8Array([37, 80, 68, 70])),
    generateItr1PdfBytes: vi.fn(async () => new Uint8Array([37, 80, 68, 70])),
}));

function renderTaxPage() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    const page = render(
        <QueryClientProvider client={queryClient}>
            <CurrencyProvider><TaxDeductions /></CurrencyProvider>
        </QueryClientProvider>
    );
    return { ...page, queryClient };
}

describe('Tax & Deductions Calculation Engine', () => {
    it('does not treat gross annual income as estimated tax and computes refund when paid exceeds tax', () => {
        const calc = calculateTaxFromState({
            taxYear: '2024-25',
            state: {
                regime: 'new',
                gross_income: 100000,
                tds_paid: 5000,
                advance_tax: 0,
                self_assessment_tax: 0,
                epf: 0,
                esi: 10000,
                prof_tax: 0,
                tax_savings: 0,
            },
        });

        expect(calc.incomeBreakdown.totalGrossIncome).toBe(100000);
        expect(calc.totalTaxableIncome).toBe(25000); // 1,00,000 - 75,000 std deduction
        expect(calc.totalTaxLiability).toBe(0);
        expect(calc.paymentBreakdown.totalTaxPaid).toBe(5000);
        expect(calc.remainingTaxPayable).toBe(0);
        expect(calc.potentialRefund).toBe(5000);
    });

    it('applies EPF, Prof Tax, and 80C/80D only in Old Regime and never deducts ESI', () => {
        const baseState = {
            gross_income: 1500000,
            tds_paid: 20000,
            advance_tax: 10000,
            self_assessment_tax: 5000,
            epf: 100000,
            esi: 50000,
            prof_tax: 2500,
            tax_savings: 75000,
        };

        const newCalc = calculateTaxFromState({
            taxYear: '2025-26',
            state: { ...baseState, regime: 'new' },
        });
        expect(newCalc.exemptionBreakdown.standardDeduction).toBe(75000);
        expect(newCalc.deductionBreakdown.totalDeductions).toBe(0);
        expect(newCalc.totalTaxableIncome).toBe(1425000); // ESI not deducted

        const oldCalc = calculateTaxFromState({
            taxYear: '2025-26',
            state: { ...baseState, regime: 'old' },
        });
        expect(oldCalc.exemptionBreakdown.standardDeduction).toBe(50000);
        // 100k EPF (80C) + 2.5k Prof Tax + 75k Additional Savings = 177.5k; ESI (50k) excluded
        expect(oldCalc.deductionBreakdown.totalDeductions).toBe(177500);
        expect(oldCalc.totalTaxableIncome).toBe(1500000 - 50000 - 177500);
        expect(oldCalc.paymentBreakdown.totalTaxPaid).toBe(35000);
        expect(oldCalc.remainingTaxPayable).toBe(Math.max(0, oldCalc.totalTaxLiability - 35000));
        expect(oldCalc.potentialRefund).toBe(Math.max(0, 35000 - oldCalc.totalTaxLiability));
    });

    it('maps financial years to correct assessment years and round-trips saved records for Accounts page', () => {
        expect(getAssessmentYearLabel('2026-27')).toBe('AY 2027-28');
        expect(getAssessmentYearLabel('2025-26')).toBe('AY 2026-27');
        expect(getAssessmentYearLabel('2024-25')).toBe('AY 2025-26');
        expect(getAssessmentYearLabel('2023-24')).toBe('AY 2024-25');

        const state = {
            regime: 'new',
            gross_income: 1600000,
            tds_paid: 40000,
            advance_tax: 15000,
            self_assessment_tax: 5000,
            epf: 0,
            esi: 0,
            prof_tax: 0,
            tax_savings: 0,
        };
        const calc = calculateTaxFromState({ taxYear: '2025-26', state });
        const payload = serializeTaxRecordPayload({ taxYear: '2025-26', state, calculation: calc });
        const restored = parseTaxRecordToFormState(payload);
        const accountsSummary = getTaxSummaryFromRecord(payload);

        expect(restored.gross_income).toBe(1600000);
        expect(restored.self_assessment_tax).toBe(5000);
        expect(accountsSummary.estimated).toBe(calc.totalTaxLiability);
        expect(accountsSummary.paid).toBe(60000);
        expect(accountsSummary.remaining).toBe(calc.remainingTaxPayable);
        expect(accountsSummary.refund).toBe(calc.potentialRefund);
    });
});

describe('TaxDeductions Page', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(window, 'alert').mockImplementation(() => {});
        getTaxRecords.mockResolvedValue([]);
        saveTaxRecord.mockResolvedValue({ success: true });
        updateTaxRecord.mockResolvedValue({ success: true });
        deleteTaxRecord.mockResolvedValue({ success: true });
    });

    it('updates summary cards and Quick Calculator live on input changes and saves payload', async () => {
        const { queryClient } = renderTaxPage();
        queryClient.setQueryData(['finance-dashboard-enhanced'], {});
        queryClient.setQueryData(['books-dashboard-data'], {});

        fireEvent.change(screen.getByLabelText('Financial Year'), { target: { value: '2024-25' } });
        expect(screen.getByText('AY 2025-26')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText(/GROSS ANNUAL INCOME/i), { target: { value: '100000' } });
        fireEvent.change(screen.getByLabelText(/TDS ALREADY PAID/i), { target: { value: '5000' } });

        expect(screen.getByText('Estimated Tax').nextSibling.textContent).toBe('₹0');
        expect(screen.getByText('Total Paid').nextSibling.textContent).toBe('₹5,000');
        expect(screen.getByText('Due Amount').nextSibling.textContent).toBe('₹0');
        expect(screen.getByText('Potential Refund').nextSibling.textContent).toBe('₹5,000');
        expect(screen.getByText('Taxable Base').nextSibling.textContent).toBe('₹25,000');

        fireEvent.click(screen.getByRole('button', { name: 'Update Tax Records' }));
        await waitFor(() => expect(saveTaxRecord).toHaveBeenCalledTimes(1));
        expect(saveTaxRecord).toHaveBeenCalledWith(expect.objectContaining({
            tax_year: '2024-25',
            income_tax: 0,
            tds_paid: 5000,
        }));
        await waitFor(() => {
            expect(queryClient.getQueryState(['finance-dashboard-enhanced']).isInvalidated).toBe(true);
            expect(queryClient.getQueryState(['books-dashboard-data']).isInvalidated).toBe(true);
        });

    });

    it('renders saved Annual Tax Breakdown & Tax Compliance tabs, supports View Details, Edit, and Delete', async () => {
        const annualRecord = {
            id: 101,
            tax_year: '2024-25',
            income_tax: 0,
            tds_paid: 5000,
            epf: 20000,
            esi: 1000,
            prof_tax: 2400,
            advance_tax: 0,
            tax_savings: 50000,
            created_at: '2026-04-01T10:00:00Z',
            updated_at: '2026-04-05T10:00:00Z',
            notes: JSON.stringify({
                version: 2,
                recordType: 'annual_breakdown',
                regime: 'old',
                gross_income: 600000,
                self_assessment_tax: 0,
                standardDeduction: 50000,
                totalEligibleDeductions: 72400,
                taxableIncome: 477600,
                estimatedTax: 0,
                totalPaid: 5000,
                dueAmount: 0,
                potentialRefund: 5000,
            }),
        };

        const itr1Record = {
            id: 202,
            tax_year: '2024-25',
            income_tax: 15600,
            tds_paid: 10000,
            advance_tax: 2000,
            epf: 100000,
            tax_savings: 125000,
            created_at: '2026-04-02T10:00:00Z',
            notes: JSON.stringify({
                isItr1: true,
                recordType: 'itr1_compliance',
                regime: 'old',
                salary: '900000',
                houseRent: '0',
                houseTaxes: '0',
                houseInterest: '0',
                otherInterest: '15000',
                otherDividend: '0',
                exemptAgri: '0',
                sec80C: '100000',
                sec80D: '25000',
                sec80TTA: '0',
                sec80CCD: '0',
                tdsPaid: '10000',
                advanceTax: '2000',
                calculations: {
                    salaryStdDeduction: 50000,
                    netSalary: 850000,
                    grossTotalIncome: 865000,
                    totalDeductions: 125000,
                    taxableIncome: 740000,
                    baseTax: 15000,
                    rebate: 0,
                    surcharge: 0,
                    cess: 600,
                    totalTax: 15600,
                    totalPaid: 12000,
                    remainingPayable: 3600,
                    refund: 0,
                },
            }),
        };

        getTaxRecords.mockResolvedValue([annualRecord, itr1Record]);
        const { queryClient } = renderTaxPage();
        const dashboardKeys = [['finance-dashboard-enhanced'], ['books-dashboard-data']];
        dashboardKeys.forEach(queryKey => queryClient.setQueryData(queryKey, {}));


        expect(screen.queryByRole('heading', { name: 'Saved Tax Records' })).not.toBeInTheDocument();

        // Annual Tax Breakdown tab selected by default
        const annualTab = screen.getByRole('tab', { name: /Annual Tax Breakdown/i });
        const complianceTab = screen.getByRole('tab', { name: /Tax Compliance/i });
        expect(annualTab).toHaveAttribute('aria-selected', 'true');
        expect(complianceTab).toHaveAttribute('aria-selected', 'false');

        // Row renders under Annual Tax Breakdown
        await screen.findByText('₹6,00,000');

        // Clicking row opens View Details modal with all 5 grouped sections
        fireEvent.click(screen.getByText('₹6,00,000'));
        const detailsDialog = await screen.findByRole('dialog', { name: 'Annual Tax Breakdown Record Details' });
        expect(within(detailsDialog).getByText('General Information')).toBeInTheDocument();
        expect(within(detailsDialog).getByText('Income Details')).toBeInTheDocument();
        expect(within(detailsDialog).getByText('Tax Payments')).toBeInTheDocument();
        expect(within(detailsDialog).getByText('Deductions')).toBeInTheDocument();
        expect(within(detailsDialog).getByText('Tax Calculation Summary')).toBeInTheDocument();
        expect(within(detailsDialog).getByRole('button', { name: /Export CSV/i })).toBeInTheDocument();
        expect(within(detailsDialog).getByRole('button', { name: /Download PDF/i })).toBeInTheDocument();
        expect(within(detailsDialog).getByRole('button', { name: /Print/i })).toBeInTheDocument();

        fireEvent.click(within(detailsDialog).getByRole('button', { name: 'Close' }));
        expect(screen.queryByRole('dialog', { name: 'Annual Tax Breakdown Record Details' })).not.toBeInTheDocument();

        // Edit Annual record updates via updateTaxRecord without opening View Details modal
        fireEvent.click(screen.getByRole('button', { name: 'Edit FY 2024-25 record' }));
        expect(screen.queryByRole('dialog', { name: 'Annual Tax Breakdown Record Details' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Update Tax Records' }));
        await waitFor(() => expect(updateTaxRecord).toHaveBeenCalledWith(101, expect.objectContaining({ tax_year: '2024-25' })));
        await waitFor(() => {
            expect(getTaxRecords).toHaveBeenCalledTimes(2);
            dashboardKeys.forEach(queryKey => expect(queryClient.getQueryState(queryKey).isInvalidated).toBe(true));
        });
        dashboardKeys.forEach(queryKey => queryClient.setQueryData(queryKey, {}));


        // Switch to Tax Compliance tab
        fireEvent.click(complianceTab);
        expect(complianceTab).toHaveAttribute('aria-selected', 'true');
        await screen.findByText('₹9,15,000');

        // View ITR-1 Details modal
        fireEvent.click(screen.getByText('₹9,15,000'));
        const itrDialog = await screen.findByRole('dialog', { name: 'Tax Compliance Record Details' });
        expect(within(itrDialog).getByText('Income Details')).toBeInTheDocument();
        expect(within(itrDialog).getByText('VI-A Deductions')).toBeInTheDocument();
        expect(within(itrDialog).getByText('Credits & TDS')).toBeInTheDocument();
        expect(within(itrDialog).getByText('Summary Report')).toBeInTheDocument();
        fireEvent.click(within(itrDialog).getByRole('button', { name: 'Close' }));

        // Delete ITR-1 record via confirmation modal
        fireEvent.click(screen.getByRole('button', { name: 'Delete FY 2024-25 record' }));
        const confirmDialog = await screen.findByRole('dialog', { name: 'Confirm Delete Tax Record' });
        getTaxRecords.mockResolvedValue([annualRecord]);
        fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Delete Record' }));
        await waitFor(() => expect(deleteTaxRecord).toHaveBeenCalledWith(202));
        await waitFor(() => {
            expect(queryClient.getQueryData(['tax-records'])).toEqual([annualRecord]);
            dashboardKeys.forEach(queryKey => expect(queryClient.getQueryState(queryKey).isInvalidated).toBe(true));
        });

    });
});

it('selects one latest annual record for the year and includes native or legacy self-assessment payments', () => {
    const annual = {
        id: 1, tax_year: '2026-27', updated_at: '2026-06-01', income_tax: '1000',
        tds_paid: '500', advance_tax: '300', self_assessment_tax: '400',
        notes: JSON.stringify({ regime: 'old', self_assessment_tax: 600 }),
    };
    const records = [
        { ...annual, id: 2, updated_at: '2026-05-01' },
        { ...annual, id: 3, updated_at: '2026-07-01', record_type: 'itr1_compliance' },
        { ...annual, id: 4, tax_year: '2025-26' },
        annual,
    ];
    expect(selectAnnualTaxRecord(records, '2026-27')).toBe(annual);
    expect(selectAnnualTaxRecord(records, '2024-25')).toBeNull();
    expect(getTaxSummaryFromRecord(annual)).toMatchObject({
        regime: 'old', estimated: 1000, paid: 1200, remaining: 0, refund: 200,
    });
    expect(getTaxSummaryFromRecord({ ...annual, income_tax: '' })).toMatchObject({
        estimated: null, paid: 1200, remaining: null, refund: null,
    });
    expect(getTaxSummaryFromRecord({ ...annual, self_assessment_tax: undefined })).toMatchObject({
        paid: 1400, remaining: 0, refund: 400,
    });
});
