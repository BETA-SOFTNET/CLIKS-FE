import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoanMap from './LoanMap';

const { loansService } = vi.hoisted(() => ({
    loansService: {
        getLoans: vi.fn(),
        getLoan: vi.fn(),
        createLoan: vi.fn(),
        updateLoan: vi.fn(),
        deleteLoan: vi.fn(),
        getRepayments: vi.fn(),
        createRepayment: vi.fn(),
        updateRepayment: vi.fn(),
        deleteRepayment: vi.fn(),
    },
}));

vi.mock('../../../context', () => ({ useCurrency: () => ({ currency: { symbol: '₹' } }) }));

vi.mock('../../../services', () => ({ loansService }));

const loanRecord = {
    id: 'loan-1',
    loan_name: 'Car Loan',
    loan_type: 'Car Loan',
    lender_name: 'Example Bank',
    original_amount: 1200,
    outstanding_principal: 1200,
    annual_interest_rate: 0,
    monthly_emi: 300,
    remaining_tenure_months: 4,
    loan_start_date: '2026-01-01',
    next_emi_due_date: '2027-01-01',
    reminders_enabled: true,
    reminder_days_before: 3,
    remaining_payable_charges: 0,
    notes: '',
    next_emi_status: 'upcoming',
};

function renderLoanMap() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, retryDelay: 0 } },
    });
    const result = render(
        <QueryClientProvider client={queryClient}>
            <LoanMap />
        </QueryClientProvider>,
    );
    return { ...result, queryClient };
}

describe('Loan Map', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        loansService.getLoans.mockResolvedValue([]);
        loansService.getLoan.mockResolvedValue(loanRecord);
        loansService.createLoan.mockResolvedValue(loanRecord);
        loansService.updateLoan.mockResolvedValue(loanRecord);
        loansService.deleteLoan.mockResolvedValue(null);
        loansService.getRepayments.mockResolvedValue([]);
        loansService.createRepayment.mockResolvedValue({});
        loansService.updateRepayment.mockResolvedValue({});
        loansService.deleteRepayment.mockResolvedValue(null);
    });

    it('shows a real empty state after the server confirms there are no loans', async () => {
        renderLoanMap();

        expect(await screen.findByText(/No loans yet/)).toBeInTheDocument();
        expect(screen.getByText('Total Outstanding Debt').parentElement.parentElement).toHaveTextContent('₹0');
        expect(screen.getByText('Total Monthly EMI').parentElement.parentElement).toHaveTextContent('₹0');
        expect(screen.getAllByText('Not calculated')).toHaveLength(2);
        expect(screen.getByText('Estimated remaining interest').nextElementSibling).toHaveTextContent(/^₹0$/);
        expect(screen.getByRole('spinbutton', { name: /additional monthly repayment/i })).toHaveValue(null);
        expect(screen.getByText('0')).toBeInTheDocument();
    });

    it('shows an API error rather than interpreting a failed request as an empty list', async () => {
        loansService.getLoans.mockRejectedValue(new Error('Loan API unavailable'));
        renderLoanMap();

        await waitFor(() => {
            expect(screen.getByText(/Unable to load Loan Map data: Loan API unavailable/)).toBeInTheDocument();
        }, { timeout: 3000 });
        expect(screen.queryByText(/No loans yet/)).not.toBeInTheDocument();
        expect(screen.getByText('Total Outstanding Debt').parentElement.parentElement).toHaveTextContent('₹0');
    });

    it('retains loaded debt and EMI totals when a refresh fails', async () => {
        loansService.getLoans.mockResolvedValue([loanRecord]);
        const { queryClient } = renderLoanMap();
        await screen.findByRole('heading', { name: 'Car Loan' });
        loansService.getLoans.mockRejectedValue(new Error('Loan API unavailable'));
        await act(() => queryClient.invalidateQueries({ queryKey: ['loan-map'] }));
        expect(await screen.findByText(/Could not refresh loan data/)).toBeInTheDocument();
        expect(screen.getByText('Total Outstanding Debt').parentElement.parentElement).toHaveTextContent('₹1,200');
        expect(screen.getByText('Total Monthly EMI').parentElement.parentElement).toHaveTextContent('₹300');
    });

    it('submits a validated loan to the server and renders the refreshed record', async () => {
        const savedLoan = { ...loanRecord, id: 'loan-new', loan_name: 'Sample Auto Loan' };
        loansService.createLoan.mockImplementation(async () => {
            loansService.getLoans.mockResolvedValue([savedLoan]);
            return savedLoan;
        });
        const { queryClient } = renderLoanMap();
        queryClient.setQueryData(['finance-dashboard-enhanced'], { netWorth: 5000 });
        queryClient.setQueryData(['books-dashboard-data'], {});
        fireEvent.click(await screen.findByRole('button', { name: /Add Loan/i }));

        fireEvent.change(screen.getByLabelText('Loan Name'), { target: { value: 'Sample Auto Loan' } });
        fireEvent.change(screen.getByLabelText('Loan Type'), { target: { value: 'Car Loan' } });
        fireEvent.change(screen.getByLabelText('Lender Name'), { target: { value: 'Example Bank' } });
        fireEvent.change(screen.getByLabelText('Original Loan Amount'), { target: { value: '1200' } });
        fireEvent.change(screen.getByLabelText('Current Outstanding Principal'), { target: { value: '1200' } });
        fireEvent.change(screen.getByLabelText('Annual Interest Rate (%)'), { target: { value: '0' } });
        fireEvent.change(screen.getByLabelText('Monthly EMI'), { target: { value: '300' } });
        fireEvent.change(screen.getByLabelText('Remaining Tenure (Months)'), { target: { value: '4' } });
        fireEvent.change(screen.getByLabelText('Loan Start Date'), { target: { value: '2026-01-01' } });
        fireEvent.change(screen.getByLabelText('Next EMI Due Date'), { target: { value: '2027-01-01' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save Loan' }));

        await waitFor(() => expect(loansService.createLoan.mock.calls[0]?.[0]).toEqual(expect.objectContaining({
            loan_name: 'Sample Auto Loan',
            loan_type: 'Car Loan',
            lender_name: 'Example Bank',
            original_amount: 1200,
            outstanding_principal: 1200,
            annual_interest_rate: 0,
            monthly_emi: 300,
        })));
        await waitFor(() => expect(queryClient.getQueryData(['loan-map'])).toEqual([savedLoan]));
        expect(await screen.findAllByText('Sample Auto Loan')).not.toHaveLength(0);
        expect(screen.getByText('Total Outstanding Debt').parentElement.parentElement).toHaveTextContent('1,200');
        expect(screen.getByRole('status')).toHaveTextContent('Loan saved successfully');
        expect(queryClient.getQueryState(['finance-dashboard-enhanced']).isInvalidated).toBe(true);
        expect(queryClient.getQueryState(['books-dashboard-data']).isInvalidated).toBe(true);
    });

    it('records principal and interest separately when adding an EMI repayment', async () => {
        loansService.getLoans.mockResolvedValue([loanRecord]);
        renderLoanMap();

        fireEvent.click(await screen.findByRole('button', { name: '+ Repayment' }));
        fireEvent.change(screen.getByLabelText('Payment Amount'), { target: { value: '100.01' } });
        fireEvent.change(screen.getByLabelText('Principal Amount'), { target: { value: '70' } });
        fireEvent.change(screen.getByLabelText('Interest Amount'), { target: { value: '30' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save Repayment' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Payment amount must equal principal, interest, and charges combined.',
        );
        expect(loansService.createRepayment).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText('Payment Amount'), { target: { value: '100' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save Repayment' }));
        await waitFor(() => expect(loansService.createRepayment).toHaveBeenCalledWith('loan-1', expect.objectContaining({
            payment_amount: 100,
            principal_amount: 70,
            interest_amount: 30,
            charges_amount: 0,
            payment_type: 'regular_emi',
        })));
        expect(loansService.createRepayment.mock.calls[0][1].idempotency_key).toBeTruthy();
    });

    it('places repayment entry above loan details when opened from the details view', async () => {
        loansService.getLoans.mockResolvedValue([loanRecord]);
        renderLoanMap();

        fireEvent.click(await screen.findByRole('button', { name: 'View Car Loan' }));
        fireEvent.click(await screen.findByRole('button', { name: '+ Add Repayment' }));

        const dialogs = screen.getAllByRole('dialog');
        expect(dialogs).toHaveLength(2);
        expect(within(dialogs[0]).getByRole('heading', { name: 'Car Loan Details' })).toBeInTheDocument();
        expect(within(dialogs[1]).getByRole('heading', { name: 'Add Repayment — Car Loan' })).toBeInTheDocument();
    });
});
