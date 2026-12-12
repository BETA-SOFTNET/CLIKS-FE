import { MASTER_SHORTCUTS } from './dashboardShortcuts';
import { reconcileFinancialActivity, sumFinancialActivity } from '../../lib/financialActivity';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import { useCurrency, useLanguage, useAuth } from '../../context';
import {
    Calculator,
    ShoppingCart,
    Banknote,
    TrendingDown,
    BarChart3,
    Gift,
    Award,
    Users,
    CreditCard,
    Target,
    Split,
    Calendar,
    Contact2,
    LayoutDashboard,
    Wallet,
    SplitSquareVertical,
    ArrowRight,
    ArrowUpRight,
    ArrowDownLeft,
    Search,
    Bell,
    Settings,
    Activity,
    Plus,
    Clock,
    PiggyBank,
    FileText,
    ShieldCheck,
    Briefcase,
    Landmark,
    X
} from 'lucide-react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { goalWalletService, homeService, investmentsService, peopleService, transactionsService } from '../../services';
import { bookEntriesQuery } from '../../hooks/useBookEntries';
import { isWalletClaimed } from '../../services/goalWalletService';
import { extractFinancialRows, parseEntryAmount } from '../../lib/bookEntry';
import AnalyticsSection from '../../components/AnalyticsSection';
import DashboardWidgetsSection from './widgets/DashboardWidgetsSection';
import '../../App.css';

const DEFAULT_SHORTCUT_IDS = [
    'accounts',
    'purchases',
    'income',
    'expense',
    'people',
    'segregation'
];

const VALID_SHORTCUT_IDS = new Set(MASTER_SHORTCUTS.map(s => s.id));

const LEGACY_SHORTCUT_KEY = 'cliks_books_shortcuts';

function readShortcutSelection(key) {
    try {
        const list = JSON.parse(localStorage.getItem(key));
        if (!Array.isArray(list)) return null;
        const valid = [...new Set(list.filter(id => VALID_SHORTCUT_IDS.has(id)))];
        return valid.length > 0 || list.length === 0 ? valid : null;
    } catch {
        return null;
    }
}

function readSavedShortcuts(key) {
    return readShortcutSelection(key) ?? readShortcutSelection(LEGACY_SHORTCUT_KEY) ?? DEFAULT_SHORTCUT_IDS;
}

const focusShortcutDialog = (element) => {
    element?.focus();
};

function sumAmounts(rows, getAmount) {
    if (!rows) return null;
    if (rows.length === 0) return 0;
    const amounts = rows.map(getAmount).filter(amount => amount != null);
    return amounts.length === 0 ? null : amounts.reduce((sum, amount) => sum + amount, 0);
}

const AccountBooksDashboard = ({ uid, isSwitchingAccount }) => {
    const navigate = useNavigate();
    const { currency, formatCurrency } = useCurrency();
    const { t } = useLanguage();
    const storageKey = `cliks_books_shortcuts_${uid}`;
    const [savedShortcuts, setSavedShortcuts] = useState(() => readSavedShortcuts(storageKey));
    const [draftShortcuts, setDraftShortcuts] = useState(null);
    const [shortcutSaveError, setShortcutSaveError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [isAddCardsOpen, setIsAddCardsOpen] = useState(false);

    useEffect(() => {
        const syncSavedSelection = (event) => {
            if (event.key === storageKey || event.key === LEGACY_SHORTCUT_KEY || event.key === null) {
                setSavedShortcuts(readSavedShortcuts(storageKey));
            }
        };
        window.addEventListener('storage', syncSavedSelection);
        return () => window.removeEventListener('storage', syncSavedSelection);
    }, [storageKey]);

    const hasShortcutChanges = draftShortcuts !== null && (
        draftShortcuts.length !== savedShortcuts.length ||
        draftShortcuts.some(id => !savedShortcuts.includes(id))
    );

    const openShortcuts = () => {
        setShortcutSaveError('');
        setDraftShortcuts(savedShortcuts);
    };

    const closeShortcuts = () => {
        setDraftShortcuts(null);
        setShortcutSaveError('');
    };

    const toggleShortcut = (id) => {
        setShortcutSaveError('');
        setDraftShortcuts(previous => previous?.includes(id)
            ? previous.filter(shortcutId => shortcutId !== id)
            : previous && [...previous, id]);
    };

    const saveShortcuts = () => {
        if (!hasShortcutChanges) return;
        try {
            localStorage.setItem(storageKey, JSON.stringify(draftShortcuts));
        } catch {
            setShortcutSaveError('Unable to save shortcuts on this device. Please try again.');
            return;
        }
        setSavedShortcuts(draftShortcuts);
        closeShortcuts();
    };

    const handleShortcutClick = (shortcut) => {
        if (shortcut.action === 'referral_modal') {
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('cliks:open-referral-modal'));
            }
        }
        if (shortcut.path) {
            navigate(shortcut.path);
        }
    };

    const homeQuery = useQuery({
        queryKey: ['books-dashboard-data'],
        queryFn: homeService.getBooksDashboardData,
        select: (res) => res?.data || res,
        staleTime: 0,
        refetchOnMount: true,
        refetchOnWindowFocus: true
    });
    const { data: stats, refetch } = homeQuery;

    const liveQueryOptions = {
        staleTime: 0,
        refetchOnMount: true,
        refetchOnWindowFocus: true,
    };

    const incomeQuery = useQuery({ ...bookEntriesQuery('income'), ...liveQueryOptions });
    const expenseQuery = useQuery({ ...bookEntriesQuery('expense'), ...liveQueryOptions });
    const transactionsQuery = useQuery({
        queryKey: ['transactions'],
        queryFn: () => transactionsService.getTransactions(),
        ...liveQueryOptions,
    });
    const investmentQuery = useQuery({
        queryKey: ['investments'],
        queryFn: async () => extractFinancialRows(await investmentsService.getInvestments(), 'investments'),
        ...liveQueryOptions,
    });
    const walletQuery = useQuery({
        queryKey: ['purpose-wallets'],
        queryFn: () => goalWalletService.getWallets(),
        ...liveQueryOptions,
    });
    const peopleQuery = useQuery({
        queryKey: ['people-list', ''],
        queryFn: () => peopleService.getPeople({ search: '' }),
        select: response => parseEntryAmount(response?.meta?.summary?.total_contacts, response?.meta?.total) ??
            extractFinancialRows(response, 'people').length,
        ...liveQueryOptions,
    });

    React.useEffect(() => {
        const handleTxAdded = (event) => {
            if (!event.detail?.bookViewsInvalidated) refetch();
        };
        window.addEventListener('transaction-added', handleTxAdded);
        return () => window.removeEventListener('transaction-added', handleTxAdded);
    }, [refetch]);

    const summaryPeople = stats?.people;
    const summaryPeopleCount = Array.isArray(summaryPeople) ? summaryPeople.length :
        parseEntryAmount(summaryPeople?.total, summaryPeople?.count, summaryPeople);
    const summaryIncome = parseEntryAmount(stats?.income);
    const summaryExpenses = parseEntryAmount(stats?.expenses);
    const summaryInvestments = parseEntryAmount(stats?.investments);
    const summarySegregations = typeof stats?.wallets === 'object' && stats?.wallets !== null
        ? parseEntryAmount(stats.wallets.total, stats.wallets.count)
        : parseEntryAmount(stats?.segregation_count, stats?.segregations);

    const txRows = Array.isArray(transactionsQuery.data) ? transactionsQuery.data : [];
    const contactsCount = peopleQuery.data ?? summaryPeopleCount;
    const income = isSwitchingAccount ? null : sumFinancialActivity(reconcileFinancialActivity('income', incomeQuery.data, txRows)) ?? summaryIncome;
    const expenses = isSwitchingAccount ? null : sumFinancialActivity(reconcileFinancialActivity('expense', expenseQuery.data, txRows)) ?? summaryExpenses;
    const balance = income == null || expenses == null ? null : income - expenses;
    const activeInvestments = investmentQuery.data?.filter(record =>
        !['closed', 'sold', 'inactive'].includes(String(record.status ?? '').trim().toLowerCase()),
    );
    const investmentValue = sumAmounts(activeInvestments, record => parseEntryAmount(
        record.current_value,
        record.currentValue,
        record.current_amount,
        record.currentAmount,
        record.invested_amount,
        record.investedAmount,
        record.amount,
        record.value,
    )) ?? summaryInvestments;
    const segregationsCount = (walletQuery.data
        ? walletQuery.data.filter(wallet => !isWalletClaimed(wallet)).length
        : null) ?? summarySegregations;

    const failedMetrics = [
        incomeQuery.isError && 'Income',
        expenseQuery.isError && 'Expenses',
        investmentQuery.isError && 'Investments',
        peopleQuery.isError && 'People',
        walletQuery.isError && 'Segregations',
    ].filter(Boolean);

    const currencyValue = value => formatCurrency(value ?? 0);
    const metrics = [
        { 
            label: t('totalIncome', 'Total Income'), 
            value: currencyValue(income),
            icon: ArrowUpRight, 
            color: '#1B6B3A'
        },
        { 
            label: t('totalExpenses', 'Total Expenses'), 
            value: currencyValue(expenses),
            icon: ArrowDownLeft, 
            color: '#DC2626' 
        },
        { 
            label: t('netBalance', 'Net Balance'), 
            value: currencyValue(balance),
            icon: Wallet, 
            color: '#059669' 
        },
        { 
            label: t('activeInvestments', 'Active Investments'), 
            value: currencyValue(investmentValue),
            icon: PiggyBank, 
            color: '#2563EB' 
        },
        { 
            label: t('activePeople', 'Active People'), 
            value: `${contactsCount ?? 0} Contacts`,
            icon: Users, 
            color: '#D97706' 
        },
        { 
            label: t('activeSegregations', 'Active Segregations'), 
            value: `${segregationsCount ?? 0} Records`,
            icon: SplitSquareVertical, 
            color: '#059669'
        }
    ];

    return (
        <div className="premium-container books-console-page" style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', background: '#ffffff' }}>
            <div className="dashboard-header" style={{ flexShrink: 0 }}>
                <div className="dashboard-header-title">
                    <h1>{t('booksConsole', 'Books Console')}</h1>
                    <p>{t('booksSubtitle', 'Monitor your personal finance & operational intelligence suite.')}</p>
                </div>
                <div className="dashboard-header-actions">
                    <div className="dashboard-search-wrapper">
                        <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                        <input
                            type="text"
                            placeholder={t('findModulesPlaceholder', 'Find modules, assets...')}
                            className="dashboard-search-input"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <button
                        data-tour="dashboard-customize-btn"
                        onClick={openShortcuts}
                        style={{
                            padding: '0.589rem 1.359rem',
                            borderRadius: '12px',
                            background: 'var(--primary)',
                            color: 'white',
                            border: 'none',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.453rem',
                            boxShadow: '0 4px 12px rgba(27, 107, 58, 0.15)'
                        }}
                    >
                        <Settings size={16} /> {t('customise', 'Customise')}
                    </button>
                </div>
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '0.906rem' }}>
                {failedMetrics.length > 0 && (
                    <p role="alert" style={{ color: 'var(--accent-error, #B91C1C)', fontSize: '0.816rem', fontWeight: 600, margin: '0 0 0.75rem 0' }}>
                        Unable to load {failedMetrics.join(', ')} data from the server. Values may be from the last successful load or unconfirmed zeros.
                    </p>
                )}
                <div className="dashboard-stats-grid">
                    {metrics.map((stat, idx) => (
                        <div
                            key={idx}
                            className="dashboard-stat-card compact-stat-card"
                            style={{
                                borderTop: `3px solid ${stat.color}`,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                position: 'relative'
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem', marginBottom: '0.25rem' }}>
                                <h3
                                    style={{
                                        fontSize: '0.72rem',
                                        fontWeight: '800',
                                        color: '#64748B',
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.04em',
                                        margin: 0,
                                        lineHeight: 1.2
                                    }}
                                >
                                    {stat.label}
                                </h3>
                                <div
                                    style={{
                                        width: '26px',
                                        height: '26px',
                                        borderRadius: '50%',
                                        background: `${stat.color}15`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: stat.color,
                                        flexShrink: 0
                                    }}
                                >
                                    <stat.icon size={14} strokeWidth={2.5} />
                                </div>
                            </div>

                            <h2
                                style={{
                                    fontSize: '1.25rem',
                                    fontWeight: '900',
                                    color: '#0F172A',
                                    letterSpacing: '-0.5px',
                                    margin: 0,
                                    lineHeight: 1.2,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                }}
                            >
                                {stat.value ?? formatCurrency(0)}
                            </h2>
                        </div>
                    ))}
                </div>

                <div style={{ marginTop: '1.133rem', marginBottom: '0.68rem' }}>
                    <h2 className="dashboard-quick-actions-title" data-tour="books-dashboard-shortcuts">
                        {t('quickActionCenter', 'Quick Action Center')}
                    </h2>

                    {(() => {
                        const q = searchTerm.trim().toLowerCase();
                        const visibleShortcuts = MASTER_SHORTCUTS
                            .filter(s => savedShortcuts.includes(s.id))
                            .filter(s => !q || s.label.toLowerCase().includes(q));

                        return (
                            <>
                                {q && visibleShortcuts.length === 0 ? (
                                    <div style={{ padding: '1.359rem 0', color: '#94A3B8', fontSize: '0.816rem', fontWeight: 600 }}>
                                        {t('noMatchingModules', 'No matching modules found.')}
                                    </div>
                                ) : (
                                    <div className="dashboard-shortcuts-container">
                                        {visibleShortcuts.map(shortcut => {
                                            const Icon = shortcut.icon;
                                            return (
                                                <button
                                                    key={shortcut.id}
                                                    onClick={() => handleShortcutClick(shortcut)}
                                                    className="dashboard-shortcut-btn"
                                                    style={{ '--shortcut-color': shortcut.color }}
                                                >
                                                    <div
                                                        className="dashboard-shortcut-btn-icon-wrapper"
                                                        style={{
                                                            background: `${shortcut.color}12`,
                                                            color: shortcut.color
                                                        }}
                                                    >
                                                        <Icon size={16} strokeWidth={2.5} />
                                                    </div>
                                                    <span className="dashboard-shortcut-btn-label">{t(shortcut.id, shortcut.label)}</span>
                                                </button>
                                            );
                                        })}

                                        {!q && (
                                            <button
                                                onClick={openShortcuts}
                                                className="dashboard-manage-shortcuts-btn"
                                            >
                                                <Plus size={16} strokeWidth={2.5} />
                                                <span style={{ fontWeight: '750', fontSize: '0.816rem' }}>Manage Shortcuts</span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </>
                        );
                    })()}
                </div>

                {/* Financial Insights Section */}
                <div style={{ marginTop: '1.133rem' }}>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.75rem',
                            flexWrap: 'wrap',
                            marginBottom: '1.133rem',
                        }}
                    >
                        <h2
                            className="dashboard-quick-actions-title"
                            data-tour="books-finance-analytics-heading"
                            style={{ margin: 0 }}
                        >
                            {t('financialInsights', 'Financial Insights')}
                        </h2>
                        <button
                            type="button"
                            onClick={() => setIsAddCardsOpen(true)}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                padding: '0.5rem 0.95rem',
                                borderRadius: '10px',
                                border: '1.5px dashed #1B6B3A',
                                background: '#ECFDF5',
                                color: '#1B6B3A',
                                fontWeight: 800,
                                fontSize: '0.8rem',
                                cursor: 'pointer',
                                flexShrink: 0,
                            }}
                        >
                            <Plus size={15} strokeWidth={2.5} />
                            <span>{t('addCards', 'Add Cards')}</span>
                        </button>
                    </div>

                    <div data-tour="report-finance-analytics">
                        <AnalyticsSection
                            currencySymbol={currency?.symbol}
                            transactions={txRows}
                            dataAvailable={Array.isArray(transactionsQuery.data)}
                            isLoading={transactionsQuery.isLoading}
                            isFetching={transactionsQuery.isFetching}
                            error={transactionsQuery.error}
                        />
                    </div>

                    <DashboardWidgetsSection
                        uid={uid}
                        enabled={!!uid && uid !== 'guest' && !isSwitchingAccount}
                        currencySymbol="₹"
                        isAddModalOpen={isAddCardsOpen}
                        onCloseAddModal={() => setIsAddCardsOpen(false)}
                        hideAddButton
                    />
                </div>

                {/* Main Content Grid */}
                <div style={{ marginTop: '0.906rem', width: '100%' }}>
                    {/* Goal Targets Widget */}
                    <div style={{ background: 'white', padding: '1.042rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', boxSizing: 'border-box' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.77rem' }}>
                            <h3 style={{ fontSize: '0.952rem', fontWeight: '800', color: '#0F172A', margin: 0 }}>Fund Segregation</h3>
                            <Link to="/payments/segregation" style={{ textDecoration: 'none', fontSize: '0.725rem', fontWeight: '700', color: 'var(--accent-ink)' }}>
                                Manage
                            </Link>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.77rem', padding: '0.68rem 0.816rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #F1F5F9' }}>
                                <div style={{ width: '34px', height: '34px', borderRadius: '9px', background: '#F5F3FF', color: '#8B5CF6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Wallet size={17} />
                                </div>
                                <div>
                                    <p style={{ fontSize: '0.634rem', color: '#64748B', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Active Wallets</p>
                                    <p style={{ fontSize: '0.861rem', fontWeight: '800', color: '#1E293B', margin: '0.091rem 0 0 0' }}>{stats?.wallets?.total || 0} Established</p>
                                </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.77rem', padding: '0.68rem 0.816rem', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #F1F5F9' }}>
                                <div style={{ width: '34px', height: '34px', borderRadius: '9px', background: '#ECFDF5', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Plus size={17} />
                                </div>
                                <div>
                                    <p style={{ fontSize: '0.634rem', color: '#64748B', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Target Saved</p>
                                    <p style={{ fontSize: '0.861rem', fontWeight: '800', color: '#1E293B', margin: '0.091rem 0 0 0' }}>{formatCurrency(stats?.wallets?.saved || 0)}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Configure Quick Actions Modal */}
            {typeof document !== 'undefined' && createPortal(
                <AnimatePresence>
                    {draftShortcuts !== null && (
                        <Motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            style={{
                                position: 'fixed',
                                inset: 0,
                                background: 'rgba(6, 78, 59, 0.45)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                zIndex: 3000,
                                backdropFilter: 'blur(8px)',
                                padding: '1.5rem'
                            }}
                            onClick={closeShortcuts}
                        >
                            <Motion.div
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="configure-quick-actions-title"
                                tabIndex={-1}
                                ref={focusShortcutDialog}
                                className="dashboard-configure-modal"
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ duration: 0.2 }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                        e.stopPropagation();
                                        closeShortcuts();
                                    }
                                }}
                                style={{
                                    width: '100%',
                                    maxWidth: '460px',
                                    background: '#FFFFFF',
                                    borderRadius: '24px',
                                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.3)',
                                    border: '1px solid #E2E8F0',
                                    padding: '1.75rem',
                                    paddingBlock: 'clamp(0.75rem, 4dvh, 1.75rem)',
                                    maxHeight: 'min(90dvh, calc(100dvh - 3rem))',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    overflow: 'hidden',
                                    outline: 'none'
                                }}
                                onClick={e => e.stopPropagation()}
                            >
                                <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
                                    <div>
                                        <h2 id="configure-quick-actions-title" style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B', margin: 0, letterSpacing: '-0.3px' }}>Configure Quick Actions</h2>
                                        <p style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '0.25rem', marginBottom: 0, lineHeight: 1.4 }}>Pin your most frequent workflows straight to the Dashboard overview.</p>
                                    </div>
                                    <button
                                        type="button"
                                        aria-label="Close modal"
                                        onClick={closeShortcuts}
                                        className="dashboard-configure-modal-close"
                                        style={{ border: 'none', background: '#F1F5F9', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', flexShrink: 0 }}
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.589rem', minHeight: 0, maxHeight: '360px', overflowY: 'auto', overscrollBehavior: 'contain', paddingRight: '4px', marginBottom: '1.25rem' }}>
                                    {MASTER_SHORTCUTS.map(shortcut => {
                                        const Icon = shortcut.icon;
                                        const isActive = draftShortcuts.includes(shortcut.id);
                                        return (
                                            <div
                                                key={shortcut.id}
                                                role="checkbox"
                                                aria-checked={isActive}
                                                tabIndex={0}
                                                onClick={() => toggleShortcut(shortcut.id)}
                                                onKeyDown={(event) => {
                                                    if (event.key === ' ' || event.key === 'Enter') {
                                                        event.preventDefault();
                                                        toggleShortcut(shortcut.id);
                                                    }
                                                }}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '0.68rem 0.816rem',
                                                    flexShrink: 0,
                                                    borderRadius: '12px',
                                                    background: isActive
                                                        ? `color-mix(in srgb, ${shortcut.color} 6.27%, white)`
                                                        : 'var(--dm-surface-2, #0D2A2D)',
                                                    border: '2px solid',
                                                    borderColor: isActive ? shortcut.color : 'var(--dm-border, #F1F5F9)',
                                                    cursor: 'pointer',
                                                    transition: 'border-color 0.2s ease'
                                                }}
                                                onMouseOver={(e) => {
                                                    if (!isActive) e.currentTarget.style.borderColor = 'var(--dm-muted, #CBD5E1)';
                                                }}
                                                onMouseOut={(e) => {
                                                    if (!isActive) e.currentTarget.style.borderColor = 'var(--dm-border, #F1F5F9)';
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.77rem' }}>
                                                    <div style={{
                                                        width: '38px',
                                                        height: '38px',
                                                        borderRadius: '10px',
                                                        background: isActive ? `${shortcut.color}15` : 'var(--dm-surface, white)',
                                                        border: isActive ? 'none' : '1px solid var(--dm-border, #E2E8F0)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        color: isActive ? shortcut.color : '#94A3B8'
                                                    }}>
                                                        <Icon size={18} strokeWidth={2.5} />
                                                    </div>
                                                    <div>
                                                        <span className="dashboard-configure-shortcut-label">{shortcut.label}</span>
                                                    </div>
                                                </div>

                                                {/* Checkbox Switch Indicator */}
                                                <div style={{
                                                    width: '22px',
                                                    height: '22px',
                                                    borderRadius: '7px',
                                                    border: '2.5px solid',
                                                    borderColor: isActive ? shortcut.color : 'var(--dm-muted, #CBD5E1)',
                                                    background: isActive ? shortcut.color : 'transparent',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
                                                }}>
                                                    {isActive && <Plus size={14} strokeWidth={3.5} color="white" style={{ transform: 'rotate(45deg)' }} />}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {shortcutSaveError && (
                                    <p role="alert" style={{ color: 'var(--accent-error, #B91C1C)', flexShrink: 0, marginBottom: '0.75rem' }}>{shortcutSaveError}</p>
                                )}
                                <div style={{ display: 'flex', flexShrink: 0, gap: '0.75rem' }}>
                                    <button
                                        type="button"
                                        onClick={closeShortcuts}
                                        style={{ padding: '0.75rem', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-color)', color: 'var(--text-muted)', fontWeight: '750', fontSize: '0.88rem', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={saveShortcuts}
                                        disabled={!hasShortcutChanges}
                                        style={{
                                            flex: 1,
                                            padding: '0.75rem',
                                            borderRadius: '12px',
                                            background: 'var(--primary-gradient)',
                                            color: 'white',
                                            fontWeight: '800',
                                            fontSize: '0.88rem',
                                            border: 'none',
                                            cursor: hasShortcutChanges ? 'pointer' : 'not-allowed',
                                            opacity: hasShortcutChanges ? 1 : 0.6,
                                            boxShadow: '0 10px 20px -5px rgba(27, 107, 58, 0.35)',
                                            letterSpacing: '0.2px'
                                        }}
                                    >
                                        Save Configuration
                                    </button>
                                </div>
                            </Motion.div>
                        </Motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </div>
    );
};

export default function BooksDashboard() {
    const { user, isSwitchingAccount } = useAuth();
    const uid = user?.id || user?._id || user?.email || 'guest';
    return <AccountBooksDashboard key={uid} uid={uid} isSwitchingAccount={isSwitchingAccount} />;
}
