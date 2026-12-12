import { confirmApiResponse } from '../../lib/apiResponse';
import { monthlyFinancialTotals, reconcileFinancialActivity } from '../../lib/financialActivity';
import { financialChangeColor, formatFinancialCurrency, formatFinancialReturn, toFiniteFinancialNumber } from '../../lib/formatCurrency';
import { getCurrentIndianFinancialYear, getTaxSummaryFromRecord } from '../../lib/indianTaxCalculator';
import { selectAnnualTaxRecord, taxRecordsQuery } from './components/taxSavedRecordsUtils';
import React, { useState, useEffect } from 'react';
import { DollarSign, IndianRupee, Trash2, Pencil, Briefcase, Plus, Search, Filter, X, ArrowUpDown, ChevronDown, SortAsc, SortDesc, TrendingUp, TrendingDown, PieChart, ShieldCheck, Bell, Home, Heart, ArrowUpRight } from 'lucide-react';
import { useAuth, useCurrency } from '../../context';
import { transactionsService, homeService, financePlusService, investmentsService } from '../../services';
import { parseEntryAmount } from '../../lib/bookEntry';
import { bookEntriesQuery } from '../../hooks/useBookEntries';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';

import BudgetPlanner from './components/BudgetPlanner';
import BillsReminders from './components/BillsReminders';
import FinancialGoals from './components/FinancialGoals';
import SalaryManager from './components/SalaryManager';
import PropertyManager from './components/PropertyManager';
import PensionManager from './components/PensionManager';
import InvestmentPortfolio from './components/InvestmentPortfolio';
import LoanMap from './components/LoanMap';
import { plannedPaymentsService } from '../../services';

/* ─── Storage keys scoped per user ────────────────────────────── */

/* ─── Shared input style ─────────────────────────────────────── */
const Accounting = () => {
    const { user, isSwitchingAccount } = useAuth();
    const queryClient = useQueryClient();
    const { currency: { symbol: currencySymbol } } = useCurrency();
    const navigate = useNavigate();
    const location = useLocation();
    const uid = user?.id ?? user?.email ?? 'guest';

    useEffect(() => {
        if (location.hash === '#loan-map') {
            document.getElementById('loan-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [location.hash]);

    // ── Queries ─────────────────────────────────────────────────────────────

    const enabled = uid !== 'guest' && !isSwitchingAccount;
    const dashboardQuery = useQuery({
        queryKey: ['finance-dashboard-enhanced'],
        queryFn: async () => confirmApiResponse(await homeService.getHomeStats()),
        enabled,
    });
    const taxQuery = useQuery({ ...taxRecordsQuery, enabled });
    const dashboardData = enabled ? dashboardQuery.data : undefined;
    const taxYear = getCurrentIndianFinancialYear();
    const taxRecord = selectAnnualTaxRecord(taxQuery.data, taxYear);
    const taxSummary = getTaxSummaryFromRecord(taxRecord, taxYear);
    const investmentStats = dashboardData?.investmentStats;
    const investmentReturn = toFiniteFinancialNumber(investmentStats?.returnPct);
    const { data: salaryRecords = [] } = useQuery({ queryKey: ['salary-records'], queryFn: financePlusService.getSalaryRecords, enabled });
    const { data: properties = [] } = useQuery({ queryKey: ['property-records'], queryFn: financePlusService.getPropertyRecords, enabled });
    const { data: pensionRecords = [] } = useQuery({ queryKey: ['pension-records'], queryFn: financePlusService.getPensionRecords, enabled });
    const transactions = useQuery({ queryKey: ['transactions'], queryFn: () => transactionsService.getTransactions(), enabled });
    const income = useQuery({ ...bookEntriesQuery('income'), enabled });
    const expenses = useQuery({ ...bookEntriesQuery('expense'), enabled });
    const { data: plannedPayments = [] } = useQuery({
        queryKey: ['planned-payments'],
        queryFn: async () => {
            const res = await plannedPaymentsService.getPayments();
            return Array.isArray(res) ? res : (res?.data || []);
        },
        enabled: !!uid && uid !== 'guest'
    });

    // ── Mutations ───────────────────────────────────────────────────────────

    const salaryMutation = useMutation({ mutationFn: (data) => financePlusService.createSalaryRecord(data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['salary-records'] }); queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }); queryClient.invalidateQueries({ queryKey: ['transactions'] }); } });
    const propertyMutation = useMutation({ mutationFn: (data) => financePlusService.createProperty(data), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['property-records'] }) });
    const rentMutation = useMutation({ mutationFn: ({ id, ...data }) => financePlusService.recordRent(id, data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['property-records'] }); queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }); queryClient.invalidateQueries({ queryKey: ['transactions'] }); } });
    const pensionMutation = useMutation({ mutationFn: (data) => financePlusService.recordPension(data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pension-records'] }); queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }); queryClient.invalidateQueries({ queryKey: ['transactions'] }); } });

    const refreshInvestments = () => {
        queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
        queryClient.invalidateQueries({ queryKey: ['investments'] });
        queryClient.invalidateQueries({ queryKey: ['investments-overall'] });
        queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
    };
    const investmentCreateMutation = useMutation({ mutationFn: (data) => investmentsService.createInvestment(data), onSuccess: refreshInvestments });
    const investmentDeleteMutation = useMutation({ mutationFn: (id) => investmentsService.deleteInvestment(id), onSuccess: refreshInvestments });

    const budget = enabled && dashboardQuery.data !== undefined ? parseEntryAmount(dashboardData?.globalBudget ?? dashboardData?.global_budget) ?? 0 : null;
    const budgetMutation = useMutation({
        mutationFn: async (value) => {
            confirmApiResponse(await financePlusService.updateSettings({ global_budget: value }));
            await queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'], refetchType: 'none' });
            const confirmed = await queryClient.fetchQuery({
                queryKey: ['finance-dashboard-enhanced'],
                queryFn: async () => confirmApiResponse(await homeService.getHomeStats()),
            });
            if (parseEntryAmount(confirmed?.globalBudget ?? confirmed?.global_budget) !== value) {
                throw new Error('The server did not confirm the updated budget.');
            }
            await queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
        },
    });

    const wallets = dashboardData?.accounts ?? [];

    const handleUpdateBudget = async (value) => {
        const parsed = parseFloat(value);
        if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error('Please enter a valid non-negative budget amount.');
        }
        return await budgetMutation.mutateAsync(parsed);
    };

    const billsKey = (uid) => `cliks_finance_bills_${uid}`;
    const [bills, setBills] = useState(() => {
        try { return JSON.parse(localStorage.getItem(billsKey(uid))) || []; }
        catch { return []; }
    });
    const handleUpdateBills = (updated) => {
        setBills(updated);
        localStorage.setItem(billsKey(uid), JSON.stringify(updated));
    };

    const queryStatus = (...queries) => {
        if (isSwitchingAccount) return 'Loading…';
        if (!enabled || queries.some(query => query.isError)) return 'Unavailable';
        return queries.every(query => query.isSuccess) ? '' : 'Loading…';
    };
    const dashboardStatus = queryStatus(dashboardQuery);
    const showTax = enabled && taxQuery.data !== undefined;
    const { income: monthlyIncome, expense: currentMonthExpenses, savings: remaining } = monthlyFinancialTotals(
        !enabled || !income.data || !transactions.data ? undefined : reconcileFinancialActivity('income', income.data, transactions.data),
        !enabled || !expenses.data || !transactions.data ? undefined : reconcileFinancialActivity('expense', expenses.data, transactions.data),
    );
    const formatAmount = (value, options) =>
        formatFinancialCurrency(toFiniteFinancialNumber(value) ?? 0, currencySymbol, options);
    const hasBalanceError = enabled && [dashboardQuery, taxQuery, income, expenses, transactions]
        .some(query => query.isError);

    return (
        <div className="accounts-page" style={{ maxWidth: 1200, margin: '0 auto', fontFamily: "'Inter', sans-serif" }}>
            <style>{`
                :root:not([data-theme='dark']) body,
                :root:not([data-theme='dark']) .app-root,
                :root:not([data-theme='dark']) .app-body,
                :root:not([data-theme='dark']) .main-content-area,
                :root:not([data-theme='dark']) .content-scrollable {
                    background-color: #ffffff !important;
                }
                .accounts-page { padding: 1.359rem 1.812rem; }
                @media (max-width: 480px) {
                    .accounts-page { padding: 1rem; }
                    .accounts-page > .accounts-heading { flex-wrap: wrap; gap: .75rem; }
                }
                .finance-premium-container { display: flex; flex-wrap: wrap; gap: 1.359rem; }
                .finance-panel-left, .finance-panel-right {
                    flex: 1 1 380px; max-width: 100%; min-width: 0;
                    border: 1px solid #E2E8F0;
                    border-radius: 16px;
                    background: #fff;
                    padding: 1rem 1.359rem 1.359rem;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.05);
                    position: relative;
                    display: flex;
                    flex-direction: column;
                    height: 380px;
                    box-sizing: border-box;
                }
                .source-box-control-row {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) auto auto;
                    align-items: center;
                    gap: 0.68rem;
                    margin-bottom: 0.85rem;
                    background: #F8FAFC;
                    padding: 0.75rem 1rem;
                    border-radius: 16px;
                    border: 1px solid #E2E8F0;
                    box-sizing: border-box;
                    width: 100%;
                    max-width: 100%;
                    min-width: 0;
                }
                .source-box-heading {
                    font-size: 0.816rem;
                    font-weight: 900;
                    color: #1E40AF;
                    margin: 0;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    min-width: 0;
                }
                .source-box-search {
                    position: relative;
                    width: 130px;
                    max-width: 100%;
                    min-width: 0;
                }
                .source-box-add-btn {
                    background: transparent;
                    border: none;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    color: #1E40AF;
                    padding: 4px;
                    border-radius: 6px;
                    flex-shrink: 0;
                }
                .source-box-add-btn:hover {
                    background: #EFF6FF;
                }
                @media (max-width: 480px) {
                    .finance-panel-left, .finance-panel-right {
                        padding: 0.906rem;
                    }
                    .source-box-control-row {
                        padding: 0.544rem 0.68rem;
                        gap: 0.453rem;
                    }
                    .source-box-heading {
                        font-size: 0.74rem;
                    }
                    .source-box-search {
                        width: 115px;
                    }
                }
                @media (max-width: 360px) {
                    .source-box-control-row {
                        gap: 0.35rem;
                        padding: 0.453rem 0.5rem;
                    }
                    .source-box-heading {
                        font-size: 0.68rem;
                        letter-spacing: -0.02em;
                    }
                    .source-box-search {
                        width: 100px;
                    }
                }
                .finance-table-wrapper {
                    border: 1px solid #E2E8F0;
                    border-radius: 10px;
                    overflow-x: auto;
                    overflow-y: auto;
                    -webkit-overflow-scrolling: touch;
                    scrollbar-width: thin;
                    -ms-overflow-style: auto;
                    flex: 1;
                    min-height: 0;
                    display: flex;
                    flex-direction: column;
                }
                .finance-table-wrapper > table {
                    flex-shrink: 0;
                }
                .finance-table-empty {
                    flex: 1;
                    min-height: 0;
                    width: 100%;
                    box-sizing: border-box;
                    position: sticky;
                    left: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    text-align: center;
                    padding: 1.359rem;
                    font-size: 0.68rem;
                    color: #94A3B8;
                }
                [data-theme='dark'] .finance-table-empty {
                    color: var(--dm-text-muted);
                }
                .finance-table-wrapper th {
                    position: sticky;
                    top: 0;
                    background: #F8FAFC;
                    z-index: 10;
                    white-space: nowrap;
                    box-shadow: inset 0 -1px 0 #E2E8F0;
                }
                .finance-table-wrapper td {
                    white-space: nowrap;
                    vertical-align: middle;
                }
                .search-filter-container { display: flex; align-items: center; gap: 0.453rem; position: absolute; right: 1.359rem; top: 1.359rem; }
                .compact-search-input { padding: 0.363rem 0.68rem 0.363rem 1.812rem; border-radius: 999px; border: 1px solid #E2E8F0; font-size: 0.68rem; outline: none; width: 140px; }
                .column-filter-option { width: 100%; padding: 6px 8px; font-size: 0.68rem; font-weight: 600; color: #475569; text-align: left; background: transparent; border: none; cursor: pointer; display: flex; align-items: center; gap: 8px; border-radius: 6px; }
                .column-filter-option:hover { background: #F0FDF4; color: var(--accent-ink); }
                @media print {
                    .no-print { display: none !important; }
                    .finance-panel-left, .finance-panel-right {
                        height: auto !important;
                        overflow: visible !important;
                    }
                    .finance-table-wrapper {
                        overflow: visible !important;
                        max-height: none !important;
                    }
                }
            `}</style>

            <div className="accounts-heading" style={{ marginBottom: '1.586rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div data-tour="accounting-finance-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', marginBottom: '0.363rem' }}>
                        <div style={{ width: 40, height: 40, borderRadius: '12px', background: 'var(--primary-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><IndianRupee size={20} /></div>
                        <h1 style={{ fontSize: '1.223rem', fontWeight: 900, color: '#0F172A', margin: 0 }}>Finance</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.816rem', fontWeight: 500, margin: 0 }}>Track your income, fixed costs, and daily spending in one place.</p>
                </div>

                <div data-tour="accounting-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.906rem' }}>
                    <button data-tour="accounting-tax-deductions" onClick={() => navigate('/books/tax-deductions')} style={{ display: 'flex', alignItems: 'center', gap: '0.453rem', padding: '0.544rem 1.133rem', background: '#FEE2E2', color: '#EF4444', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.77rem', cursor: 'pointer' }}>
                        <ShieldCheck size={18} /> Tax &amp; Deductions
                    </button>
                </div>
            </div>

            <>
                {hasBalanceError && (
                    <p role="status" style={{ color: '#B91C1C', fontSize: '0.75rem', margin: '0 0 0.68rem' }}>
                        Some account data could not be refreshed. Affected values may be from the last successful load or unconfirmed zeros.
                    </p>
                )}
                {/* Primary Dashboard Summary */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '1.359rem', marginBottom: '1.359rem' }}>
                    {[
                        { label: 'Total Income', value: monthlyIncome, color: '#059669', bg: '#ECFDF5' },
                        { label: 'Total Expenses', value: currentMonthExpenses, color: '#D97706', bg: '#FFFBEB' },
                        { label: 'Monthly Savings', value: remaining, color: remaining >= 0 ? '#7C3AED' : '#EF4444', bg: remaining >= 0 ? '#F5F3FF' : '#FEF2F2' },
                        { label: 'Net Worth', value: dashboardData?.netWorth, color: '#0F172A', bg: '#F8FAFC' },
                    ].map(item => (
                        <div key={item.label} style={{ background: item.bg, borderRadius: '14px', padding: '0.997rem 1.133rem', border: `1px solid ${item.color}22` }}>
                            <div style={{ fontSize: '0.652rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.272rem' }}>{item.label}</div>
                            <div style={{ fontSize: '1.269rem', fontWeight: 900, color: item.color }}>
                                {formatAmount(item.value)}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Secondary Summary Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.359rem', marginBottom: '1.812rem' }}>
                    <div style={{ background: '#EEF2FF', borderRadius: '18px', padding: '1.133rem', border: '1px solid #4F46E522' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.906rem' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#4F46E5' }}>INVESTMENT PORTFOLIO</span>
                            <ArrowUpRight size={16} color="#4F46E5" />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                            <div>
                                <div style={{ fontSize: '1.269rem', fontWeight: 900, color: '#1E293B' }}>{formatAmount(investmentStats?.total, { maximumFractionDigits: 2 })}</div>
                                <div style={{ fontSize: '0.725rem', fontWeight: 700, color: financialChangeColor(investmentStats?.returnPct) }}>{investmentReturn ? formatFinancialReturn(investmentReturn) : '0%'}</div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <span style={{ fontSize: '0.634rem', color: '#64748B', fontWeight: 600 }}>All-time P/L</span>
                                <div style={{ fontSize: '0.816rem', fontWeight: 800, color: financialChangeColor(investmentStats?.profit) }}>{formatAmount(investmentStats?.profit, { signed: true, maximumFractionDigits: 2 })}</div>
                            </div>
                        </div>
                    </div>

                    <div style={{ background: '#FEF2F2', borderRadius: '18px', padding: '1.133rem', border: '1px solid #EF444422' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.906rem' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#B91C1C' }}>ESTIMATED TAX DUE</span>
                            <ShieldCheck size={16} color="#B91C1C" />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                            <div>
                                <div style={{ fontSize: '1.269rem', fontWeight: 900, color: '#1E293B' }}>{formatAmount(!showTax ? null : taxSummary?.remaining, { maximumFractionDigits: 2 })}</div>
                                <span style={{ fontSize: '0.68rem', color: '#EF4444', fontWeight: 700 }}>
                                    FY {taxYear}{showTax && taxSummary && (taxSummary.regime === 'old' ? ' · Old Regime' : ' · New Regime')}
                                </span>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <span style={{ fontSize: '0.634rem', color: '#64748B', fontWeight: 600 }}>Total Tax Paid</span>
                                <div style={{ fontSize: '0.816rem', fontWeight: 800, color: '#059669' }}>{formatAmount(!showTax ? null : taxSummary?.paid, { maximumFractionDigits: 2 })}</div>
                            </div>
                        </div>
                    </div>
                </div>



                {/* BUDGET PLANNER SECTION */}
                <div data-tour="accounting-budget-planner" style={{ display: 'grid', minWidth: 0, marginBottom: '1.812rem' }}>
                    <BudgetPlanner
                        budget={budget}
                        onUpdateBudget={handleUpdateBudget}
                        currentSpent={currentMonthExpenses}
                        budgetStatus={dashboardStatus}
                        currencySymbol={currencySymbol}
                    />
                </div>

                {/* FINANCIAL GOALS SECTION */}
                <div data-tour="accounting-financial-goals" style={{ marginBottom: '2.719rem' }}>
                    <FinancialGoals currencySymbol={currencySymbol} enabled={enabled} isSwitchingAccount={isSwitchingAccount} />
                </div>

                {/* INVESTMENT PORTFOLIO SECTION */}
                <div data-tour="accounting-investment-portfolio" style={{ marginBottom: '3.625rem' }}>
                    <InvestmentPortfolio
                        investments={dashboardData === undefined ? undefined : investmentStats?.list ?? []}
                        status={dashboardStatus}
                        onAddInvestment={data => investmentCreateMutation.mutate(data)}
                        onDeleteInvestment={id => investmentDeleteMutation.mutate(id)}
                        currencySymbol={currencySymbol}
                    />
                </div>

                <div style={{ marginBottom: '3.625rem' }}>
                    <LoanMap />
                </div>

                {/* BILLS & REMINDERS SECTION */}
                <div data-tour="accounting-bills-reminders" style={{ marginBottom: '2.266rem' }}>
                    <BillsReminders
                        bills={bills}
                        onUpdateBills={handleUpdateBills}
                        currencySymbol={currencySymbol}
                        plannedPayments={plannedPayments}
                    />
                </div>

                {/* INCOME MANAGERS SECTION */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2.266rem', marginBottom: '3.625rem' }}>
                    {dashboardData?.primaryIncomeSource === 'Salaried Employee' && (
                        <SalaryManager
                            records={salaryRecords}
                            onAddRecord={data => salaryMutation.mutate(data)}
                            wallets={wallets}
                            currencySymbol={currencySymbol}
                        />
                    )}
                    {dashboardData?.primaryIncomeSource === 'Rental Income' && (
                        <PropertyManager
                            properties={properties}
                            onAddProperty={data => propertyMutation.mutate(data)}
                            onRecordRent={(id, amount) => rentMutation.mutate({ id, amount })}
                            wallets={wallets}
                            currencySymbol={currencySymbol}
                        />
                    )}
                    {dashboardData?.primaryIncomeSource === 'Pension Income' && (
                        <PensionManager
                            records={pensionRecords}
                            onAddPension={data => pensionMutation.mutate(data)}
                            wallets={wallets}
                            currencySymbol={currencySymbol}
                        />
                    )}
                </div>


            </>
        </div>
    );
};

export default Accounting;
