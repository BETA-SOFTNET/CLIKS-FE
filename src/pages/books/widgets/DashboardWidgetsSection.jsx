import { reconcileFinancialActivity } from '../../../lib/financialActivity';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
    Plus,
    X,
    GripVertical,
    RefreshCw,
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    ArrowUpRight,
    ArrowDownLeft,
    Flame,
} from 'lucide-react';
import {
    accountsService,
    budgetsService,
    debtsService,
    expensesService,
    homeService,
    incomeService,
    transactionsService,
    peopleService,
    plannedPaymentsService,
    renewalService,
} from '../../../services';
import { DASHBOARD_WIDGETS, VALID_WIDGET_IDS } from './widgetsCatalog';
import AddWidgetModal from './AddWidgetModal';
import {
    calcBalanceTrend,
    calcCashFlowTrend,
    calcDailySpendingAllowance,
    calcExpenseCategoryTrend,
    calcExpensesStructure,
    calcFinancialOverview,
    calcLastRecords,
    calcNatureOfSpending,
    calcNoSpendStreak,
    calcSavingsRate,
    calcSpendingCalendar,
    calcUpcomingCommitments,
} from './widgetCalculations';
import { formatCurrency, safeNum } from '../reports/reportDataBuilder';

const PALETTE = ['#1B6B3A', '#2563EB', '#D97706', '#7C3AED', '#DC2626', '#0891B2', '#059669'];

const normalizeArray = (res, key) => {
    if (Array.isArray(res)) return res;
    if (key && Array.isArray(res?.[key])) return res[key];
    if (Array.isArray(res?.data)) return res.data;
    if (key && Array.isArray(res?.data?.[key])) return res.data[key];
    return [];
};

function getLocalWidgetKey(uid) {
    return `cliks_dashboard_widgets_v1_${uid}`;
}

function sanitizeWidgetConfigs(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const clean = [];
    raw.forEach((item) => {
        const id = typeof item === 'string' ? item : item?.id;
        if (!id || !VALID_WIDGET_IDS.has(id) || seen.has(id)) return;
        seen.add(id);
        const meta = DASHBOARD_WIDGETS.find((w) => w.id === id);
        clean.push({
            id,
            period: (typeof item === 'object' && item?.period) || meta?.defaultPeriod || 'month',
            extra: (typeof item === 'object' && item?.extra) || {},
        });
    });
    return clean;
}

function readLocalWidgets(uid) {
    try {
        const raw = JSON.parse(localStorage.getItem(getLocalWidgetKey(uid)));
        return sanitizeWidgetConfigs(raw);
    } catch {
        return [];
    }
}

function writeLocalWidgets(uid, configs) {
    try {
        localStorage.setItem(getLocalWidgetKey(uid), JSON.stringify(configs));
    } catch {
        // Ignore storage quota errors
    }
}

const CircularRing = ({ label, amount, pct, color, currencySymbol }) => {
    const clamped = Math.max(0, Math.min(100, Math.abs(pct)));
    const deg = (clamped / 100) * 360;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', flex: 1, minWidth: '100px' }}>
            <div
                style={{
                    width: '88px',
                    height: '88px',
                    borderRadius: '50%',
                    background: `conic-gradient(${color} ${deg}deg, #E2E8F0 0deg)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <div
                    style={{
                        width: '68px',
                        height: '68px',
                        borderRadius: '50%',
                        background: 'var(--card-bg, #ffffff)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        padding: '2px',
                    }}
                >
                    <span style={{ fontSize: '0.72rem', fontWeight: 900, color: amount < 0 ? '#DC2626' : 'var(--text-main, #0F172A)', lineHeight: 1.1 }}>
                        {formatCurrency(amount, currencySymbol)}
                    </span>
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, color }}>
                        {pct < 0 ? `${pct.toFixed(0)}%` : `${pct.toFixed(0)}%`}
                    </span>
                </div>
            </div>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-muted, #475569)' }}>{label}</span>
        </div>
    );
};

const AccountDashboardWidgets = ({
    uid,
    enabled,
    currencySymbol = '₹',
    isAddModalOpen: controlledIsOpen,
    onCloseAddModal,
    hideAddButton = false,
}) => {
    const navigate = useNavigate();
    const [localWidgets] = useState(() => readLocalWidgets(uid));
    const [widgetEdits, setWidgetEdits] = useState(null);
    const [internalIsOpen, setInternalIsOpen] = useState(false);
    const isAddModalOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
    const setIsAddModalOpen = (next) => {
        if (controlledIsOpen !== undefined) {
            if (!next) onCloseAddModal?.();
        } else {
            setInternalIsOpen(next);
        }
    };
    const [draggedId, setDraggedId] = useState(null);
    const [natureFilter, setNatureFilter] = useState('All');
    const [commitmentDays, setCommitmentDays] = useState(30);
    const [calendarCursor, setCalendarCursor] = useState(() => {
        const now = new Date();
        return { year: now.getFullYear(), month: now.getMonth() };
    });
    const [selectedCalDate, setSelectedCalDate] = useState('');

    // Load user-specific widgets from backend /home/widgets (cross-device) + localStorage fallback
    const backendWidgetsQuery = useQuery({
        queryKey: ['dashboard-widgets', uid],
        queryFn: () => homeService.getWidgets(),
        enabled,
        retry: 1,
    });

    const serverWidgets = useMemo(() => sanitizeWidgetConfigs(backendWidgetsQuery.data), [backendWidgetsQuery.data]);
    const widgetConfigs = widgetEdits ?? (serverWidgets.length > 0 ? serverWidgets : localWidgets);

    useEffect(() => {
        if (!widgetEdits && serverWidgets.length > 0) writeLocalWidgets(uid, serverWidgets);
    }, [serverWidgets, uid, widgetEdits]);

    const persistWidgets = (nextConfigs) => {
        const clean = sanitizeWidgetConfigs(nextConfigs);
        setWidgetEdits(clean);
        writeLocalWidgets(uid, clean);
        if (enabled) {
            homeService.updateWidgets(clean).catch(() => {});
        }
    };

    const handleAddWidgets = (newIds) => {
        const existingSet = new Set(widgetConfigs.map((w) => w.id));
        const additions = newIds
            .filter((id) => VALID_WIDGET_IDS.has(id) && !existingSet.has(id))
            .map((id) => {
                const meta = DASHBOARD_WIDGETS.find((w) => w.id === id);
                return { id, period: meta?.defaultPeriod || 'month', extra: {} };
            });
        if (additions.length > 0) {
            persistWidgets([...widgetConfigs, ...additions]);
        }
    };

    const handleRemoveWidget = (id) => {
        persistWidgets(widgetConfigs.filter((w) => w.id !== id));
    };

    const handleUpdateWidget = (id, patch) => {
        persistWidgets(
            widgetConfigs.map((w) => (w.id === id ? { ...w, ...patch, extra: { ...(w.extra || {}), ...(patch.extra || {}) } } : w)),
        );
    };

    const handleDropOn = (targetId) => {
        if (!draggedId || draggedId === targetId) return;
        const fromIdx = widgetConfigs.findIndex((w) => w.id === draggedId);
        const toIdx = widgetConfigs.findIndex((w) => w.id === targetId);
        if (fromIdx === -1 || toIdx === -1) return;
        const next = [...widgetConfigs];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        persistWidgets(next);
        setDraggedId(null);
    };

    // Shared financial queries (retaining previous data on temporary network error)
    const queryOpts = { enabled, placeholderData: (prev) => prev };
    const incomesQ = useQuery({ queryKey: ['income'], queryFn: () => incomeService.getIncome(), ...queryOpts });
    const expensesQ = useQuery({ queryKey: ['expenses'], queryFn: () => expensesService.getExpenses(), ...queryOpts });
    const transactionsQ = useQuery({ queryKey: ['transactions'], queryFn: transactionsService.getTransactions, ...queryOpts });
    const accountsQ = useQuery({ queryKey: ['accounts'], queryFn: () => accountsService.getAccounts(), ...queryOpts });
    const budgetsQ = useQuery({ queryKey: ['budgets'], queryFn: () => budgetsService.getBudgets(), ...queryOpts });
    const homeStatsQ = useQuery({ queryKey: ['finance-dashboard-enhanced'], queryFn: () => homeService.getHomeStats(), ...queryOpts });
    const plannedQ = useQuery({ queryKey: ['planned-payments'], queryFn: () => plannedPaymentsService.getPayments(), ...queryOpts });
    const remindersQ = useQuery({ queryKey: ['people-reminders'], queryFn: () => peopleService.getAllReminders(), ...queryOpts });
    const renewalsQ = useQuery({ queryKey: ['renewals', uid], queryFn: () => renewalService.getRenewals(uid), ...queryOpts });
    const debtsQ = useQuery({ queryKey: ['debts'], queryFn: () => debtsService.getDebts(), ...queryOpts });

    const incomeActivity = useMemo(() => !enabled ? undefined : reconcileFinancialActivity('income', incomesQ.data, transactionsQ.data), [enabled, incomesQ.data, transactionsQ.data]);
    const incomes = incomeActivity ?? [];
    const expenseActivity = useMemo(() => !enabled ? undefined : reconcileFinancialActivity('expense', expensesQ.data, transactionsQ.data), [enabled, expensesQ.data, transactionsQ.data]);
    const expenses = expenseActivity ?? [];
    const accounts = useMemo(() => normalizeArray(accountsQ.data, 'accounts'), [accountsQ.data]);
    const budgets = useMemo(() => normalizeArray(budgetsQ.data, 'budgets'), [budgetsQ.data]);
    const plannedPayments = useMemo(() => normalizeArray(plannedQ.data, 'payments'), [plannedQ.data]);
    const reminders = useMemo(() => normalizeArray(remindersQ.data, 'reminders'), [remindersQ.data]);
    const renewals = useMemo(() => normalizeArray(renewalsQ.data, 'renewals'), [renewalsQ.data]);
    const debts = useMemo(() => normalizeArray(debtsQ.data, 'debts'), [debtsQ.data]);
    const globalBudget = safeNum(homeStatsQ.data?.globalBudget);

    const hasAnyError = [incomesQ, expensesQ, transactionsQ, accountsQ, budgetsQ, homeStatsQ, plannedQ, remindersQ, renewalsQ, debtsQ].some(query => query.isError);
    const retryAll = () => {
        incomesQ.refetch();
        expensesQ.refetch();
        transactionsQ.refetch();
        accountsQ.refetch();
        budgetsQ.refetch();
        homeStatsQ.refetch();
        plannedQ.refetch();
        remindersQ.refetch();
        renewalsQ.refetch();
        debtsQ.refetch();
    };

    const renderWidgetBody = (cfg) => {
        const period = cfg.period || 'month';
        switch (cfg.id) {
            case 'financial-overview': {
                const res = calcFinancialOverview({ accounts, incomes, expenses, period });
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-around', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '0.25rem' }}>
                            <CircularRing label="Income" amount={res.totalIncome} pct={res.incomePct} color="#10B981" currencySymbol={currencySymbol} />
                            <CircularRing label="Expenses" amount={res.totalExpenses} pct={res.expensePct} color="#EF4444" currencySymbol={currencySymbol} />
                            <CircularRing label="Savings" amount={res.netSavings} pct={res.savingsPct} color="#2563EB" currencySymbol={currencySymbol} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0.75rem', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: '0.78rem' }}>
                            <span style={{ fontWeight: 700, color: '#475569' }}>Available Account Balance</span>
                            <strong style={{ fontSize: '0.92rem', color: res.availableBalance < 0 ? '#DC2626' : '#0F172A' }}>
                                {formatCurrency(res.availableBalance, currencySymbol)}
                            </strong>
                        </div>
                    </div>
                );
            }

            case 'balance-trend': {
                const res = calcBalanceTrend({ accounts, incomes, expenses, period });
                const maxB = Math.max(1, ...res.series.map((s) => Math.abs(s.balance)));
                const polyPts = res.series
                    .map((pt, i) => {
                        const x = res.series.length === 1 ? 160 : (i / (res.series.length - 1)) * 300 + 10;
                        const y = 78 - (Math.max(0, pt.balance) / maxB) * 64;
                        return `${x},${y}`;
                    })
                    .join(' ');
                const areaPts = res.series.length > 1 ? `10,82 ${polyPts} 310,82` : '';
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 700 }}>Current Balance</div>
                                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-main, #0F172A)' }}>{formatCurrency(res.currentBalance, currencySymbol)}</div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 700 }}>
                                    Prev: {formatCurrency(res.previousBalance ?? 0, currencySymbol)}
                                </div>
                                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: res.percentageChange === null ? '#64748B' : (res.percentageChange >= 0 ? '#059669' : '#DC2626') }}>
                                    {res.percentageChange === null ? '0%' : `${res.percentageChange >= 0 ? '+' : ''}${res.percentageChange.toFixed(1)}%`}
                                </div>
                            </div>
                        </div>

                        {!res.hasHistory ? (
                            <div style={{ padding: '1rem', borderRadius: '10px', background: '#F8FAFC', fontSize: '0.78rem', color: '#64748B', textAlign: 'center' }}>
                                No transaction history in this period to reconstruct balance trend.
                            </div>
                        ) : (
                            <svg viewBox="0 0 320 90" style={{ width: '100%', height: '90px' }}>
                                <defs>
                                    <linearGradient id="balanceBlueArea" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#2563EB" stopOpacity="0.3" />
                                        <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
                                    </linearGradient>
                                </defs>
                                {areaPts && <polygon fill="url(#balanceBlueArea)" points={areaPts} />}
                                {res.series.length > 1 && (
                                    <polyline fill="none" stroke="#2563EB" strokeWidth="2.5" points={polyPts} />
                                )}
                                {res.series.map((pt, i) => {
                                    const x = res.series.length === 1 ? 160 : (i / (res.series.length - 1)) * 300 + 10;
                                    const y = 78 - (Math.max(0, pt.balance) / maxB) * 64;
                                    return <circle key={pt.date} cx={x} cy={y} r="3" fill="#2563EB"><title>{`${pt.date}: ${formatCurrency(pt.balance, currencySymbol)}`}</title></circle>;
                                })}
                            </svg>
                        )}
                    </div>
                );
            }

            case 'expenses-structure': {
                const res = calcExpensesStructure({ expenses, period });
                let cum = 0;
                const stops = res.items.map((item, idx) => {
                    const start = cum;
                    cum += item.percentage;
                    return `${PALETTE[idx % PALETTE.length]} ${start.toFixed(2)}% ${cum.toFixed(2)}%`;
                });
                return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                        <div
                            style={{
                                width: '116px',
                                height: '116px',
                                borderRadius: '50%',
                                background: res.totalExpenses > 0 ? `conic-gradient(${stops.join(', ')})` : '#E2E8F0',
                                position: 'relative',
                                flexShrink: 0,
                            }}
                        >
                            <div style={{ position: 'absolute', inset: '24px', borderRadius: '50%', background: 'var(--card-bg, #ffffff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 800, textAlign: 'center' }}>
                                {formatCurrency(res.totalExpenses, currencySymbol)}
                            </div>
                        </div>
                        <div style={{ flex: 1, minWidth: '150px', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                            {res.items.length === 0 ? (
                                <span style={{ fontSize: '0.78rem', color: '#64748B' }}>No expenses recorded for this period.</span>
                            ) : (
                                res.items.slice(0, 6).map((it, idx) => (
                                    <div key={it.category} title={`${it.category}: ${formatCurrency(it.amount, currencySymbol)} (${it.percentage.toFixed(1)}%)`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', alignItems: 'center' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                                            <span style={{ width: 9, height: 9, borderRadius: 2, background: PALETTE[idx % PALETTE.length] }} />
                                            {it.category}
                                        </span>
                                        <span style={{ fontWeight: 700, color: 'var(--text-muted, #475569)' }}>
                                            {it.percentage.toFixed(1)}% ({formatCurrency(it.amount, currencySymbol)})
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                );
            }

            case 'cash-flow-trend': {
                const interval = period === 'daily' || period === 'weekly' || period === 'monthly' ? period : 'monthly';
                const series = calcCashFlowTrend({ incomes, expenses, interval });
                const maxVal = Math.max(1, ...series.map((s) => Math.max(s.income, s.expense, Math.abs(s.netCashFlow))));
                const svgW = Math.max(420, series.length * 64);
                const zeroY = 80;
                const scaleH = 62;
                const step = series.length > 0 ? (svgW - 40) / series.length : 60;
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted, #64748B)', flexWrap: 'wrap' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: 10, height: 10, background: '#10B981', borderRadius: 2 }} /> Income (Above Zero)</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: 10, height: 10, background: '#EF4444', borderRadius: 2 }} /> Expenses (Below Zero)</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: 12, height: 2.5, background: '#1D4ED8' }} /> Net Cash Flow</span>
                        </div>
                        {series.length === 0 ? (
                            <div style={{ padding: '1.25rem', textAlign: 'center', fontSize: '0.78rem', color: '#64748B', background: '#F8FAFC', borderRadius: '10px' }}>
                                No income or expense records available.
                            </div>
                        ) : (
                            <div style={{ width: '100%', overflowX: 'auto' }}>
                                <svg viewBox={`0 0 ${svgW} 170`} style={{ width: '100%', minWidth: '340px', height: '170px' }}>
                                    <line x1="16" y1={zeroY} x2={svgW - 16} y2={zeroY} stroke="#CBD5E1" strokeWidth="1.2" />
                                    {series.map((pt, i) => {
                                        const cx = 20 + i * step + step / 2;
                                        const incH = (pt.income / maxVal) * scaleH;
                                        const expH = (pt.expense / maxVal) * scaleH;
                                        return (
                                            <g key={pt.label}>
                                                <rect x={cx - 10} y={zeroY - incH} width="20" height={Math.max(2, incH)} rx="3" fill="#10B981">
                                                    <title>{`${pt.label} Income: ${formatCurrency(pt.income, currencySymbol)}`}</title>
                                                </rect>
                                                <rect x={cx - 10} y={zeroY} width="20" height={Math.max(2, expH)} rx="3" fill="#EF4444">
                                                    <title>{`${pt.label} Expenses: ${formatCurrency(pt.expense, currencySymbol)}`}</title>
                                                </rect>
                                                <text x={cx} y="160" textAnchor="middle" fontSize="9.5" fill="#64748B" fontWeight="700">{pt.label}</text>
                                            </g>
                                        );
                                    })}
                                    {series.length > 1 && (
                                        <polyline
                                            fill="none"
                                            stroke="#1D4ED8"
                                            strokeWidth="2.5"
                                            points={series
                                                .map((pt, i) => {
                                                    const cx = 20 + i * step + step / 2;
                                                    const y = zeroY - (pt.netCashFlow / maxVal) * scaleH;
                                                    return `${cx},${y}`;
                                                })
                                                .join(' ')}
                                        />
                                    )}
                                    {series.map((pt, i) => {
                                        const cx = 20 + i * step + step / 2;
                                        const y = zeroY - (pt.netCashFlow / maxVal) * scaleH;
                                        return (
                                            <circle key={`net-${pt.label}`} cx={cx} cy={y} r="3.5" fill="#1D4ED8">
                                                <title>{`${pt.label} Net Cash Flow: ${formatCurrency(pt.netCashFlow, currencySymbol)}`}</title>
                                            </circle>
                                        );
                                    })}
                                </svg>
                            </div>
                        )}
                    </div>
                );
            }

            case 'expense-category-trend': {
                const res = calcExpenseCategoryTrend({ expenses, period });
                const maxTotal = Math.max(1, ...res.series.map((s) => s.total));
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.7rem', fontWeight: 700 }}>
                            {res.categories.map((cat, idx) => (
                                <span key={cat} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                    <span style={{ width: 9, height: 9, borderRadius: 2, background: PALETTE[idx % PALETTE.length] }} />
                                    {cat}
                                </span>
                            ))}
                        </div>
                        {res.series.length === 0 ? (
                            <div style={{ padding: '1.25rem', textAlign: 'center', fontSize: '0.78rem', color: '#64748B', background: '#F8FAFC', borderRadius: '10px' }}>
                                No categorized expenses recorded for this period.
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {res.series.map((bucket) => (
                                    <div key={bucket.label} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                        <span style={{ width: '64px', fontSize: '0.72rem', fontWeight: 700, color: '#64748B', flexShrink: 0 }}>{bucket.label}</span>
                                        <div style={{ flex: 1, height: '14px', background: '#F1F5F9', borderRadius: '6px', overflow: 'hidden', display: 'flex' }}>
                                            {res.categories.map((cat, idx) => {
                                                const v = bucket.categories[cat] || 0;
                                                if (v <= 0) return null;
                                                const w = (v / maxTotal) * 100;
                                                return (
                                                    <div
                                                        key={cat}
                                                        title={`${cat}: ${formatCurrency(v, currencySymbol)}`}
                                                        style={{ width: `${w}%`, height: '100%', background: PALETTE[idx % PALETTE.length] }}
                                                    />
                                                );
                                            })}
                                        </div>
                                        <span style={{ width: '80px', textAlign: 'right', fontSize: '0.74rem', fontWeight: 800 }}>
                                            {formatCurrency(bucket.total, currencySymbol)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );
            }

            case 'nature-of-spending': {
                if (expenseActivity == null) {
                    return <div>{expensesQ.isPending && enabled ? 'Loading expenses…' : 'Expense data unavailable.'}</div>;
                }
                const natureMap = cfg.extra?.natureMap || {};
                const res = calcNatureOfSpending({ expenses, natureMap, period });
                const tabs = ['All', 'Must', 'Need', 'Want', 'Unclassified'];
                const colors = { Must: '#DC2626', Need: '#F59E0B', Want: '#10B981', Unclassified: '#94A3B8' };
                const visibleItems = natureFilter === 'All' ? res.items : res.items.filter((i) => i.nature === natureFilter);

                const canChartPercentages = res.grandTotal > 0 && Object.values(res.totals).every(total => total >= 0);

                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                            {tabs.map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => setNatureFilter(tab)}
                                    style={{
                                        padding: '0.28rem 0.65rem',
                                        borderRadius: '8px',
                                        border: '1px solid var(--border-color, #E2E8F0)',
                                        background: natureFilter === tab ? '#1B6B3A' : 'transparent',
                                        color: natureFilter === tab ? '#ffffff' : 'var(--text-muted, #475569)',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                    }}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>

                        {canChartPercentages && <div style={{ height: '14px', borderRadius: '999px', overflow: 'hidden', background: '#F1F5F9', display: 'flex' }}>
                            {['Must', 'Need', 'Want', 'Unclassified'].map((k) => {
                                const w = res.percentages[k];
                                if (w <= 0) return null;
                                return <div key={k} title={`${k}: ${formatCurrency(res.totals[k], currencySymbol)}`} style={{ width: `${w}%`, background: colors[k] }} />;
                            })}
                        </div>}

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.72rem', fontWeight: 700 }}>
                            {['Must', 'Need', 'Want', 'Unclassified'].map((k) => {
                                const pct = res.percentages[k];
                                return (
                                    <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: colors[k] }} />
                                        {k}: {formatCurrency(res.totals[k], currencySymbol)} ({pct.toFixed(1)}%)
                                    </span>
                                );
                            })}
                        </div>

                        {visibleItems.length === 0 ? (
                            <div style={{ fontSize: '0.76rem', color: '#64748B' }}>No expenses in this classification.</div>
                        ) : (
                            <div style={{ maxHeight: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                {visibleItems.slice(0, 6).map((item) => (
                                    <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', padding: '0.3rem 0.45rem', background: '#F8FAFC', borderRadius: '8px', gap: '0.5rem' }}>
                                        <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                                            <span style={{ fontWeight: 700 }}>{formatCurrency(item.amount, currencySymbol)}</span>
                                            <select
                                                aria-label={`Classify ${item.title}`}
                                                value={item.nature}
                                                disabled={!item.editable}
                                                onChange={(e) =>
                                                    handleUpdateWidget(cfg.id, {
                                                        extra: { natureMap: { ...natureMap, [item.id]: e.target.value } },
                                                    })
                                                }
                                                style={{ fontSize: '0.68rem', padding: '0.15rem 0.3rem', borderRadius: '6px', border: '1px solid #CBD5E1' }}
                                            >
                                                <option value="Unclassified">Unclassified</option>
                                                <option value="Must">Must</option>
                                                <option value="Need">Need</option>
                                                <option value="Want">Want</option>
                                            </select>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );
            }

            case 'last-records': {
                const list = calcLastRecords({ incomes, expenses, limit: 6 });
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {list.length === 0 ? (
                            <div style={{ fontSize: '0.78rem', color: '#64748B', padding: '1rem 0' }}>No income or expense records found.</div>
                        ) : (
                            list.map((rec) => (
                                <div key={rec.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.45rem 0.6rem', borderRadius: '10px', background: '#F8FAFC', gap: '0.5rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                                        <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: rec.type === 'income' ? '#ECFDF5' : '#FEF2F2', color: rec.type === 'income' ? '#059669' : '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            {rec.type === 'income' ? <ArrowUpRight size={15} /> : <ArrowDownLeft size={15} />}
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ fontSize: '0.78rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rec.source}</div>
                                            <div style={{ fontSize: '0.68rem', color: '#64748B' }}>
                                                {rec.category} • {rec.paymentMethod} • {rec.rawDate ? new Date(rec.rawDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                                            </div>
                                        </div>
                                    </div>
                                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: rec.type === 'income' ? '#059669' : '#DC2626', flexShrink: 0 }}>
                                        {rec.type === 'income' ? '+' : '-'}{formatCurrency(rec.amount, currencySymbol)}
                                    </span>
                                </div>
                            ))
                        )}
                        <button
                            type="button"
                            onClick={() => navigate('/payments/transactions')}
                            style={{ alignSelf: 'flex-end', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: 'none', border: 'none', color: '#1B6B3A', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                        >
                            View All <ArrowRight size={13} />
                        </button>
                    </div>
                );
            }

            case 'daily-spending-allowance': {
                const res = calcDailySpendingAllowance({ expenses, globalBudget, budgets });
                if (!res.hasBudget) {
                    return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '0.5rem 0' }}>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748B' }}>
                                No monthly budget configured yet. Set a budget to calculate your daily spending allowance.
                            </p>
                            <button
                                type="button"
                                onClick={() => navigate('/books/accounting')}
                                style={{ alignSelf: 'flex-start', padding: '0.45rem 0.9rem', borderRadius: '8px', border: 'none', background: '#1B6B3A', color: '#ffffff', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                                Set Budget
                            </button>
                        </div>
                    );
                }
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        <div>
                            <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700 }}>Daily Spending Allowance ({res.remainingDays} days left incl. today)</div>
                            <div style={{ fontSize: '1.45rem', fontWeight: 900, color: res.exceededAmount > 0 ? '#DC2626' : '#1B6B3A' }}>
                                {formatCurrency(res.dailyAllowance, currencySymbol)}/day
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', fontSize: '0.74rem' }}>
                            <div style={{ background: '#F8FAFC', padding: '0.5rem', borderRadius: '8px' }}>
                                <div style={{ color: '#64748B' }}>Budget</div>
                                <strong>{formatCurrency(res.monthlyBudget, currencySymbol)}</strong>
                            </div>
                            <div style={{ background: '#F8FAFC', padding: '0.5rem', borderRadius: '8px' }}>
                                <div style={{ color: '#64748B' }}>Spent</div>
                                <strong>{formatCurrency(res.totalExpenses, currencySymbol)}</strong>
                            </div>
                            <div style={{ background: res.exceededAmount > 0 ? '#FEF2F2' : '#ECFDF5', padding: '0.5rem', borderRadius: '8px' }}>
                                <div style={{ color: res.exceededAmount > 0 ? '#DC2626' : '#059669' }}>
                                    {res.exceededAmount > 0 ? 'Exceeded' : 'Remaining'}
                                </div>
                                <strong>{formatCurrency(res.exceededAmount > 0 ? res.exceededAmount : res.remainingBudget, currencySymbol)}</strong>
                            </div>
                        </div>
                    </div>
                );
            }

            case 'no-spend-streak': {
                const res = calcNoSpendStreak({ expenses });
                if (!res.hasHistory) {
                    return <div style={{ fontSize: '0.78rem', color: '#64748B', padding: '0.75rem 0' }}>No recorded expense history yet. Streaks are calculated from recorded expenses.</div>;
                }
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', fontSize: '0.75rem' }}>
                            <div style={{ background: '#ECFDF5', padding: '0.55rem', borderRadius: '10px' }}>
                                <div style={{ color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                    <Flame size={14} color="#EA580C" /> Current Streak
                                </div>
                                <strong style={{ fontSize: '1.05rem', display: 'block' }}>{res.currentStreak} days</strong>
                            </div>
                            <div style={{ background: '#F8FAFC', padding: '0.55rem', borderRadius: '10px' }}>
                                <div style={{ color: '#64748B', fontWeight: 700 }}>Longest</div>
                                <strong style={{ fontSize: '1.05rem' }}>{res.longestStreak} days</strong>
                            </div>
                            <div style={{ background: '#F8FAFC', padding: '0.55rem', borderRadius: '10px' }}>
                                <div style={{ color: '#64748B', fontWeight: 700 }}>This Month</div>
                                <strong style={{ fontSize: '1.05rem' }}>{res.monthlyNoSpendDays} days</strong>
                            </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.35rem' }}>
                            {res.weeklyDays.map((d) => (
                                <div key={d.date} style={{ flex: 1, textAlign: 'center', padding: '0.35rem 0.2rem', borderRadius: '8px', background: d.beforeHistory ? '#F1F5F9' : (d.noSpend ? '#ECFDF5' : '#FEF2F2'), fontSize: '0.68rem', fontWeight: 700, color: d.beforeHistory ? '#94A3B8' : (d.noSpend ? '#059669' : '#DC2626') }}>
                                    <div>{d.label}</div>
                                    <div>{d.beforeHistory ? '—' : (d.noSpend ? '✓' : '×')}</div>
                                </div>
                            ))}
                        </div>
                        <span style={{ fontSize: '0.68rem', color: '#64748B' }}>Based on recorded expenses (excluding internal transfers).</span>
                    </div>
                );
            }

            case 'upcoming-commitments': {
                const res = calcUpcomingCommitments({ plannedPayments, reminders, renewals, debts, daysFilter: commitmentDays });
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <div style={{ display: 'flex', gap: '0.3rem' }}>
                                {[7, 15, 30].map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => setCommitmentDays(d)}
                                        style={{ padding: '0.25rem 0.55rem', borderRadius: '7px', border: '1px solid #E2E8F0', background: commitmentDays === d ? '#1B6B3A' : 'transparent', color: commitmentDays === d ? '#fff' : '#475569', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer' }}
                                    >
                                        Next {d}D
                                    </button>
                                ))}
                            </div>
                            <strong style={{ fontSize: '0.85rem', color: '#DC2626' }}>Total: {formatCurrency(res.totalUpcoming, currencySymbol)}</strong>
                        </div>
                        {res.items.length === 0 ? (
                            <div style={{ fontSize: '0.78rem', color: '#64748B', padding: '0.5rem 0' }}>No pending commitments in the next {commitmentDays} days.</div>
                        ) : (
                            <div style={{ maxHeight: '150px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                {res.items.map((item, idx) => (
                                    <div key={`${item.name}-${idx}`} onClick={() => navigate(item.route)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.55rem', borderRadius: '8px', background: item.isOverdue ? '#FEF2F2' : '#F8FAFC', border: item.isOverdue ? '1px solid #FECACA' : '1px solid transparent', cursor: 'pointer', fontSize: '0.75rem' }}>
                                        <div>
                                            <div style={{ fontWeight: 700, color: item.isOverdue ? '#B91C1C' : 'inherit' }}>
                                                {item.name} {item.isOverdue && <span style={{ fontSize: '0.64rem', background: '#DC2626', color: '#fff', padding: '1px 5px', borderRadius: '4px', marginLeft: '4px' }}>Overdue</span>}
                                            </div>
                                            <div style={{ fontSize: '0.66rem', color: '#64748B' }}>{item.category} • Due {item.dueDate} • {item.status}</div>
                                        </div>
                                        <strong style={{ color: item.isOverdue ? '#DC2626' : 'inherit' }}>{formatCurrency(item.amount, currencySymbol)}</strong>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );
            }

            case 'spending-calendar': {
                const res = calcSpendingCalendar({ expenses, year: calendarCursor.year, month: calendarCursor.month });
                const monthTitle = new Date(calendarCursor.year, calendarCursor.month, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
                const selectedDayObj = res.days.find((d) => d.dateKey === selectedCalDate);
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <button type="button" aria-label="Previous Month" onClick={() => setCalendarCursor((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }))} style={{ border: '1px solid #E2E8F0', background: 'white', borderRadius: '6px', padding: '0.2rem', cursor: 'pointer' }}><ChevronLeft size={14} /></button>
                                <strong style={{ fontSize: '0.82rem' }}>{monthTitle}</strong>
                                <button type="button" aria-label="Next Month" onClick={() => setCalendarCursor((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }))} style={{ border: '1px solid #E2E8F0', background: 'white', borderRadius: '6px', padding: '0.2rem', cursor: 'pointer' }}><ChevronRight size={14} /></button>
                            </div>
                            <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.72rem', fontWeight: 700 }}>
                                <span>Total: {formatCurrency(res.totalMonthlySpending, currencySymbol)}</span>
                                <span>Highest: {res.highestSpendingDay ? `${res.highestSpendingDay.date} (${formatCurrency(res.highestSpendingDay.total, currencySymbol)})` : formatCurrency(0, currencySymbol)}</span>
                                <span>No-Spend Days: {res.noSpendDays}</span>
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((wd) => (
                                <div key={wd} style={{ textAlign: 'center', fontSize: '0.65rem', fontWeight: 700, color: '#64748B' }}>{wd}</div>
                            ))}
                            {Array.from({ length: res.firstWeekday }).map((_, i) => <div key={`empty-${i}`} />)}
                            {res.days.map((d) => {
                                const intensity = d.total > 0 ? Math.max(0.2, Math.min(1, d.total / res.maxDaySpend)) : 0;
                                const bg = d.isUnavailable
                                    ? '#F8FAFC'
                                    : (d.total === 0 ? '#ECFDF5' : `rgba(220, 38, 38, ${intensity.toFixed(2)})`);
                                return (
                                    <button
                                        key={d.dateKey}
                                        type="button"
                                        onClick={() => setSelectedCalDate(d.dateKey)}
                                        style={{
                                            padding: '0.3rem 0.2rem',
                                            borderRadius: '6px',
                                            border: selectedCalDate === d.dateKey ? '1.5px solid #0F172A' : '1px solid #E2E8F0',
                                            background: bg,
                                            color: intensity > 0.55 ? '#ffffff' : (d.isUnavailable ? '#94A3B8' : '#0F172A'),
                                            fontSize: '0.68rem',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                            textAlign: 'center',
                                        }}
                                    >
                                        <div>{d.day}</div>
                                        <div style={{ fontSize: '0.6rem' }}>{formatCurrency(d.total, currencySymbol)}</div>
                                    </button>
                                );
                            })}
                        </div>
                        {selectedDayObj && (
                            <div style={{ padding: '0.55rem 0.75rem', borderRadius: '8px', background: '#F8FAFC', fontSize: '0.75rem' }}>
                                <strong>{selectedDayObj.dateKey}:</strong>{' '}
                                {selectedDayObj.records.length === 0
                                    ? (selectedDayObj.isUnavailable ? 'No data / future date.' : `Confirmed ${formatCurrency(0, currencySymbol)} spending.`)
                                    : selectedDayObj.records.map((r) => `${r.title} (${formatCurrency(r.amount, currencySymbol)})`).join(', ')}
                            </div>
                        )}
                    </div>
                );
            }

            case 'savings-rate': {
                const res = calcSavingsRate({ incomes, expenses, period });
                const pct = res.savingsRate;
                const clampedPct = pct === null ? 0 : Math.max(0, Math.min(100, pct));
                return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                        <div
                            style={{
                                width: '96px',
                                height: '96px',
                                borderRadius: '50%',
                                background: pct === null ? '#E2E8F0' : (pct < 0 ? '#F97316' : `conic-gradient(#10B981 ${clampedPct}%, #F97316 0%)`),
                                position: 'relative',
                                flexShrink: 0,
                            }}
                        >
                            <div style={{ position: 'absolute', inset: '18px', borderRadius: '50%', background: 'var(--card-bg, #ffffff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '0.82rem', color: pct !== null && pct < 0 ? '#DC2626' : '#059669' }}>
                                {pct === null ? '0%' : `${pct.toFixed(1)}%`}
                            </div>
                        </div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Total Income</span><strong>{formatCurrency(res.totalIncome, currencySymbol)}</strong></div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#EA580C' }}>● Total Expenses</span><strong>{formatCurrency(res.totalExpenses, currencySymbol)}</strong></div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#059669' }}>● Net Savings</span><strong style={{ color: res.netSavings < 0 ? '#DC2626' : '#059669' }}>{formatCurrency(res.netSavings, currencySymbol)}</strong></div>
                            {pct === null && <span style={{ fontSize: '0.68rem', color: '#64748B' }}>No income recorded in this period.</span>}
                        </div>
                    </div>
                );
            }

            default:
                return null;
        }
    };

    const hasVisibleContent = !hideAddButton || hasAnyError || widgetConfigs.length > 0;

    return (
        <div style={hasVisibleContent ? { marginTop: '1rem' } : undefined}>
            {!hideAddButton && (
                <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'flex-start' }}>
                    <button
                        type="button"
                        onClick={() => setIsAddModalOpen(true)}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.6rem 1.15rem',
                            borderRadius: '12px',
                            border: '1.5px dashed #1B6B3A',
                            background: '#ECFDF5',
                            color: '#1B6B3A',
                            fontWeight: 800,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                        }}
                    >
                        <Plus size={16} /> Add Cards
                    </button>
                </div>
            )}

            {hasAnyError && widgetConfigs.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', padding: '0.45rem 0.75rem', borderRadius: '10px', background: '#FFFBEB', border: '1px solid #FDE68A', fontSize: '0.75rem', color: '#92400E' }}>
                    <span>Some financial data could not be refreshed; showing last available values or unconfirmed zeros.</span>
                    <button type="button" onClick={retryAll} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', border: 'none', background: 'none', color: '#92400E', fontWeight: 800, cursor: 'pointer' }}>
                        <RefreshCw size={13} /> Retry
                    </button>
                </div>
            )}

            {widgetConfigs.length > 0 && (
                <div className="dashboard-widgets-grid">
                    {widgetConfigs.map((cfg) => {
                        const meta = DASHBOARD_WIDGETS.find((w) => w.id === cfg.id);
                        if (!meta) return null;
                        const Icon = meta.icon;
                        return (
                            <div
                                key={cfg.id}
                                draggable
                                onDragStart={() => setDraggedId(cfg.id)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => handleDropOn(cfg.id)}
                                className="dashboard-widget-card"
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.5rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                                        <GripVertical size={15} color="#94A3B8" style={{ cursor: 'grab', flexShrink: 0 }} />
                                        <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: '#ECFDF5', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <Icon size={15} />
                                        </div>
                                        <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-main, #0F172A)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {meta.title}
                                        </h3>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                                        {['financial-overview', 'balance-trend', 'expenses-structure', 'expense-category-trend', 'nature-of-spending', 'savings-rate'].includes(cfg.id) && (
                                            <select
                                                aria-label={`${meta.title} period`}
                                                value={cfg.period}
                                                onChange={(e) => handleUpdateWidget(cfg.id, { period: e.target.value })}
                                                style={{ fontSize: '0.7rem', padding: '0.2rem 0.4rem', borderRadius: '6px', border: '1px solid #E2E8F0', fontWeight: 600 }}
                                            >
                                                <option value="7d">7 Days</option>
                                                <option value="month">This Month</option>
                                                <option value="30d">30 Days</option>
                                                <option value="90d">90 Days</option>
                                                <option value="year">This Year</option>
                                                <option value="all">All Time</option>
                                            </select>
                                        )}
                                        {cfg.id === 'cash-flow-trend' && (
                                            <select
                                                aria-label="Cash Flow interval"
                                                value={cfg.period}
                                                onChange={(e) => handleUpdateWidget(cfg.id, { period: e.target.value })}
                                                style={{ fontSize: '0.7rem', padding: '0.2rem 0.4rem', borderRadius: '6px', border: '1px solid #E2E8F0', fontWeight: 600 }}
                                            >
                                                <option value="daily">Daily</option>
                                                <option value="weekly">Weekly</option>
                                                <option value="monthly">Monthly</option>
                                            </select>
                                        )}
                                        <button
                                            type="button"
                                            aria-label={`Remove ${meta.title}`}
                                            onClick={() => handleRemoveWidget(cfg.id)}
                                            style={{ border: 'none', background: '#F1F5F9', color: '#64748B', width: '26px', height: '26px', borderRadius: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                </div>
                                {renderWidgetBody(cfg)}
                            </div>
                        );
                    })}
                </div>
            )}

            <AddWidgetModal
                isOpen={isAddModalOpen}
                existingIds={widgetConfigs.map((w) => w.id)}
                onClose={() => setIsAddModalOpen(false)}
                onAddWidgets={handleAddWidgets}
            />

            <style>{`
                .dashboard-widgets-grid {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 1rem;
                }
                .dashboard-widget-card {
                    background: var(--card-bg, #ffffff);
                    border: 1px solid var(--border-color, #E2E8F0);
                    border-radius: 16px;
                    padding: 1rem 1.15rem;
                    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03);
                    min-width: 0;
                    overflow: hidden;
                }
                @media (max-width: 768px) {
                    .dashboard-widgets-grid {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>
        </div>
    );
};

export default function DashboardWidgetsSection(props) {
    return <AccountDashboardWidgets key={props.uid} {...props} />;
}
