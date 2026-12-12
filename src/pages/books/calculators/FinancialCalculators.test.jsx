import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CALCULATOR_CATEGORIES, ALL_CALCULATORS } from './calculatorsCatalog';
import { runCalculator, buildLoanSchedule } from './calculatorEngine';
import FinancialCalculators from './FinancialCalculators';
import Dashboard from '../Dashboard';
import { MASTER_SHORTCUTS } from '../dashboardShortcuts';
import Sidebar from '../../../components/Sidebar';

const { requestPdfDownloadMock } = vi.hoisted(() => ({ requestPdfDownloadMock: vi.fn() }));

vi.mock('../../../context', async (importOriginal) => {
    const actual = await importOriginal().catch(() => ({}));
    return {
        ...actual,
        useCurrency: () => ({
            currency: 'INR',
            formatCurrency: (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`,
        }),
        useAuth: () => ({ user: { id: 'u1', name: 'Test User', email: 'test@example.com' } }),
    };
});

vi.mock('../../../hooks/useHorizontalTabScroll', () => ({
    useHorizontalTabScroll: () => ({
        containerRef: { current: null },
        registerTabRef: () => () => {},
    }),
}));

vi.mock('../../../hooks/useProtectedPdfDownload', () => ({
    useProtectedPdfDownload: () => ({
        requestPdfDownload: requestPdfDownloadMock,
        downloadModalProps: { isOpen: false, onClose: vi.fn(), onConfirm: vi.fn() },
    }),
}));

vi.mock('../../../services/api', () => ({
    default: {
        get: vi.fn().mockResolvedValue({ data: { data: {} } }),
        post: vi.fn().mockResolvedValue({ data: {} }),
    },
}));

describe('Financial Calculators Catalog & Engine', () => {
    it('contains exactly 44 calculators across 5 categories without Unique Financial Calculators', () => {
        const categoryTabs = CALCULATOR_CATEGORIES.filter((c) => c.id !== 'all');
        expect(categoryTabs).toHaveLength(5);
        expect(categoryTabs.some((c) => /unique/i.test(c.label))).toBe(false);
        expect(ALL_CALCULATORS).toHaveLength(44);

        const counts = ALL_CALCULATORS.reduce((acc, c) => {
            acc[c.category] = (acc[c.category] || 0) + 1;
            return acc;
        }, {});
        expect(counts).toEqual({
            loan_debt: 12,
            savings_investment: 13,
            tax_salary: 9,
            financial_planning: 3,
            daily_finance: 7,
        });
    });

    it('provides an empty result layout for every calculator without fabricated amounts', () => {
        for (const calculator of ALL_CALCULATORS) {
            const result = runCalculator(calculator.id, {}, { empty: true });
            expect(result.summaryMetrics.length, calculator.id).toBeGreaterThan(0);
            expect(result.validationError, calculator.id).toBeUndefined();
            for (const metric of result.summaryMetrics.filter(item => item.format !== 'text')) {
                expect(metric.value, `${calculator.id}: ${metric.label}`).toBe(0);
            }
            expect(result.chartData?.every(item => item.value === 0) ?? true, calculator.id).toBe(true);
            expect(result.scheduleRows?.length ?? 0, calculator.id).toBe(0);
        }
    });

    it('computes EMI accurately for standard and 0% interest cases', () => {
        const res = runCalculator('emi', { principal: 120000, rate: 12, tenure: 1, tenureUnit: 'years' });
        const emiMetric = res.summaryMetrics.find((m) => m.label === 'Monthly EMI');
        expect(Math.round(emiMetric.value)).toBe(10662);

        const zeroRes = runCalculator('emi', { principal: 120000, rate: 0, tenure: 12, tenureUnit: 'months' });
        const zeroEmi = zeroRes.summaryMetrics.find((m) => m.label === 'Monthly EMI');
        expect(Math.round(zeroEmi.value)).toBe(10000);
    });

    it('returns equivalent loan results for equivalent selected tenure units and rejects invalid tenure', () => {
        const years = runCalculator('emi', { principal: 120000, rate: 12, tenure: 5, tenureUnit: 'years' });
        const months = runCalculator('emi', { principal: 120000, rate: 12, tenure: 60, tenureUnit: 'months' });
        expect(years.summaryMetrics).toEqual(months.summaryMetrics);
        expect(years.scheduleRows).toEqual(months.scheduleRows);
        expect(years.breakdownRows[0][1]).toBe('5 years (60 months)');
        expect(months.breakdownRows[0][1]).toBe('60 months (5 years)');

        const invalid = runCalculator('loan-interest', { principal: 10000, rate: 12, tenure: -1, tenureUnit: 'months' });
        expect(invalid.validationError).toMatch(/valid loan tenure/i);
        expect(invalid.summaryMetrics).toHaveLength(0);
    });

    it('calculates credit card minimum payment and warns on a non-amortizing payment', () => {
        const result = runCalculator('credit-card-minimum-payment', {
            balance: 1000,
            annualRate: 24,
            minimumPaymentPct: 5,
            minimumPaymentAmount: 25,
        });
        expect(result.summaryMetrics.find((m) => m.label === 'Estimated Monthly Payment').value).toBeCloseTo(51, 2);
        expect(result.summaryMetrics.find((m) => m.label === 'Estimated Payoff Duration').value).toMatch(/months/);
        expect(result.warning).toBeUndefined();

        const nonAmortizing = runCalculator('credit-card-minimum-payment', {
            balance: 1000,
            annualRate: 36,
            minimumPaymentPct: 0,
            minimumPaymentAmount: 1,
        });
        expect(nonAmortizing.summaryMetrics.find((m) => m.label === 'Estimated Payoff Duration').value).toBe('Not amortizing');
        expect(nonAmortizing.warning).toMatch(/does not cover interest/i);
    });

    it('calculates credit utilization, loan charges, and flags invalid inputs', () => {
        const utilization = runCalculator('credit-card-utilization', { creditLimit: 10000, outstandingBalance: 2500 });
        expect(utilization.summaryMetrics.find((m) => m.label === 'Credit Utilization').value).toBe(25);
        expect(utilization.summaryMetrics.find((m) => m.label === 'Available Credit Limit').value).toBe(7500);

        const fee = runCalculator('loan-processing-fee', {
            loanAmount: 500000,
            feeType: 'percentage',
            feeValue: 2,
            taxPct: 18,
            otherCharges: 500,
            deductionMode: 'deducted',
        });
        expect(fee.summaryMetrics.find((m) => m.label === 'Processing Fee').value).toBe(10000);
        expect(fee.summaryMetrics.find((m) => m.label === 'Tax on Processing Fee').value).toBe(1800);
        expect(fee.summaryMetrics.find((m) => m.label === 'Net Loan Disbursement').value).toBe(487700);
        const fixedFee = runCalculator('loan-processing-fee', {
            loanAmount: 500000,
            feeType: 'fixed',
            feeValue: 2500,
            taxPct: 0,
            otherCharges: 0,
            deductionMode: 'separate',
        });
        expect(fixedFee.summaryMetrics.find((m) => m.label === 'Processing Fee').value).toBe(2500);
        expect(fixedFee.summaryMetrics.find((m) => m.label === 'Net Loan Disbursement').value).toBe(500000);

        const invalid = runCalculator('credit-card-utilization', { creditLimit: 0, outstandingBalance: 10 });
        expect(invalid.validationError).toMatch(/credit limit greater than zero/i);
        expect(runCalculator('loan-processing-fee', {
            loanAmount: 10000, feeType: 'percentage', feeValue: 101, taxPct: 18,
            otherCharges: 0, deductionMode: 'deducted',
        }).validationError).toMatch(/percentage must be/i);
    });

    it('calculates chit fund estimates without presenting them as guaranteed', () => {
        const result = runCalculator('chit-fund', {
            chitValue: 100000,
            durationMonths: 20,
            monthlyContribution: 5000,
            auctionDiscountPct: 10,
            foremanCommissionPct: 5,
            estimatedMonthlyDividend: 250,
        });
        expect(result.summaryMetrics.find((m) => m.label === 'Total Contribution').value).toBe(100000);
        expect(result.summaryMetrics.find((m) => m.label === 'Estimated Dividend').value).toBe(5000);
        expect(result.assumptions).toMatch(/not guaranteed/i);
        expect(runCalculator('chit-fund', {
            chitValue: 100000, durationMonths: 0, monthlyContribution: 5000,
            auctionDiscountPct: 10, foremanCommissionPct: 5, estimatedMonthlyDividend: 250,
        }).validationError).toBeTruthy();
    });

    it('calculates gold purchase estimates', () => {
        const gold = runCalculator('gold-purchase', {
            weightGrams: 10,
            pricePerGram: 6000,
            makingType: 'percentage',
            makingValue: 5,
            wastagePct: 2,
            gstPct: 3,
        });
        expect(gold.summaryMetrics.find((m) => m.label === 'Final Purchase Price').value).toBe(66126);
        const fixedMaking = runCalculator('gold-purchase', {
            weightGrams: 10, pricePerGram: 6000, makingType: 'fixed',
            makingValue: 1000, wastagePct: 0, gstPct: 0,
        });
        expect(fixedMaking.summaryMetrics.find((m) => m.label === 'Making Charges').value).toBe(1000);
        expect(runCalculator('gold-purchase', {
            weightGrams: -1, pricePerGram: 6000, makingType: 'fixed',
            makingValue: 1000, wastagePct: 0, gstPct: 0,
        }).validationError).toBeTruthy();
    });

    it('handles non-amortizing loan schedules safely without Infinity crashes', () => {
        const schedule = buildLoanSchedule(100000, 36, 12, 0);
        expect(schedule.nonAmortizing).toBe(false);

        const creditRes = runCalculator('credit-card-payoff', {
            balance: 100000,
            apr: 36,
            monthlyPayment: 1000,
        });
        const payoffMetric = creditRes.summaryMetrics.find((m) => m.label === 'Payoff Status');
        expect(payoffMetric.value).toBe('Insufficient Payment');
    });

    it('computes SIP, FD, Income Tax, Old vs New Regime, HRA, Gratuity, and Currency Converter', () => {
        const sip = runCalculator('sip', { monthly: 5000, rate: 12, years: 10 });
        expect(sip.summaryMetrics.find((m) => m.label === 'Estimated Maturity Value').value).toBeGreaterThan(1000000);

        const fd = runCalculator('fd', { principal: 100000, rate: 7, years: 5, compounding: 4 });
        expect(fd.summaryMetrics.find((m) => m.label === 'Maturity Amount (Guaranteed)').value).toBeGreaterThan(140000);

        const tax = runCalculator('income-tax', {
            taxYear: '2024-25',
            regime: 'new',
            grossIncome: 1000000,
            deductions: 0,
        });
        expect(tax.summaryMetrics.find((m) => m.label === 'Total Tax Liability').value).toBeGreaterThan(0);

        const regime = runCalculator('old-vs-new-regime', {
            taxYear: '2024-25',
            grossIncome: 1200000,
            deductions: 200000,
        });
        expect(regime.summaryMetrics.some((m) => m.label === 'Recommended Regime')).toBe(true);

        const hra = runCalculator('hra', {
            basicSalary: 600000,
            hraReceived: 240000,
            rentPaid: 180000,
            metro: 'metro',
        });
        expect(hra.summaryMetrics.find((m) => m.label === 'Exempt HRA (Sec 10(13A))').value).toBe(120000);

        const gratuity = runCalculator('gratuity', {
            basicDa: 50000,
            years: 10,
        });
        expect(Math.round(gratuity.summaryMetrics.find((m) => m.label === 'Estimated Gratuity').value)).toBe(288462);

        const fx = runCalculator('currency-converter', {
            amount: 100,
            fromCurrency: 'USD',
            toCurrency: 'INR',
            exchangeRate: 85,
        });
        expect(fx.summaryMetrics[0].value).toContain('8,500');
    });
});

describe('FinancialCalculators Page & Modal UI', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('filters by category and search, opens modal, and resets inputs', () => {
        render(
            <MemoryRouter>
                <FinancialCalculators />
            </MemoryRouter>
        );

        expect(screen.getByText('Financial Calculators')).toBeInTheDocument();
        const searchInput = screen.getByPlaceholderText('Search calculators...');
        fireEvent.change(searchInput, { target: { value: 'EMI Calculator' } });
        expect(screen.getByText('EMI Calculator')).toBeInTheDocument();
        expect(screen.queryByText('SIP Calculator')).not.toBeInTheDocument();

        fireEvent.change(searchInput, { target: { value: '' } });
        fireEvent.click(screen.getByRole('tab', { name: 'Tax & Salary' }));
        expect(screen.getByText('Income Tax Calculator')).toBeInTheDocument();
        expect(screen.queryByText('EMI Calculator')).not.toBeInTheDocument();

        fireEvent.click(screen.getByText('Income Tax Calculator'));
        expect(screen.getByRole('button', { name: /Reset/i })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
    });

    it('shows only the retained planning and daily calculators and excludes removed calculators from search', () => {
        render(<MemoryRouter><FinancialCalculators /></MemoryRouter>);

        fireEvent.click(screen.getByRole('tab', { name: 'Financial Planning' }));
        expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
            'Home Affordability Calculator',
            'Monthly Budget Calculator',
            'Net Worth Calculator',
        ]);

        fireEvent.click(screen.getByRole('tab', { name: 'Daily Finance' }));
        expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
            'Discount Calculator',
            'Percentage Calculator',
            'Fuel Cost Calculator',
            'Electricity Cost Calculator',
            'Currency Converter',
            'Price Comparison Calculator',
            'Gold Purchase Calculator',
        ]);

        fireEvent.click(screen.getByRole('tab', { name: 'All Calculators' }));
        const search = screen.getByPlaceholderText('Search calculators...');
        const removedNames = [
            'Retirement Calculator',
            'Inflation Calculator',
            'Emergency Fund Calculator',
            'Savings Goal Calculator',
            'Education Cost Calculator',
            'Marriage Budget Calculator',
            'Financial Freedom Calculator',
            'Rent vs Buy Calculator',
            'Subscription Cost Calculator',
            'Cost Per Use Calculator',
            'Payment Processing Fee Calculator',
            'Insurance Premium Calculator',
            'Refund Calculator',
        ];
        for (const name of removedNames) {
            expect(screen.queryByText(name, { exact: true })).not.toBeInTheDocument();
        }

        for (const name of removedNames) {
            fireEvent.change(search, { target: { value: name } });
            expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
        }
    });

    it('searches keywords and starts new calculator inputs empty', () => {
        render(
            <MemoryRouter>
                <FinancialCalculators />
            </MemoryRouter>
        );
        const searchInput = screen.getByPlaceholderText('Search calculators...');
        fireEvent.change(searchInput, { target: { value: 'foreman commission' } });
        fireEvent.click(screen.getByText('Chit Fund Calculator'));
        expect(screen.getByLabelText('Chit Value')).toHaveValue(null);
    });

    it('exports, prints, switches loan tenure units, and resets inputs', async () => {
        render(
            <MemoryRouter>
                <FinancialCalculators />
            </MemoryRouter>
        );
        fireEvent.change(screen.getByPlaceholderText('Search calculators...'), { target: { value: 'EMI Calculator' } });
        fireEvent.click(screen.getByText('EMI Calculator'));

        const principal = screen.getByLabelText('Loan Amount');
        const rate = screen.getByLabelText('Interest Rate (% p.a.)');
        const tenure = screen.getByLabelText('Loan Tenure value');
        const tenureUnit = screen.getByLabelText('Loan Tenure unit');
        fireEvent.change(principal, { target: { value: '120000' } });
        fireEvent.change(rate, { target: { value: '12' } });
        fireEvent.change(tenure, { target: { value: '5' } });
        fireEvent.change(tenureUnit, { target: { value: 'months' } });
        expect(tenure).toHaveValue(60);
        expect(screen.getByText('60 months (5 years)')).toBeInTheDocument();

        const originalCreateObjectURL = URL.createObjectURL;
        const originalRevokeObjectURL = URL.revokeObjectURL;
        Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:calculator-test') });
        Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
        const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        const printWindow = {
            document: { write: vi.fn(), close: vi.fn() },
            focus: vi.fn(),
            print: vi.fn(),
        };
        const openWindow = vi.spyOn(window, 'open').mockReturnValue(printWindow);

        fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
        expect(anchorClick).toHaveBeenCalled();
        expect(URL.createObjectURL).toHaveBeenCalled();
        const csvBlob = URL.createObjectURL.mock.calls[0][0];
        const csvText = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsText(csvBlob);
        });
        expect(csvText).toContain('Loan Tenure,60 months (5 years)');

        fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }));
        expect(requestPdfDownloadMock).toHaveBeenCalledOnce();
        const pdfBytes = await requestPdfDownloadMock.mock.calls[0][0].source();
        expect(pdfBytes.byteLength).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole('button', { name: /Print/i }));
        expect(openWindow).toHaveBeenCalled();
        expect(printWindow.document.write.mock.calls[0][0]).toContain('60 months (5 years)');
        expect(printWindow.print).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
        expect(principal).toHaveValue(null);
        expect(screen.getByText('Monthly EMI').nextElementSibling).toHaveTextContent(/^₹0$/);
        expect(screen.getByText('Visual Breakdown')).toBeVisible();
        expect(screen.getByText('No repayments to display.')).toBeVisible();
        expect(screen.getByRole('button', { name: /Export CSV/i })).toBeDisabled();
        expect(screen.getByRole('button', { name: /Download PDF/i })).toBeDisabled();
        expect(screen.getByRole('button', { name: /^Print$/i })).toBeDisabled();

        anchorClick.mockRestore();
        openWindow.mockRestore();
        if (originalCreateObjectURL) {
            Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: originalCreateObjectURL });
        } else {
            delete URL.createObjectURL;
        }
        if (originalRevokeObjectURL) {
            Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: originalRevokeObjectURL });
        } else {
            delete URL.revokeObjectURL;
        }
    });
});

describe('Books Dashboard Updates', () => {
    it('includes Financial Calculators shortcut and removes Personalized Bills & Splits', () => {
        expect(MASTER_SHORTCUTS.some((s) => s.path === '/books/financial-calculators')).toBe(true);

        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <Dashboard />
                </MemoryRouter>
            </QueryClientProvider>
        );

        expect(screen.getByText('Fund Segregation')).toBeInTheDocument();
        expect(screen.queryByText('Personalized Bills & Splits')).not.toBeInTheDocument();
    });
});

describe('Books Sidebar Financial Calculators Navigation', () => {
    it('renders Financial Calculators immediately below Report and marks it active on /books/financial-calculators', () => {
        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        render(
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/books/financial-calculators']}>
                    <Sidebar isOpen={true} onClose={vi.fn()} />
                </MemoryRouter>
            </QueryClientProvider>
        );

        const reportBtn = screen.getByRole('button', { name: /Report/i });
        const calcBtn = screen.getByRole('button', { name: /Financial Calculators/i });
        expect(reportBtn.nextElementSibling).toBe(calcBtn);
        expect(calcBtn.className).toContain('active');
    });
});
