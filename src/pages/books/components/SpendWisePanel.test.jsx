import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import {
    calculateWarrantyExpiryDate,
    computeProductMetrics,
    computeSpendWiseSummary,
    getCostCategoriesForProduct,
} from './spendWiseUtils';
import Expenses from '../../Expenses';
import Income from '../../Income';

vi.mock('../../../context', () => ({
    useAuth: () => ({ user: { id: 'u1', email: 'u1@cliks.in' } }),
    useCurrency: () => ({
        currency: { symbol: '₹', code: 'INR' },
        formatCurrency: (val) => `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`,
    }),
}));

const { getExpenses, getIncome, getProducts, createProduct, createCost } = vi.hoisted(() => ({
    getExpenses: vi.fn(),
    getIncome: vi.fn(),
    getProducts: vi.fn(),
    createProduct: vi.fn(),
    createCost: vi.fn(),
}));

vi.mock('../../../services', () => ({
    expensesService: {
        getExpenses,
        createExpense: vi.fn(),
        updateExpense: vi.fn(),
        deleteExpense: vi.fn(),
    },
    incomeService: {
        getIncome,
        createIncome: vi.fn(),
        updateIncome: vi.fn(),
        deleteIncome: vi.fn(),
    },
    transactionsService: {
        getTransactions: vi.fn().mockResolvedValue([]),
        createTransaction: vi.fn().mockResolvedValue({ id: 'tx-1' }),
        updateTransaction: vi.fn(),
        deleteTransaction: vi.fn(),
    },
    goalWalletService: {
        getWallets: vi.fn().mockResolvedValue([]),
        updateWallet: vi.fn(),
    },
    spendWiseService: {
        getProducts,
        createProduct,
        updateProduct: vi.fn(),
        deleteProduct: vi.fn(),
        createCost,
        updateCost: vi.fn(),
        deleteCost: vi.fn(),
    },
}));

const renderWithProviders = (ui) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <QueryClientProvider client={qc}>
            <MemoryRouter>{ui}</MemoryRouter>
        </QueryClientProvider>
    );
};

describe('spendWiseUtils', () => {
    it('calculates warranty expiry date and category-specific cost categories accurately', () => {
        expect(calculateWarrantyExpiryDate('2026-01-15', 2, 'years')).toBe('2028-01-15');
        expect(calculateWarrantyExpiryDate('2026-01-15', 6, 'months')).toBe('2026-07-15');
        expect(calculateWarrantyExpiryDate('2026-01-15', '', 'years')).toBe('');

        expect(getCostCategoriesForProduct('Bike')).toContain('Fuel');
        expect(getCostCategoriesForProduct('AC')).toContain('Electricity');
        expect(getCostCategoriesForProduct('Laptop')).toContain('Extended Warranty');
    });

    it('computes product purchase and additional expenses without Total Ownership Cost', () => {
        const products = [
            { id: 'p1', purchasePrice: 120000, costs: [{ amount: 3500 }, { amount: 1500 }] },
            { id: 'p2', purchasePrice: 45000, costs: [{ amount: 2000 }] },
        ];

        const m1 = computeProductMetrics(products[0]);
        expect(m1.purchasePrice).toBe(120000);
        expect(m1.totalAdditionalExpenses).toBe(5000);
        expect(m1.totalOwnershipCost).toBeUndefined();

        const summary = computeSpendWiseSummary(products);
        expect(summary.totalProducts).toBe(2);
        expect(summary.totalPurchaseValue).toBe(165000);
        expect(summary.totalAdditionalExpenses).toBe(7000);
        expect(summary.totalOwnershipCost).toBeUndefined();
    });
});

describe('Income & Expenses Relocated Tabs and SpendWise', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        getExpenses.mockResolvedValue([
            { id: 'e1', title: 'Internet', amount: 1200, category: 'Utilities', date: '2026-12-01', payment_mode: 'UPI' },
        ]);
        getIncome.mockResolvedValue([
            { id: 'i1', title: 'Consulting', amount: 15000, category: 'Freelance', date: '2026-12-01', payment_mode: 'UPI' },
        ]);
        getProducts.mockResolvedValue([
            {
                id: 'prod-1',
                name: 'Honda Activa',
                category: 'Bike',
                purchasePrice: 90000,
                purchaseDate: '2025-05-01',
                warrantyValue: 3,
                warrantyUnit: 'years',
                warrantyExpiryDate: '2028-05-01',
                costs: [
                    { id: 'c1', category: 'Fuel', amount: 1500, date: '2026-12-02', paymentMode: 'UPI', notes: 'Full tank' },
                ],
            },
        ]);
        createProduct.mockResolvedValue({ id: 'prod-2' });
        createCost.mockResolvedValue({ id: 'c2' });
    });

    it('renders Income segmented tabs and updates the page-level Add button label', async () => {
        renderWithProviders(<Income />);

        const incomeTab = await screen.findByRole('tab', { name: 'Income' });
        const fixedTab = screen.getByRole('tab', { name: 'Fixed Income' });
        const addlTab = screen.getByRole('tab', { name: 'Additional Income' });

        expect(incomeTab).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('button', { name: 'Add Income' })).toBeInTheDocument();

        fireEvent.click(fixedTab);
        expect(fixedTab).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('button', { name: 'Add Fixed Income' })).toBeInTheDocument();

        fireEvent.click(addlTab);
        expect(addlTab).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('button', { name: 'Add Additional Income' })).toBeInTheDocument();
    });

    it('renders Expenses 4 segmented tabs, dynamic Add buttons, and SpendWise without Total Ownership Cost', async () => {
        renderWithProviders(<Expenses />);

        const expensesTab = await screen.findByRole('tab', { name: 'Expenses' });
        const fixedExpTab = screen.getByRole('tab', { name: 'Fixed Expense' });
        const addlExpTab = screen.getByRole('tab', { name: 'Additional Expense' });
        const spendWiseTab = screen.getByRole('tab', { name: 'SpendWise' });

        expect(expensesTab).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('button', { name: 'Add Expense' })).toBeInTheDocument();

        fireEvent.click(fixedExpTab);
        expect(screen.getByRole('button', { name: 'Add Fixed Expense' })).toBeInTheDocument();

        fireEvent.click(addlExpTab);
        expect(screen.getByRole('button', { name: 'Add Additional Expense' })).toBeInTheDocument();

        fireEvent.click(spendWiseTab);
        expect(screen.getByRole('button', { name: 'Add SpendWise Product' })).toBeInTheDocument();

        expect(await screen.findByText('Honda Activa')).toBeInTheDocument();
        expect(screen.getByText('Total Products').nextSibling.textContent).toBe('1');
        expect(screen.getByText('Total Purchase Value').nextSibling.textContent).toBe('₹90,000');
        expect(screen.getByText('Total Additional Expenses').nextSibling.textContent).toBe('₹1,500');
        expect(screen.queryByText(/Total Ownership Cost/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/Total TCO/i)).not.toBeInTheDocument();

        // Add Cost flow
        fireEvent.click(screen.getByRole('button', { name: /Add Cost/i }));
        const costDialog = await screen.findByRole('dialog', { name: 'Add Product Cost' });
        fireEvent.change(within(costDialog).getByLabelText(/Amount/i), { target: { value: '800' } });
        fireEvent.click(within(costDialog).getByRole('button', { name: 'Save Cost' }));
        await waitFor(() => expect(createCost).toHaveBeenCalledWith('prod-1', expect.objectContaining({ category: 'Fuel', amount: 800 })));

        // View History modal also omits Total Ownership Cost
        fireEvent.click(screen.getByRole('button', { name: /View History/i }));
        const historyDialog = await screen.findByRole('dialog', { name: 'Honda Activa Cost History' });
        expect(within(historyDialog).getByText('Full tank')).toBeInTheDocument();
        expect(within(historyDialog).queryByText(/Total Ownership Cost/i)).not.toBeInTheDocument();

        // Top Expenses summary card remains unaffected
        expect(screen.getByText('Total Spend').nextSibling.textContent).toBe('₹1,200');
    });
});
