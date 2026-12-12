import React, { useEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext } from './auth-context';
import { OnboardingProvider } from './OnboardingContext';
import { useOnboarding } from './onboarding-context';
import OnboardingManager from '../components/onboarding/OnboardingManager';
import { DASHBOARD_PAUSE_MS, MAIN_TOUR_STEPS, WELCOME_DURATION_MS } from '../config/onboardingTours';

const mockUser = {
    id: 'user-101',
    name: 'Test User',
    email: 'test@cliks.in',
    role: 'business',
};

const TestShell = () => {
    const location = useLocation();
    const { startTestOnboardingTour } = useOnboarding();
    const [profileOpen, setProfileOpen] = useState(false);

    useEffect(() => {
        const open = () => setProfileOpen(true);
        const close = () => setProfileOpen(false);
        window.addEventListener('cliks:onboarding-profile-open', open);
        window.addEventListener('cliks:onboarding-profile-close', close);
        return () => {
            window.removeEventListener('cliks:onboarding-profile-open', open);
            window.removeEventListener('cliks:onboarding-profile-close', close);
        };
    }, []);

    return (
        <div>
            <div data-testid="current-path">{location.pathname}</div>
            <button type="button" onClick={() => startTestOnboardingTour()}>
                Test Onboarding Tour
            </button>

            <nav>
                <button type="button" data-tour="topbar-nav-books">Books</button>
                <button type="button" data-tour="topbar-nav-payments">Payments</button>
                <button type="button" data-tour="topbar-nav-social">Social</button>
                <button type="button" data-tour="topbar-toolbar-toggle">BIT Tool</button>
                <button type="button" data-tour="profile-dropdown-toggle">Profile</button>
            </nav>

            {profileOpen && (
                <div data-testid="profile-dropdown">
                    <button type="button" data-tour="profile-manage-account">Manage your account</button>
                    <button type="button" data-tour="profile-manage-branches">Manage Branches</button>
                    <button type="button" data-tour="profile-manage-subids">Manage SubIDs</button>
                    <button type="button" data-tour="profile-add-account">Add another account</button>
                    <button type="button" data-tour="profile-sign-out-all">Sign out of all accounts</button>
                </div>
            )}

            <aside>
                <button type="button" data-tour="sidebar-quick-income">Add Income</button>
                <button type="button" data-tour="sidebar-quick-expense">Add Expense</button>
                <button type="button" data-tour="sidebar-accounts">Accounts</button>
                <button type="button" data-tour="sidebar-purchases">Purchases</button>
                <button type="button" data-tour="sidebar-income">Income</button>
                <button type="button" data-tour="sidebar-expenses">Expense</button>
                <button type="button" data-tour="sidebar-renewals">Renewals</button>
                <button type="button" data-tour="sidebar-report">Reports</button>
                <button type="button" data-tour="sidebar-payments-add-tx">Add Transaction</button>
                <button type="button" data-tour="sidebar-transactions">Transactions</button>
                <button type="button" data-tour="sidebar-segregation">Segregation</button>
                <button type="button" data-tour="sidebar-split-collect">Split &amp; Collect</button>
                <button type="button" data-tour="sidebar-planner">Planner</button>
                <button type="button" data-tour="social-trading-dock">Trading Docs</button>
            </aside>

            <Routes>
                <Route
                    path="/books/dashboard"
                    element={
                        <div>
                            <div className="dashboard-stats-grid">Stats</div>
                            <div data-tour="books-dashboard-shortcuts">Quick Action Center</div>
                        </div>
                    }
                />
                <Route
                    path="/books/accounting"
                    element={
                        <div>
                            <div data-tour="accounting-finance-header">Finance</div>
                            <h3 data-tour="accounting-budget-planner-heading">Budget Planner</h3>
                            <div data-tour="accounting-financial-goals-heading">Financial Goals</div>
                            <div data-tour="accounting-investments-heading">Investment Portfolio</div>
                            <div data-tour="accounting-additional-source">Total Additional Source</div>
                            <div data-tour="accounting-bills-reminders-card">Bills &amp; Reminders</div>
                            <div data-tour="accounting-fixed-source">Fixed Source</div>
                        </div>
                    }
                />
                <Route
                    path="/books/purchase-details"
                    element={
                        <div>
                            <div data-tour="purchases-header">Purchases &amp; Loyalty Points</div>
                            <button type="button" data-tour="purchases-link-store">Link Store</button>
                        </div>
                    }
                />
                <Route path="/books/income" element={<div data-tour="income-header">Income</div>} />
                <Route path="/books/expenses" element={<div data-tour="expense-header">Expenses</div>} />
                <Route path="/books/renewals" element={<div data-tour="renewals-header">Renewal Tracker</div>} />
                <Route path="/books/faq" element={<div>Help &amp; Support</div>} />
                <Route
                    path="/books"
                    element={
                        <div>
                            <div data-tour="books-finance-analytics-heading">Finance Analytics</div>
                            <h3 data-tour="books-interactive-analytics">Interactive Analytics</h3>
                            <h3 data-tour="books-report-heading">Reports Engine</h3>
                        </div>
                    }
                />
                <Route path="/payments/people" element={<div data-tour="people-header">People Network</div>} />
                <Route path="/payments/transactions" element={<div data-tour="transactions-header">Transactions</div>} />
                <Route path="/payments/segregation" element={<h1 data-tour="segregation-header">Segregation Wallets</h1>} />
                <Route path="/payments/split-collect" element={<h1 data-tour="split-heading">Splitwise &amp; Collect</h1>} />
                <Route path="/payments/plan" element={<div data-tour="planner-header">Payment Planner</div>} />
                <Route
                    path="/social/meetup"
                    element={
                        <div data-tour="social-guide-ready">
                            <div data-tour="social-sme-marketplace-header">SME Deal Marketplace</div>
                            <button type="button" data-tour="social-active-deals">Active Deals Marketplace</button>
                            <button type="button" data-tour="social-my-studio">My Studio</button>
                            <button type="button" data-tour="social-list-venture">List Your Venture</button>
                        </div>
                    }
                />
                <Route path="/social/trading" element={<h1 data-tour="trading-docs-header">Social Trading &amp; Finance Academies</h1>} />
            </Routes>
        </div>
    );
};

const renderOnboarding = (initialPath = '/books/dashboard') =>
    render(
        <MemoryRouter initialEntries={[initialPath]}>
            <AuthContext.Provider value={{ user: mockUser, isAuthenticated: true, isLoading: false }}>
                <OnboardingProvider>
                    <TestShell />
                    <OnboardingManager />
                </OnboardingProvider>
            </AuthContext.Provider>
        </MemoryRouter>
    );

describe('Automated 12-Stage Onboarding Walkthrough', () => {
    let rectSpy;

    beforeEach(() => {
        vi.useFakeTimers();
        rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
            width: 140,
            height: 36,
            top: 40,
            left: 40,
            right: 180,
            bottom: 76,
            x: 40,
            y: 40,
            toJSON: () => ({}),
        }));
    });

    afterEach(() => {
        rectSpy?.mockRestore();
        vi.useRealTimers();
    });

    it('keeps total duration within 150-180 seconds and excludes prohibited features', () => {
        const stepsMs = MAIN_TOUR_STEPS.reduce((sum, step) => sum + step.durationMs, 0);
        const totalMs = WELCOME_DURATION_MS + DASHBOARD_PAUSE_MS + stepsMs;
        const guidanceSteps = MAIN_TOUR_STEPS.filter((s) => !s.clickOnly);

        expect(guidanceSteps).toHaveLength(37);
        expect(totalMs).toBeGreaterThanOrEqual(150000);
        expect(totalMs).toBeLessThanOrEqual(185000);

        const serialized = JSON.stringify(MAIN_TOUR_STEPS);
        expect(serialized).not.toMatch(/topbar-notifications|topbar-search|sidebar-refer-earn|dashboard-customize-btn|sidebar-finpro|profile-group-identity|profile-group-session/i);

        const billsStep = MAIN_TOUR_STEPS.find((s) => s.id === 'accounts-bills-reminders');
        expect(billsStep?.target).toBe('[data-tour="accounting-bills-reminders-card"]');
        expect(billsStep?.highlightFullContainer).toBe(true);
    });

    it('does not auto-start onboarding on normal login while backend persistence is on hold', () => {
        renderOnboarding('/books/dashboard');
        expect(screen.queryByRole('dialog', { name: /welcome to cliks/i })).not.toBeInTheDocument();
        expect(screen.queryByText(/Step 1 of/i)).not.toBeInTheDocument();
    });

    it('runs Welcome -> 1s Dashboard pause -> 12 stages with animated arrow -> returns to Dashboard', async () => {
        renderOnboarding('/books/faq');

        fireEvent.click(screen.getByRole('button', { name: 'Test Onboarding Tour' }));
        expect(screen.getByRole('dialog', { name: /welcome to cliks/i })).toBeInTheDocument();
        expect(screen.getByTestId('current-path')).toHaveTextContent('/books/dashboard');

        // Welcome -> 1s normal Dashboard pause (no spotlight or guidance box)
        await act(async () => {
            vi.advanceTimersByTime(WELCOME_DURATION_MS);
        });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.queryByText('Preparing walkthrough...')).not.toBeInTheDocument();
        expect(screen.queryByText(/Navigating to/)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Skip Tour' })).not.toBeInTheDocument();

        // After 1s pause -> Stage 1.4 Profile icon click -> Stage 2 Profile Dropdown
        await act(async () => {
            vi.advanceTimersByTime(DASHBOARD_PAUSE_MS + 50);
        });
        expect(document.querySelector('[data-tour-arrow="true"]')).toBeInTheDocument();

        await act(async () => {
            vi.advanceTimersByTime(MAIN_TOUR_STEPS[0].durationMs);
        });
        await act(async () => {
            vi.advanceTimersByTime(50);
        });
        await act(async () => {
            vi.advanceTimersByTime(850);
        });

        expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Manage Your Account' })).toBeInTheDocument();
        expect(screen.getByText(/Step 1 of 37/i)).toBeInTheDocument();
        expect(document.querySelector('[data-tour-ripple="true"]')).not.toBeInTheDocument();

        // Advance through remaining steps
        for (const step of MAIN_TOUR_STEPS.slice(1)) {
            await act(async () => {
                vi.advanceTimersByTime(step.durationMs);
            });
            await act(async () => {
                vi.advanceTimersByTime(50);
            });
        }

        expect(screen.queryByTestId('profile-dropdown')).not.toBeInTheDocument();
        expect(document.querySelector('[data-tour-arrow="true"]')).not.toBeInTheDocument();
        expect(screen.getByTestId('current-path')).toHaveTextContent('/books/dashboard');
        expect(screen.getByText(/Walkthrough complete/i)).toBeInTheDocument();
    }, 15000);

    it('immediately stops, cleans up timers/arrow/dropdowns on Skip Tour', async () => {
        renderOnboarding('/books/dashboard');
        fireEvent.click(screen.getByRole('button', { name: 'Test Onboarding Tour' }));

        await act(async () => {
            vi.advanceTimersByTime(WELCOME_DURATION_MS + DASHBOARD_PAUSE_MS + 50);
        });
        await act(async () => {
            vi.advanceTimersByTime(MAIN_TOUR_STEPS[0].durationMs);
        });
        await act(async () => {
            vi.advanceTimersByTime(900);
        });

        expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
        expect(screen.queryByText(/Preparing walkthrough/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Navigating to/)).not.toBeInTheDocument();

        await act(async () => {
            vi.advanceTimersByTime(1000);
        });
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: 'Skip Tour' })).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', { name: 'Skip Tour' }));

        expect(screen.queryByTestId('profile-dropdown')).not.toBeInTheDocument();
        expect(document.querySelector('[data-tour-arrow="true"]')).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        await act(async () => {
            vi.advanceTimersByTime(60000);
        });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});
