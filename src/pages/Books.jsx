import { reconcileFinancialActivity } from '../lib/financialActivity';
import { extractBookEntries } from '../lib/bookEntry';
import React, { useState, useEffect, useMemo } from 'react';
import {
    BarChart3,
    TrendingUp,
    TrendingDown,
    PiggyBank,
    ArrowRight,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import '../App.css';
import FinanceReports from './books/components/FinanceReports';
import FinanceAnalytics from './books/components/FinanceAnalytics';
import { useAuth, useCurrency } from '../context';
import {
    incomeService,
    expensesService,
    accountsService,
    budgetsService,
    savingsService,
    investmentsService,
    debtsService,
    peopleService,
    transactionsService,
    splitExpenseService,
    customerLoyaltyService,
    purchasesService,
    renewalService,
    plannedPaymentsService,
    financePlusService,
    homeService,
} from '../services';
import DownloadDocumentModal from '../components/common/DownloadDocumentModal';
import { useProtectedPdfDownload } from '../hooks/useProtectedPdfDownload';
import { generateTabularReportPdfBytes } from '../lib/pdfGenerator';
import { useHorizontalTabScroll } from '../hooks/useHorizontalTabScroll';
import { REPORT_CATEGORIES, ALL_REPORTS } from './books/reports/reportsCatalog';
import { computeTopSummary, formatCurrency } from './books/reports/reportDataBuilder';
import ReportDetailsModal from './books/reports/ReportDetailsModal';

const EMPTY_ENTRIES = Object.freeze([]);

const normalizeArray = (res, key) => {
    if (Array.isArray(res)) return res;
    if (key && Array.isArray(res?.[key])) return res[key];
    if (Array.isArray(res?.data)) return res.data;
    if (key && Array.isArray(res?.data?.[key])) return res.data[key];
    return [];
};

const Books = () => {
    const { user, isSwitchingAccount } = useAuth();
    const uid = user?.id ?? user?.email ?? 'guest';
    const enabled = !!uid && uid !== 'guest' && !isSwitchingAccount;

    const { requestPdfDownload, downloadModalProps } = useProtectedPdfDownload();
    const [activeCategory, setActiveCategory] = useState('all');
    const { containerRef: tabsBarRef, registerTabRef } = useHorizontalTabScroll(activeCategory);
    const [selectedReport, setSelectedReport] = useState(null);

    const { currency: { symbol: currencySymbol } } = useCurrency();

    // Core summary queries (Income & Expenses)
    const incomeQuery = useQuery({
        queryKey: ['income'],
        queryFn: () => incomeService.getIncome(),
        enabled,
    });
    const expensesQuery = useQuery({
        queryKey: ['expenses'],
        queryFn: () => expensesService.getExpenses(),
        enabled,
    });

    // Supporting module queries for the 24 reports
    const homeQuery = useQuery({
        queryKey: ['finance-dashboard-enhanced'],
        queryFn: () => homeService.getHomeStats(),
        enabled,
    });
    const accountsQuery = useQuery({
        queryKey: ['accounts'],
        queryFn: () => accountsService.getAccounts(),
        enabled,
    });
    const budgetsQuery = useQuery({
        queryKey: ['budgets'],
        queryFn: () => budgetsService.getBudgets(),
        enabled,
    });
    const savingsQuery = useQuery({
        queryKey: ['savings'],
        queryFn: () => savingsService.getSavings(),
        enabled,
    });
    const goalsQuery = useQuery({
        queryKey: ['finance-goals'],
        queryFn: () => financePlusService.getGoals(),
        enabled,
    });
    const investmentsQuery = useQuery({
        queryKey: ['investments'],
        queryFn: () => investmentsService.getInvestments(),
        enabled,
    });
    const propertiesQuery = useQuery({
        queryKey: ['property-records'],
        queryFn: () => financePlusService.getPropertyRecords(),
        enabled,
    });
    const debtsQuery = useQuery({
        queryKey: ['debts'],
        queryFn: () => debtsService.getDebts(),
        enabled,
    });
    const peopleTxQuery = useQuery({
        queryKey: ['people-transactions'],
        queryFn: () => peopleService.getAllTransactions(),
        enabled,
    });
    const taxQuery = useQuery({
        queryKey: ['tax-records'],
        queryFn: () => financePlusService.getTaxRecords(),
        enabled,
    });
    const transactionsQuery = useQuery({
        queryKey: ['transactions'],
        queryFn: () => transactionsService.getTransactions(),
        enabled,
    });
    const splitsQuery = useQuery({
        queryKey: ['split-expenses'],
        queryFn: () => splitExpenseService.getSplits(),
        enabled,
    });
    const purchasesQuery = useQuery({
        queryKey: ['customer-purchases'],
        queryFn: async () => {
            const [history, direct] = await Promise.allSettled([
                customerLoyaltyService.getPurchaseHistory(),
                purchasesService.getPurchases(),
            ]);
            if (history.status === 'rejected' && direct.status === 'rejected') {
                throw new Error('Could not load purchases from either source.');
            }
            const a = normalizeArray(history.value, 'purchases');
            const b = normalizeArray(direct.value, 'purchases');
            const seen = new Set();
            return [...a, ...b].filter((item) => {
                const key = item.invoice_number || item.purchase_number || item.id;
                if (!key) return true;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
        },
        enabled,
    });
    const loyaltyWalletQuery = useQuery({
        queryKey: ['loyalty-wallet'],
        queryFn: () => customerLoyaltyService.getLoyaltyWallet(),
        enabled,
    });
    const loyaltyMerchantsQuery = useQuery({
        queryKey: ['loyalty-merchants'],
        queryFn: () => customerLoyaltyService.getMerchants(),
        enabled,
    });
    const loyaltyStatsQuery = useQuery({
        queryKey: ['loyalty-stats'],
        queryFn: () => customerLoyaltyService.getLoyaltyStats(),
        enabled,
    });
    const renewalsQuery = useQuery({
        queryKey: ['renewals', uid],
        queryFn: () => renewalService.getRenewals(uid),
        enabled,
    });
    const plannedPaymentsQuery = useQuery({
        queryKey: ['planned-payments'],
        queryFn: () => plannedPaymentsService.getPayments(),
        enabled,
    });

    useEffect(() => {
        const handleRefresh = () => renewalsQuery.refetch();
        window.addEventListener('renewals-updated', handleRefresh);
        return () => window.removeEventListener('renewals-updated', handleRefresh);
    }, [renewalsQuery]);

    const incomeActivity = useMemo(() => !enabled ? undefined : reconcileFinancialActivity(
        'income', incomeQuery.data === undefined ? undefined : extractBookEntries(incomeQuery.data, 'income'),
        transactionsQuery.data,
    ), [enabled, incomeQuery.data, transactionsQuery.data]);
    const expenseActivity = useMemo(() => !enabled ? undefined : reconcileFinancialActivity(
        'expense', expensesQuery.data === undefined ? undefined : extractBookEntries(expensesQuery.data, 'expense'),
        transactionsQuery.data,
    ), [enabled, expensesQuery.data, transactionsQuery.data]);
    const incomes = incomeActivity ?? EMPTY_ENTRIES;
    const expenses = expenseActivity ?? EMPTY_ENTRIES;

    const { totalIncome, totalExpenses, netSavings } = computeTopSummary(incomes, expenses);
    const allTransactions = useMemo(() => [...(incomeActivity ?? []), ...(expenseActivity ?? [])]
        .sort((left, right) => right.date.localeCompare(left.date)), [incomeActivity, expenseActivity]);
    const budget = homeQuery.data?.globalBudget ?? homeQuery.data?.global_budget ?? null;

    const summaryLoading = incomeQuery.isLoading || expensesQuery.isLoading;

    const datasets = useMemo(() => ({
        incomes,
        expenses,
        accounts: normalizeArray(accountsQuery.data, 'accounts'),
        budgets: normalizeArray(budgetsQuery.data, 'budgets'),
        savings: normalizeArray(savingsQuery.data, 'savings'),
        goals: normalizeArray(goalsQuery.data, 'goals'),
        investments: normalizeArray(investmentsQuery.data, 'investments'),
        properties: normalizeArray(propertiesQuery.data, 'properties'),
        debts: normalizeArray(debtsQuery.data, 'debts'),
        peopleTransactions: normalizeArray(peopleTxQuery.data, 'transactions'),
        taxRecords: normalizeArray(taxQuery.data, 'records'),
        transactions: normalizeArray(transactionsQuery.data, 'transactions'),
        splits: normalizeArray(splitsQuery.data, 'splits'),
        purchases: normalizeArray(purchasesQuery.data, 'purchases'),
        loyaltyWallet: loyaltyWalletQuery.data || {},
        loyaltyMerchants: normalizeArray(loyaltyMerchantsQuery.data, 'merchants'),
        loyaltyStats: loyaltyStatsQuery.data || {},
        renewals: normalizeArray(renewalsQuery.data, 'renewals'),
        plannedPayments: normalizeArray(plannedPaymentsQuery.data, 'payments'),
        globalBudget: budget,
    }), [
        incomes,
        expenses,
        accountsQuery.data,
        budgetsQuery.data,
        savingsQuery.data,
        goalsQuery.data,
        investmentsQuery.data,
        propertiesQuery.data,
        debtsQuery.data,
        peopleTxQuery.data,
        taxQuery.data,
        transactionsQuery.data,
        splitsQuery.data,
        purchasesQuery.data,
        loyaltyWalletQuery.data,
        loyaltyMerchantsQuery.data,
        loyaltyStatsQuery.data,
        renewalsQuery.data,
        plannedPaymentsQuery.data,
        budget,
    ]);

    const incomeSource = ['Income', incomeQuery];
    const expenseSource = ['Expenses', expensesQuery];
    const transactionSource = ['Transactions', transactionsQuery];
    const accountSource = ['Accounts', accountsQuery];
    const investmentSource = ['Investments', investmentsQuery];
    const debtSource = ['Debts', debtsQuery];
    const lendingSource = ['People Transactions', peopleTxQuery];
    const taxSource = ['Tax Records', taxQuery];
    const renewalSource = ['Renewals', renewalsQuery];
    const activeReportSources = {
        'income-statement': [incomeSource, transactionSource],
        'expense-statement': [expenseSource, transactionSource],
        'income-vs-expense': [incomeSource, expenseSource, transactionSource],
        'category-expenses': [expenseSource, transactionSource],
        'income-source-analysis': [incomeSource, transactionSource],
        'account-balance': [accountSource],
        'budget-vs-actual': [['Budgets', budgetsQuery], ['Monthly Budget', homeQuery], expenseSource, transactionSource],
        'savings-report': [incomeSource, expenseSource, transactionSource, ['Savings', savingsQuery]],
        'financial-goals': [['Goals', goalsQuery]],
        'net-worth': [accountSource, investmentSource, ['Properties', propertiesQuery], lendingSource, debtSource],
        'investment-portfolio': [investmentSource],
        'investment-performance': [investmentSource],
        'tax-deductions-summary': [taxSource],
        'tds-tax-payments': [taxSource],
        'transaction-statement': [transactionSource],
        'receivables-report': [lendingSource],
        'payables-report': [lendingSource, debtSource],
        'personal-lending-statement': [lendingSource],
        'split-collect-report': [['Split & Collect', splitsQuery]],
        'purchase-history': [['Purchases', purchasesQuery]],
        'loyalty-points': [['Loyalty Wallet', loyaltyWalletQuery], ['Loyalty Merchants', loyaltyMerchantsQuery], ['Loyalty Stats', loyaltyStatsQuery]],
        'renewal-status': [renewalSource],
        'upcoming-renewal-costs': [renewalSource],
        'bills-scheduled-payments': [['Scheduled Payments', plannedPaymentsQuery]],
    }[selectedReport?.id] ?? [];
    const modalErrorMessages = activeReportSources.filter(([, query]) => query.isError).map(([label]) => label);
    const reportLoading = activeReportSources.some(([, query]) => query.isLoading);

    const renderReportCard = (report) => {
        const Icon = report.icon;
        return (
            <div
                key={report.id}
                className="financial-report-card"
                onClick={() => setSelectedReport(report)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedReport(report);
                    }
                }}
            >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
                    <div className="financial-report-card-icon">
                        <Icon size={20} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <h3 style={{ margin: '0 0 0.3rem', fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main, #0F172A)' }}>
                            {report.title}
                        </h3>
                        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted, #64748B)', lineHeight: 1.45 }}>
                            {report.desc}
                        </p>
                    </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.9rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.76rem', fontWeight: 700, color: '#1B6B3A' }}>
                        View Report <ArrowRight size={14} />
                    </span>
                </div>
            </div>
        );
    };

    const categoriesToShow = activeCategory === 'all'
        ? REPORT_CATEGORIES.filter((c) => c.id !== 'all')
        : REPORT_CATEGORIES.filter((c) => c.id === activeCategory);

    return (
        <div className="content-wrapper financial-reports-page" style={{ paddingTop: '1.5rem', paddingBottom: '4rem' }}>
            {/* Heading and Subheading */}
            <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '11px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', boxShadow: '0 8px 16px rgba(27, 107, 58, 0.2)', flexShrink: 0 }}>
                        <BarChart3 size={20} />
                    </div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 850, color: 'var(--text-main, #0F172A)', letterSpacing: '-0.02em', margin: 0 }}>
                        Financial Reports
                    </h1>
                </div>
                <p style={{ color: 'var(--text-muted, #64748B)', fontSize: '0.86rem', fontWeight: 500, margin: 0 }}>
                    Comprehensive insights into your personal finances, spending, savings, investments and financial commitments.
                </p>
            </div>

            {(incomeQuery.isError || expensesQuery.isError || transactionsQuery.isError) && (
                <p role="status" style={{ color: '#92400E', fontSize: '0.75rem', marginBottom: '0.75rem' }}>
                    Could not refresh financial activity. Values may be from the last successful load or unconfirmed zeros.
                </p>
            )}
            {/* Top Summary Cards */}
            <div className="financial-summary-grid">
                {[
                    {
                        label: 'Total Income',
                        value: formatCurrency(summaryLoading && incomes.length === 0 ? 0 : totalIncome, currencySymbol),
                        icon: TrendingUp,
                        color: '#059669',
                        bg: '#ECFDF5',
                    },
                    {
                        label: 'Total Expenses',
                        value: formatCurrency(summaryLoading && expenses.length === 0 ? 0 : totalExpenses, currencySymbol),
                        icon: TrendingDown,
                        color: '#DC2626',
                        bg: '#FEF2F2',
                    },
                    {
                        label: 'Net Savings',
                        value: formatCurrency(summaryLoading && incomes.length === 0 && expenses.length === 0 ? 0 : netSavings, currencySymbol),
                        icon: PiggyBank,
                        color: netSavings < 0 ? '#DC2626' : '#1B6B3A',
                        bg: netSavings < 0 ? '#FEF2F2' : '#ECFDF5',
                    },
                ].map((card) => {
                    const CardIcon = card.icon;
                    return (
                        <div key={card.label} className="financial-summary-card">
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0 }}>
                                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted, #64748B)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                    {card.label}
                                </span>
                                <span style={{ fontSize: '1.35rem', fontWeight: 900, color: card.label === 'Net Savings' && netSavings < 0 ? '#DC2626' : 'var(--text-main, #0F172A)', letterSpacing: '-0.02em' }}>
                                    {card.value}
                                </span>
                            </div>
                            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: card.bg, color: card.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <CardIcon size={20} />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Category Navigation Tabs */}
            <div ref={tabsBarRef} className="financial-tabs-bar hide-scrollbar" role="tablist" aria-label="Report Categories">
                {REPORT_CATEGORIES.map((cat) => {
                    const TabIcon = cat.icon;
                    const active = activeCategory === cat.id;
                    return (
                        <button
                            key={cat.id}
                            ref={registerTabRef(cat.id)}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveCategory(cat.id)}
                            className={`financial-tab-btn${active ? ' active' : ''}`}
                        >
                            <TabIcon size={15} />
                            <span>{cat.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Category Sections & Report Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2.25rem' }}>
                {categoriesToShow.map((cat) => {
                    const CatIcon = cat.icon;
                    const catReports = ALL_REPORTS.filter((r) => r.category === cat.id);
                    return (
                        <section key={cat.id} aria-label={cat.label}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
                                <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: '#ECFDF5', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <CatIcon size={15} />
                                </div>
                                <h2 style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-main, #0F172A)', margin: 0 }}>
                                    {cat.label}
                                </h2>
                                <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '0.15rem 0.55rem', borderRadius: '999px', background: '#ECFDF5', color: '#1B6B3A' }}>
                                    {catReports.length}
                                </span>
                                <div style={{ flex: 1, height: '1px', background: 'var(--border-color, #E2E8F0)', marginLeft: '0.4rem' }} />
                            </div>

                            <div className="financial-reports-grid">
                                {catReports.map(renderReportCard)}
                            </div>
                        </section>
                    );
                })}
            </div>

            {/* Original Interactive Analytics Section */}
            <div data-tour="report-interactive-analytics" style={{ marginTop: '2.719rem' }}>
                <FinanceAnalytics
                    transactions={allTransactions}
                    currencySymbol={currencySymbol}
                />
            </div>

            {/* Original Reports Engine Section */}
            <div data-tour="report-reports-engine" style={{ marginTop: '2.719rem', paddingBottom: '2rem' }}>
                <FinanceReports
                    transactions={allTransactions}
                    budget={budget}
                    incomeAvailable={incomeActivity !== undefined}
                    expensesAvailable={expenseActivity !== undefined}
                    currencySymbol={currencySymbol}
                />
            </div>

            <ReportDetailsModal
                report={selectedReport}
                datasets={datasets}
                errorMessages={modalErrorMessages}
                isLoading={reportLoading}
                currencySymbol={currencySymbol}
                onClose={() => setSelectedReport(null)}
                onExportPdf={({ filename, title, subtitle, periodLabel, summaryItems, columns, rows }) =>
                    requestPdfDownload({
                        filename,
                        source: () =>
                            generateTabularReportPdfBytes({
                                title,
                                subtitle,
                                periodLabel,
                                summaryItems,
                                columns,
                                rows,
                            }),
                    })
                }
            />

            <DownloadDocumentModal {...downloadModalProps} />

            <style>{`
                :root:not([data-theme='dark']) body,
                :root:not([data-theme='dark']) .app-root,
                :root:not([data-theme='dark']) .app-body,
                :root:not([data-theme='dark']) .main-content-area,
                :root:not([data-theme='dark']) .content-scrollable {
                    background-color: #ffffff !important;
                }
                .financial-summary-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 1rem;
                    margin-bottom: 1.5rem;
                }
                .financial-summary-card {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background: var(--card-bg, #ffffff);
                    padding: 1.05rem 1.25rem;
                    border-radius: 16px;
                    border: 1px solid var(--border-color, #E2E8F0);
                    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03);
                    min-height: 86px;
                }
                .financial-tabs-bar {
                    display: flex;
                    flex-wrap: nowrap;
                    gap: 0.4rem;
                    margin-bottom: 1.75rem;
                    background: var(--bg-muted, #F8FAFC);
                    padding: 0.4rem;
                    border-radius: 12px;
                    border: 1px solid var(--border-color, #E2E8F0);
                    overflow-x: auto;
                    overflow-y: hidden;
                    scrollbar-width: none;
                    -ms-overflow-style: none;
                    -webkit-overflow-scrolling: touch;
                    max-width: 100%;
                }
                .financial-tabs-bar::-webkit-scrollbar {
                    display: none;
                }
                .financial-tab-btn {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.4rem;
                    padding: 0.55rem 0.9rem;
                    border-radius: 9px;
                    border: none;
                    background: transparent;
                    color: var(--text-muted, #475569);
                    font-weight: 700;
                    font-size: 0.78rem;
                    white-space: nowrap;
                    flex-shrink: 0;
                    cursor: pointer;
                    transition: all 0.15s ease;
                    white-space: nowrap;
                }
                .financial-tab-btn.active {
                    background: linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%);
                    color: #ffffff;
                }
                .financial-reports-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 1rem;
                }
                .financial-report-card {
                    background: var(--card-bg, #ffffff);
                    border: 1px solid var(--border-color, #E2E8F0);
                    border-radius: 14px;
                    padding: 1.15rem;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    cursor: pointer;
                    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
                    min-height: 148px;
                }
                .financial-report-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 10px 20px -5px rgba(27, 107, 58, 0.12);
                    border-color: #A7F3D0;
                }
                .financial-report-card-icon {
                    width: 40px;
                    height: 40px;
                    border-radius: 10px;
                    background: #ECFDF5;
                    color: #1B6B3A;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                }
                @media (max-width: 1024px) {
                    .financial-reports-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }
                }
                @media (max-width: 640px) {
                    .financial-summary-grid,
                    .financial-reports-grid {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>
        </div>
    );
};

export default Books;
