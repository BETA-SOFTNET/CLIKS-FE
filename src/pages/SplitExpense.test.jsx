import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import SplitExpense from './SplitExpense';

const { getSplits, getSummary } = vi.hoisted(() => ({
    getSplits: vi.fn(),
    getSummary: vi.fn(),
}));

vi.mock('../services/splitExpenseService', () => ({
    default: {
        getSplits,
        getSummary,
    },
    splitExpenseService: {
        getSplits,
        getSummary,
    },
}));

vi.mock('../context', () => ({
    useAuth: () => ({ user: { id: 'u1', email: 'you@cliks.app', name: 'You' } }),
    useCurrency: () => ({
        currency: { code: 'INR', symbol: '₹' },
        formatCurrency: (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`,
    }),
}));

vi.mock('../hooks/useProtectedPdfDownload', () => ({
    useProtectedPdfDownload: () => ({
        isOpen: false,
        openModal: vi.fn(),
        closeModal: vi.fn(),
        handleDownload: vi.fn(),
    }),
}));

function renderSplitExpense() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    return render(
        <MemoryRouter>
            <QueryClientProvider client={queryClient}>
                <SplitExpense />
            </QueryClientProvider>
        </MemoryRouter>,
    );
}

describe('SplitExpense – Details View & Edit Modal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        if (!HTMLDialogElement.prototype.showModal) {
            HTMLDialogElement.prototype.showModal = function () {
                this.setAttribute('open', '');
            };
        }
        if (!HTMLDialogElement.prototype.close) {
            HTMLDialogElement.prototype.close = function () {
                this.removeAttribute('open');
            };
        }

        getSummary.mockResolvedValue({});
        getSplits.mockResolvedValue([
            {
                id: 'split-1',
                title: 'Weekend Trip',
                user_id: 'u1',
                currencySymbol: '₹',
                participants: [
                    { name: 'You', email: 'you@cliks.app', role: 'admin', status: 'accepted', isAdmin: true },
                    { name: 'Alex', email: 'alex@cliks.app', role: 'editor', status: 'accepted', isAdmin: false },
                ],
                expenses: [
                    {
                        id: 'exp-1',
                        title: 'Dinner',
                        amount: 1000,
                        paidBy: 'You',
                        date: '2026-12-01',
                        splitType: 'equal',
                        shares: { You: 500, Alex: 500 },
                        attachment: '/uploads/123_receipt.pdf',
                        documentName: 'receipt.pdf',
                    },
                    {
                        id: 'exp-2',
                        title: 'Cab Ride',
                        amount: 600,
                        paidBy: 'Alex',
                        date: '2026-12-02',
                        splitType: 'custom',
                        shares: { You: 200, Alex: 400 },
                    },
                ],
            },
        ]);
    });

    it('expands and collapses logged expenses with object participants without React Error #31', async () => {
        renderSplitExpense();

        const tripCard = await screen.findByText('Weekend Trip');
        fireEvent.click(tripCard);

        const dinnerHeading = await screen.findByText('Dinner');
        expect(screen.getByText('receipt.pdf')).toBeInTheDocument();

        // Expand Dinner (equal split + attachment)
        fireEvent.click(dinnerHeading);

        expect(await screen.findByText('Individual Balances')).toBeInTheDocument();
        expect(screen.getByText('Share Allocations')).toBeInTheDocument();
        expect(screen.getAllByText('Alex').length).toBeGreaterThan(0);

        // Expand Cab Ride (custom shares, no attachment)
        fireEvent.click(screen.getByText('Cab Ride'));
        expect(screen.getAllByText('Share Allocations')).toHaveLength(2);

        // Collapse Dinner
        fireEvent.click(dinnerHeading);
        expect(screen.getAllByText('Share Allocations')).toHaveLength(1);
    });

    it('opens the Edit Expense modal with Cancel and Save Changes buttons', async () => {
        renderSplitExpense();

        const tripCard = await screen.findByText('Weekend Trip');
        fireEvent.click(tripCard);

        const editButtons = await screen.findAllByTitle('Edit Expense');
        fireEvent.click(editButtons[0]);

        expect(await screen.findByText('Edit Expense Item')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled();

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await waitFor(() => {
            expect(screen.queryByText('Edit Expense Item')).not.toBeInTheDocument();
        });
    });
});
