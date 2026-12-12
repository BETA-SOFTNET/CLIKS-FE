import { CurrencyProvider } from '../../context/CurrencyContext';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    calculateLifeEventMetrics,
    calculateRemainingMonths,
    computeLifeEventsSummary,
} from './lifeEventCalculations';
import FinancialPlan from './FinancialPlan';

const {
    getLifeEvents,
    createLifeEvent,
    getPayments,
    getPeople,
    getWallets,
    getGoals,
    getAccounts,
    getExpenses,
} = vi.hoisted(() => ({
    getLifeEvents: vi.fn(),
    createLifeEvent: vi.fn(),
    getPayments: vi.fn(),
    getPeople: vi.fn(),
    getWallets: vi.fn(),
    getGoals: vi.fn(),
    getAccounts: vi.fn(),
    getExpenses: vi.fn(),
}));

vi.mock('../../services', () => ({
    plannedPaymentsService: {
        getPayments,
        createPayment: vi.fn(),
        markAsPaid: vi.fn(),
        deletePayment: vi.fn(),
    },
    peopleService: {
        getPeople,
    },
    lifeEventsService: {
        getLifeEvents,
        createLifeEvent,
        updateLifeEvent: vi.fn(),
        deleteLifeEvent: vi.fn(),
        createBudgetItem: vi.fn(),
        updateBudgetItem: vi.fn(),
        deleteBudgetItem: vi.fn(),
        createContribution: vi.fn(),
        updateContribution: vi.fn(),
        deleteContribution: vi.fn(),
        createEventPayment: vi.fn(),
    },
    goalWalletService: { getWallets },
    financePlusService: { getGoals },
    accountsService: { getAccounts },
    expensesService: { getExpenses },
}));

describe('lifeEventCalculations', () => {
    it('calculates remaining amount, progress percentage, monthly savings, and remaining budget accurately', () => {
        const now = new Date('2026-06-01T00:00:00Z');
        const m = calculateLifeEventMetrics({
            estimatedBudget: 600000,
            alreadySaved: 100000,
            contributions: [{ amount: 50000 }],
            budgetItems: [{ plannedAmount: 200000, actualSpent: 75000 }],
            targetDate: '2026-12-01',
            now,
        });

        expect(m.totalSaved).toBe(150000);
        expect(m.remainingAmount).toBe(450000);
        expect(m.savingsProgress).toBe(25);
        expect(m.remainingMonths).toBe(6);
        expect(m.requiredMonthlySavings).toBe(75000);
        expect(m.actualExpenses).toBe(75000);
        expect(m.remainingEventBudget).toBe(525000);
        expect(m.status).toBe('In Progress');
    });

    it('handles overdue events with remaining funding without dividing by zero and respects Completed status', () => {
        const now = new Date('2026-06-15T00:00:00Z');
        expect(calculateRemainingMonths('2026-05-01', now)).toBe(0);

        const overdue = calculateLifeEventMetrics({
            estimatedBudget: 100000,
            alreadySaved: 20000,
            targetDate: '2026-05-01',
            now,
        });
        expect(overdue.isOverdue).toBe(true);
        expect(overdue.requiredMonthlySavings).toBe(0);
        expect(overdue.remainingAmount).toBe(80000);
        expect(overdue.status).toBe('Overdue');

        const completed = calculateLifeEventMetrics({
            estimatedBudget: 100000,
            alreadySaved: 20000,
            targetDate: '2026-05-01',
            isCompleted: true,
            now,
        });
        expect(completed.status).toBe('Completed');

        const funded = calculateLifeEventMetrics({
            estimatedBudget: 100000,
            alreadySaved: 120000,
            targetDate: '2026-12-01',
            now,
        });
        expect(funded.remainingAmount).toBe(0);
        expect(funded.savingsProgress).toBe(100);
        expect(funded.status).toBe('Fully Funded');
    });

    it('computes dashboard summary totals without NaN or negative remaining amounts', () => {
        const summary = computeLifeEventsSummary([
            { estimatedBudget: 100000, alreadySaved: 40000, targetDate: '2027-01-01', isCompleted: false },
            { estimatedBudget: 50000, alreadySaved: 50000, targetDate: '2026-01-01', isCompleted: true },
        ]);
        expect(summary.upcomingEvents).toBe(1);
        expect(summary.totalPlannedBudget).toBe(150000);
        expect(summary.totalSaved).toBe(90000);
        expect(summary.remainingAmount).toBe(60000);
    });
});

describe('FinancialPlan Planner Tabs & Life Event Planner', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getPayments.mockResolvedValue([]);
        getPeople.mockResolvedValue([]);
        getLifeEvents.mockResolvedValue([]);
        createLifeEvent.mockResolvedValue({ id: 'le-1' });
        getWallets.mockResolvedValue([]);
        getGoals.mockResolvedValue([]);
        getAccounts.mockResolvedValue([]);
        getExpenses.mockResolvedValue([]);
    });

    it('renders Planner heading with Payment Planner active by default and switches to Life Event Planner', async () => {
        const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(
            <QueryClientProvider client={qc}>
                <CurrencyProvider><FinancialPlan /></CurrencyProvider>
            </QueryClientProvider>
        );

        expect(await screen.findByRole('heading', { name: 'Planner' })).toBeInTheDocument();
        const paymentTab = screen.getByRole('tab', { name: 'Payment Planner' });
        const lifeTab = screen.getByRole('tab', { name: 'Life Event Planner' });

        expect(paymentTab).toHaveAttribute('aria-selected', 'true');
        expect(lifeTab).toHaveAttribute('aria-selected', 'false');

        fireEvent.click(lifeTab);
        expect(lifeTab).toHaveAttribute('aria-selected', 'true');
        expect(await screen.findByRole('heading', { name: 'Life Event Planner' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Add Life Event/i }));
        const modal = await screen.findByRole('dialog', { name: 'Add Life Event' });
        fireEvent.change(within(modal).getByLabelText(/Event Name/i), { target: { value: 'Family Trip' } });
        fireEvent.change(within(modal).getByLabelText(/Event Category/i), { target: { value: 'Travel' } });
        fireEvent.change(within(modal).getByLabelText(/Target Date/i), { target: { value: '2027-05-01' } });
        fireEvent.change(within(modal).getByLabelText(/Estimated Budget/i), { target: { value: '120000' } });
        fireEvent.change(within(modal).getByLabelText(/Already Saved/i), { target: { value: '20000' } });

        fireEvent.click(within(modal).getByRole('button', { name: 'Save Life Event' }));
        await waitFor(() =>
            expect(createLifeEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: 'Family Trip',
                    category: 'Travel',
                    estimatedBudget: 120000,
                    alreadySaved: 20000,
                })
            )
        );
    });
});
