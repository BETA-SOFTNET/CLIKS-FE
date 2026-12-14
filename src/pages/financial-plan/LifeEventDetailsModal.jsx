import { paymentInfo } from './planRecords';
import SavedPlanFields from './SavedPlanFields';
import PlanProgress from './PlanProgress';
import FundingChart from './FundingChart';
import { useCurrency } from '../../context';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
    X,
    CheckCircle2,
    Plus,
    Pencil,
    Trash2,
    AlertTriangle,
    Download,
    Wallet,
    Target,
    Receipt,
    Calendar,
} from 'lucide-react';
import {
    calculateLifeEventMetrics,
    safeNum,
} from './lifeEventCalculations';

const DETAILS_TABS = [
    { id: 'overview', label: 'Plan Overview' },
    { id: 'progress', label: 'Update Progress' },
    { id: 'budget', label: 'Budget Breakdown' },
    { id: 'contributions', label: 'Savings Contributions' },
    { id: 'payments', label: 'Upcoming Payments' },
];

const LifeEventDetailsModal = ({
    event,
    initialTab = 'overview',
    onClose,
    wallets = [],
    goals = [],
    accounts = [],
    expenses = [],
    plannedPayments = [],
    onToggleCompleted,
    onCreateBudgetItem,
    onUpdateBudgetItem,
    onDeleteBudgetItem,
    onCreateContribution,
    onUpdateContribution,
    onDeleteContribution,
    onSchedulePayment,
    onMarkPaymentPaid,
    onDeletePayment,
    isMutating = false,
}) => {
    const { formatCurrency } = useCurrency();
    const [busy, setBusy] = useState(false);
    const [activeTab, setActiveTab] = useState(initialTab);
    const [actionError, setActionError] = useState('');

    // Budget item form state
    const [editingBudgetId, setEditingBudgetId] = useState(null);
    const [budgetForm, setBudgetForm] = useState({
        name: '',
        plannedAmount: '',
        actualSpent: '',
        paymentStatus: 'Pending',
    });

    // Contribution form state
    const [editingContributionId, setEditingContributionId] = useState(null);
    const [contributionForm, setContributionForm] = useState({
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        source: '',
        notes: '',
    });

    // Payment form state
    const [paymentForm, setPaymentForm] = useState({
        name: '',
        amount: '',
        dueDate: new Date().toISOString().slice(0, 10),
        recipient: '',
        status: 'Pending',
    });

    useEffect(() => {
        if (!event) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !isMutating) onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [event, isMutating, onClose]);

    if (!event) return null;

    const eventId = event.id ?? event._id;
    const budgetItems = Array.isArray(event.budgetItems || event.budget_items)
        ? (event.budgetItems || event.budget_items)
        : [];
    const contributions = Array.isArray(event.contributions) ? event.contributions : [];

    const linkedWallet = wallets.find((w) => String(w.id || w._id) === String(event.walletId ?? event.wallet_id));
    const linkedGoal = goals.find((g) => String(g.id || g._id) === String(event.goalId ?? event.goal_id));

    const linkedExpenses = expenses.filter(
        (exp) => String(exp.life_event_id ?? exp.lifeEventId ?? '') === String(eventId)
    );

    const eventPayments = plannedPayments.filter(
        (p) => String(p.life_event_id ?? p.lifeEventId ?? '') === String(eventId)
    );

    const metrics = event.metrics ?? calculateLifeEventMetrics({
        estimatedBudget: event.estimatedBudget ?? event.estimated_budget,
        alreadySaved: event.alreadySaved ?? event.already_saved,
        contributions,
        budgetItems,
        linkedExpenses,
        targetDate: event.targetDate ?? event.target_date,
        isCompleted: Boolean(event.isCompleted ?? event.is_completed),
    });

    const runAction = async action => {
        if (busy || isMutating) return;
        setBusy(true);
        setActionError('');
        try {
            await action();
        } catch (err) {
            setActionError(err?.message || 'Unable to update this plan.');
        } finally {
            setBusy(false);
        }
    };

    const handleBudgetSubmit = async (e) => {
        e.preventDefault();
        if (isMutating || busy) return;
        const original = budgetItems.find(item => (item.id ?? item._id) === editingBudgetId);
        const previous = paymentInfo(original || {});
        const planned = safeNum(budgetForm.plannedAmount, -1);
        const actual = budgetForm.actualSpent === '' ? 0 : safeNum(budgetForm.actualSpent, -1);
        if (previous.fromSavings && actual > metrics.totalSaved + previous.amount) {
            setActionError('This payment exceeds available savings.');
            return;
        }
        if (!budgetForm.name.trim() || planned < 0 || actual < 0) {
            setActionError('Please enter a valid expense name and non-negative amounts.');
            return;
        }
        setActionError('');
        setBusy(true);
        try {
            const payload = {
                name: previous.prefix + budgetForm.name.trim(),
                plannedAmount: planned,
                actualSpent: actual,
                paymentStatus: budgetForm.paymentStatus,
            };
            if (editingBudgetId != null) {
                await onUpdateBudgetItem(eventId, editingBudgetId, payload);
            } else {
                await onCreateBudgetItem(eventId, payload);
            }
            setEditingBudgetId(null);
            setBudgetForm({ name: '', plannedAmount: '', actualSpent: '', paymentStatus: 'Pending' });
        } catch (err) {
            setActionError(err?.response?.data?.message || err?.message || 'Failed to save budget item.');
        } finally {
            setBusy(false);
        }
    };

    const handleContributionSubmit = async (e) => {
        e.preventDefault();
        if (isMutating || busy) return;
        const amt = safeNum(contributionForm.amount, 0);
        const original = contributions.find(item => (item.id ?? item._id) === editingContributionId);
        if (original && safeNum(original.amount) > metrics.totalSaved + amt) {
            setActionError('This contribution already funds recorded payments.');
            return;
        }
        if (amt <= 0 || !contributionForm.date) {
            setActionError('Please enter a contribution amount greater than zero and a valid date.');
            return;
        }
        setActionError('');
        setBusy(true);
        try {
            const payload = {
                amount: amt,
                date: contributionForm.date,
                source: contributionForm.source || 'Primary Account',
                notes: contributionForm.notes.trim(),
            };
            if (editingContributionId != null) {
                await onUpdateContribution(eventId, editingContributionId, payload);
            } else {
                await onCreateContribution(eventId, payload);
            }
            setEditingContributionId(null);
            setContributionForm({
                amount: '',
                date: new Date().toISOString().slice(0, 10),
                source: '',
                notes: '',
            });
        } catch (err) {
            setActionError(err?.response?.data?.message || err?.message || 'Failed to save contribution.');
        } finally {
            setBusy(false);
        }
    };

    const handlePaymentSubmit = async (e) => {
        e.preventDefault();
        if (isMutating || busy) return;
        const amt = safeNum(paymentForm.amount, 0);
        if (!paymentForm.name.trim() || amt <= 0 || !paymentForm.dueDate) {
            setActionError('Please enter payment name, amount greater than zero, and due date.');
            return;
        }
        setActionError('');
        setBusy(true);
        try {
            await onSchedulePayment(eventId, {
                name: paymentForm.name.trim(),
                amount: amt,
                due_date: paymentForm.dueDate,
                recipient: paymentForm.recipient.trim(),
                status: paymentForm.status,
                category: event.category || 'Life Event',
                type: 'SEND',
                life_event_id: eventId,
            });
            setPaymentForm({
                name: '',
                amount: '',
                dueDate: new Date().toISOString().slice(0, 10),
                recipient: '',
                status: 'Pending',
            });
        } catch (err) {
            setActionError(err?.response?.data?.message || err?.message || 'Failed to schedule payment.');
        } finally {
            setBusy(false);
        }
    };

    const handleExportReportCsv = () => {
        const rows = [
            ['My Plans Report', event.name || event.event_name],
            ['Category', event.category],
            ['Target Date', (event.targetDate || event.target_date || '').slice(0, 10)],
            ['Status', metrics.status],
            ['Estimated Budget', metrics.estimatedBudget],
            ['Total Saved', metrics.totalSaved],
            ['Remaining Funding Requirement', metrics.fundingRemaining],
            ['Actual Expenses', metrics.actualExpenses],
            ['Remaining Event Budget', metrics.remainingEventBudget],
            ['Funding Readiness (%)', metrics.readiness.toFixed(1)],
            [],
            ['Budget Breakdown', 'Planned Amount', 'Actual Spent', 'Remaining', 'Status'],
            ...budgetItems.map((b) => {
                const p = safeNum(b.plannedAmount ?? b.planned_amount);
                const a = safeNum(b.actualSpent ?? b.actual_spent);
                return [b.name, p, a, p - a, b.paymentStatus || b.payment_status || 'Pending'];
            }),
            [],
            ['Savings Contributions', 'Date', 'Source', 'Amount', 'Notes'],
            ...contributions.map((c) => [c.id || '', (c.date || '').slice(0, 10), c.source || '', safeNum(c.amount), c.notes || '']),
            [],
            ['Upcoming Payments', 'Due Date', 'Recipient', 'Amount', 'Status'],
            ...eventPayments.map((p) => [p.name || p.title, (p.due_date || p.dueDate || '').slice(0, 10), p.recipient || '', safeNum(p.amount), p.status || 'Pending']),
        ];

        const csv = rows
            .map((r) =>
                r
                    .map((cell) => {
                        const s = String(cell ?? '');
                        return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
                    })
                    .join(',')
            )
            .join('\n');

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Plan_Report_${String(event.name || 'Event').replace(/\s+/g, '_')}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const sourceOptions = [
        ...wallets.map((w) => `Wallet: ${w.name || w.title}`),
        ...accounts.map((a) => `Account: ${a.name || a.account_name || a.bank_name}`),
    ];

    return createPortal(
        <div
            role="presentation"
            onClick={() => !isMutating && onClose()}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.55)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
                zIndex: 10000,
            }}
        >
            <div
                className="plan-details-dialog"
                role="dialog"
                aria-modal="true"
                aria-label={`${event.name || 'Event'} Plan Details`}
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'var(--card-bg, #FFFFFF)',
                    color: 'var(--text-main, #0F172A)',
                    borderRadius: '20px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    width: '100%',
                    maxWidth: '860px',
                    maxHeight: '92vh',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
                }}
            >
                {/* Header */}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '1.1rem 1.4rem',
                        borderBottom: '1px solid var(--border-color, #E2E8F0)',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                    }}
                >
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 850 }}>
                            {event.name || event.event_name}
                        </h3>
                        <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                            {event.category} • Target: {(event.targetDate || event.target_date || '').slice(0, 10)} • Status: <strong>{metrics.status}</strong>
                        </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <button
                            type="button"
                            onClick={handleExportReportCsv}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.48rem 0.85rem',
                                borderRadius: '9px',
                                border: '1px solid #CBD5E1',
                                background: '#FFFFFF',
                                color: '#334155',
                                fontWeight: 750,
                                fontSize: '0.76rem',
                                cursor: 'pointer',
                            }}
                        >
                            <Download size={14} /> Export Report
                        </button>
                        <button
                            type="button"
                            disabled={isMutating || busy || event.unreadable}
                            onClick={() => runAction(() => onToggleCompleted(event))}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.48rem 0.85rem',
                                borderRadius: '9px',
                                border: 'none',
                                background: metrics.status === 'Completed' ? '#475569' : '#1B6B3A',
                                color: '#FFFFFF',
                                fontWeight: 800,
                                fontSize: '0.76rem',
                                cursor: 'pointer',
                            }}
                        >
                            <CheckCircle2 size={14} />
                            {metrics.status === 'Completed' ? 'Reopen Plan' : 'Mark Completed'}
                        </button>
                        <button
                            type="button"
                            aria-label="Close event details"
                            onClick={onClose}
                            style={{
                                border: 'none',
                                background: 'var(--bg-color, #F1F5F9)',
                                borderRadius: '10px',
                                padding: '0.45rem',
                                cursor: 'pointer',
                                color: 'var(--text-muted, #64748B)',
                                display: 'flex',
                            }}
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Inner Tabs */}
                <div
                    style={{
                        display: 'flex',
                        gap: '0.4rem',
                        padding: '0.65rem 1.4rem',
                        borderBottom: '1px solid var(--border-color, #E2E8F0)',
                        background: 'var(--bg-color, #F8FAFC)',
                        overflowX: 'auto',
                        flexShrink: 0,
                    }}
                >
                    {DETAILS_TABS.filter(t => !event.unreadable || t.id === 'overview').map((t) => {
                        const active = activeTab === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                    setActiveTab(t.id);
                                    setActionError('');
                                }}
                                style={{
                                    padding: '0.48rem 0.9rem',
                                    borderRadius: '9px',
                                    border: 'none',
                                    background: active ? '#1B6B3A' : '#FFFFFF',
                                    color: active ? '#FFFFFF' : '#475569',
                                    fontWeight: 800,
                                    fontSize: '0.78rem',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {t.label}
                            </button>
                        );
                    })}
                </div>

                {/* Scrollable Body */}
                <div style={{ padding: '1.25rem 1.4rem', overflowY: 'auto', flex: 1 }}>
                    {actionError && (
                        <div role="alert" style={{ padding: '0.65rem 0.9rem', marginBottom: '1rem', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', fontSize: '0.8rem', fontWeight: 700 }}>
                            {actionError}
                        </div>
                    )}

                    {activeTab === 'progress' && (
                        <PlanProgress event={event} addSavings={onCreateContribution} addPayment={onCreateBudgetItem} />
                    )}
                    {activeTab === 'overview' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.85rem' }}>
                                {[
                                    ['Estimated Budget', formatCurrency(metrics.estimatedBudget), '#0F172A'],
                                    ['Total Saved', formatCurrency(metrics.totalSaved), '#059669'],
                                    ['Remaining Funding', formatCurrency(metrics.fundingRemaining), '#D97706'],
                                    ['Actual Expenses', formatCurrency(metrics.actualExpenses), '#DC2626'],
                                    ['Remaining Event Budget', formatCurrency(metrics.remainingEventBudget), metrics.remainingEventBudget < 0 ? '#DC2626' : '#1B6B3A'],
                                    ['Funding Readiness', metrics.readiness.toFixed(1) + '%', '#2563EB'],
                                    ['Payment Progress', (metrics.estimatedBudget ? Math.min(100, metrics.actualExpenses / metrics.estimatedBudget * 100) : 0).toFixed(1) + '%', '#1B6B3A'],
                                    ...(event.result?.estimate ? [
                                        ['Estimated Loan EMI', formatCurrency(event.result.estimate.emi), '#2563EB'],
                                        ['Total Loan Interest', formatCurrency(event.result.estimate.interest), '#2563EB'],
                                        ['Total Repayment', formatCurrency(event.result.estimate.repayment), '#2563EB'],
                                    ] : []),
                                ].map(([lbl, val, col]) => (
                                    <div key={lbl} style={{ padding: '0.9rem', borderRadius: '14px', border: '1px solid var(--border-color, #E2E8F0)', background: 'var(--bg-color, #F8FAFC)' }}>
                                        <div style={{ fontSize: '0.7rem', fontWeight: 750, color: 'var(--text-muted, #64748B)', textTransform: 'uppercase' }}>{lbl}</div>
                                        <div style={{ fontSize: '1.05rem', fontWeight: 900, color: col, marginTop: '4px' }}>{val}</div>
                                    </div>
                                ))}
                            </div>

                            <div style={{ padding: '1rem', borderRadius: '14px', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 800, marginBottom: '0.45rem' }}>
                                    <span>Available Savings Progress</span>
                                    <span>{metrics.savingsProgress.toFixed(1)}% ({metrics.timeRemainingLabel})</span>
                                </div>
                                <div style={{ height: '10px', borderRadius: '999px', background: '#E2E8F0', overflow: 'hidden' }}>
                                    <div style={{ width: `${metrics.savingsProgress}%`, height: '100%', background: 'linear-gradient(90deg, #10B981, #1B6B3A)', borderRadius: '999px' }} />
                                </div>
                            </div>

                            {event.draft && <SavedPlanFields draft={event.draft} />}
                            {event.result && <section>
                                <h3>Financial Breakdown</h3>
                                <FundingChart result={event.result} formatCurrency={formatCurrency} category={event.category} />
                                {event.result.excess > 0 && <p>Excess Funding: {formatCurrency(event.result.excess)}</p>}
                            </section>}
                            {(linkedWallet || linkedGoal || event.notes) && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                                    {linkedWallet && (
                                        <div style={{ padding: '0.85rem', borderRadius: '12px', border: '1px solid var(--border-color, #E2E8F0)', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                            <Wallet size={18} color="#1B6B3A" />
                                            <div>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 700 }}>Linked Purpose Wallet</div>
                                                <div style={{ fontSize: '0.86rem', fontWeight: 800 }}>{linkedWallet.name || linkedWallet.title} ({formatCurrency(linkedWallet.current_amount ?? 0)})</div>
                                            </div>
                                        </div>
                                    )}
                                    {linkedGoal && (
                                        <div style={{ padding: '0.85rem', borderRadius: '12px', border: '1px solid var(--border-color, #E2E8F0)', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                            <Target size={18} color="#2563EB" />
                                            <div>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 700 }}>Linked Financial Goal</div>
                                                <div style={{ fontSize: '0.86rem', fontWeight: 800 }}>{linkedGoal.title || linkedGoal.name} ({formatCurrency(linkedGoal.current_amount ?? 0)})</div>
                                            </div>
                                        </div>
                                    )}
                                    {event.notes && (
                                        <div style={{ padding: '0.85rem', borderRadius: '12px', border: '1px solid var(--border-color, #E2E8F0)', gridColumn: '1 / -1' }}>
                                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 700, marginBottom: '2px' }}>Notes / Description</div>
                                            <div style={{ fontSize: '0.84rem' }}>{event.notes}</div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'budget' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {metrics.isBudgetExceeded && (
                                <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.75rem 1rem', borderRadius: '12px', background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '0.8rem', fontWeight: 750 }}>
                                    <AlertTriangle size={16} />
                                    <span>
                                        Total allocated budget ({formatCurrency(metrics.plannedAllocatedBudget)}) exceeds the estimated event budget ({formatCurrency(metrics.estimatedBudget)}).
                                    </span>
                                </div>
                            )}

                            <form onSubmit={handleBudgetSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.6rem', padding: '0.9rem', borderRadius: '12px', background: 'var(--bg-color, #F8FAFC)', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                <input
                                    type="text"
                                    required
                                    placeholder="Expense / Category Name *"
                                    value={budgetForm.name}
                                    onChange={(e) => setBudgetForm((p) => ({ ...p, name: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    required
                                    placeholder="Planned *"
                                    value={budgetForm.plannedAmount}
                                    onChange={(e) => setBudgetForm((p) => ({ ...p, plannedAmount: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    placeholder="Actual Spent"
                                    value={budgetForm.actualSpent}
                                    onChange={(e) => setBudgetForm((p) => ({ ...p, actualSpent: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <select
                                    value={budgetForm.paymentStatus}
                                    onChange={(e) => setBudgetForm((p) => ({ ...p, paymentStatus: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', background: '#FFFFFF' }}
                                >
                                    <option value="Pending">Pending</option>
                                    <option value="Partial">Partial</option>
                                    <option value="Paid">Paid</option>
                                </select>
                                <button
                                    type="submit"
                                    disabled={isMutating || busy}
                                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.55rem 0.85rem', borderRadius: '8px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
                                >
                                    <Plus size={14} /> {editingBudgetId != null ? 'Update Item' : 'Add Item'}
                                </button>
                            </form>

                            <div style={{ overflowX: 'auto', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                    <thead>
                                        <tr style={{ background: 'var(--bg-color, #F8FAFC)', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                                            {['Expense Name', 'Planned', 'Actual Spent', 'Remaining', 'Status', 'Actions'].map((h) => (
                                                <th key={h} style={{ padding: '0.65rem 0.8rem', textAlign: h === 'Actions' ? 'right' : 'left', fontSize: '0.7rem', textTransform: 'uppercase', color: '#64748B' }}>{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {budgetItems.length === 0 ? (
                                            <tr><td colSpan={6} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B' }}>No budget items added yet.</td></tr>
                                        ) : (
                                            budgetItems.map((item) => {
                                                const itemId = item.id ?? item._id;
                                                const p = safeNum(item.plannedAmount ?? item.planned_amount);
                                                const a = safeNum(item.actualSpent ?? item.actual_spent);
                                                return (
                                                    <tr key={itemId} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.65rem 0.8rem', fontWeight: 750 }}>{item.name}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{formatCurrency(p)}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{formatCurrency(a)}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem', fontWeight: 750, color: p - a < 0 ? '#DC2626' : '#059669' }}>{formatCurrency(p - a)}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{item.paymentStatus || item.payment_status || 'Pending'}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem', textAlign: 'right' }}>
                                                            <button
                                                                type="button"
                                                                aria-label={`Edit ${item.name}`}
                                                                onClick={() => {
                                                                    setEditingBudgetId(itemId);
                                                                    setBudgetForm({
                                                                        name: paymentInfo(item).label || '',
                                                                        plannedAmount: String(p),
                                                                        actualSpent: String(a),
                                                                        paymentStatus: item.paymentStatus || item.payment_status || 'Pending',
                                                                    });
                                                                }}
                                                                style={{ border: 'none', background: 'transparent', color: '#1B6B3A', cursor: 'pointer', marginRight: '0.4rem' }}
                                                            >
                                                                <Pencil size={14} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                aria-label={`Delete ${item.name}`}
                                                                onClick={() => runAction(() => onDeleteBudgetItem(eventId, itemId))}
                                                                style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer' }}
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {linkedExpenses.length > 0 && (
                                <div style={{ padding: '0.85rem', borderRadius: '12px', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                                        <Receipt size={15} /> Linked Recorded Expenses ({linkedExpenses.length})
                                    </div>
                                    {linkedExpenses.map((exp) => (
                                        <div key={exp.id || exp._id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '0.35rem 0', borderBottom: '1px solid #F1F5F9' }}>
                                            <span>{exp.title || exp.expense_name}</span>
                                            <strong>{formatCurrency(exp.amount ?? exp.expense_amount)}</strong>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'contributions' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted, #64748B)' }}>
                                Savings contributions update event funding progress without duplicating income or expense transactions.
                            </p>
                            <form onSubmit={handleContributionSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.6rem', padding: '0.9rem', borderRadius: '12px', background: 'var(--bg-color, #F8FAFC)', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                <input
                                    type="number"
                                    min="1"
                                    step="any"
                                    required
                                    placeholder="Amount *"
                                    value={contributionForm.amount}
                                    onChange={(e) => setContributionForm((p) => ({ ...p, amount: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <input
                                    type="date"
                                    required
                                    value={contributionForm.date}
                                    onChange={(e) => setContributionForm((p) => ({ ...p, date: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <select
                                    value={contributionForm.source}
                                    onChange={(e) => setContributionForm((p) => ({ ...p, source: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', background: '#FFFFFF' }}
                                >
                                    <option value="">Source Wallet / Account</option>
                                    {sourceOptions.map((src) => (
                                        <option key={src} value={src}>{src}</option>
                                    ))}
                                </select>
                                <input
                                    type="text"
                                    placeholder="Notes (optional)"
                                    value={contributionForm.notes}
                                    onChange={(e) => setContributionForm((p) => ({ ...p, notes: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <button
                                    type="submit"
                                    disabled={isMutating || busy}
                                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.55rem 0.85rem', borderRadius: '8px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
                                >
                                    <Plus size={14} /> {editingContributionId != null ? 'Update' : 'Add Contribution'}
                                </button>
                            </form>

                            <div style={{ overflowX: 'auto', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                    <thead>
                                        <tr style={{ background: 'var(--bg-color, #F8FAFC)', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                                            {['Date', 'Source', 'Amount', 'Notes', 'Actions'].map((h) => (
                                                <th key={h} style={{ padding: '0.65rem 0.8rem', textAlign: h === 'Actions' ? 'right' : 'left', fontSize: '0.7rem', textTransform: 'uppercase', color: '#64748B' }}>{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {contributions.length === 0 ? (
                                            <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B' }}>No savings contributions recorded yet.</td></tr>
                                        ) : (
                                            contributions.map((c) => {
                                                const cid = c.id ?? c._id;
                                                return (
                                                    <tr key={cid} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{(c.date || '').slice(0, 10)}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{c.source || 'Primary Account'}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem', fontWeight: 800, color: '#059669' }}>{formatCurrency(c.amount)}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{c.notes || '—'}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem', textAlign: 'right' }}>
                                                            <button
                                                                type="button"
                                                                aria-label="Edit contribution"
                                                                onClick={() => {
                                                                    setEditingContributionId(cid);
                                                                    setContributionForm({
                                                                        amount: String(safeNum(c.amount)),
                                                                        date: (c.date || '').slice(0, 10),
                                                                        source: c.source || '',
                                                                        notes: c.notes || '',
                                                                    });
                                                                }}
                                                                style={{ border: 'none', background: 'transparent', color: '#1B6B3A', cursor: 'pointer', marginRight: '0.4rem' }}
                                                            >
                                                                <Pencil size={14} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                aria-label="Delete contribution"
                                                                onClick={() => runAction(() => {
                                                                    if (safeNum(c.amount) > metrics.totalSaved) throw new Error('This contribution already funds recorded payments.');
                                                                    return onDeleteContribution(eventId, cid);
                                                                })}
                                                                style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer' }}
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === 'payments' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted, #64748B)' }}>
                                Scheduled payments sync with Payment Planner and are not counted as completed expenses until marked paid.
                            </p>
                            <form onSubmit={handlePaymentSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.6rem', padding: '0.9rem', borderRadius: '12px', background: 'var(--bg-color, #F8FAFC)', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                <input
                                    type="text"
                                    required
                                    placeholder="Payment Name *"
                                    value={paymentForm.name}
                                    onChange={(e) => setPaymentForm((p) => ({ ...p, name: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <input
                                    type="number"
                                    min="1"
                                    step="any"
                                    required
                                    placeholder="Amount *"
                                    value={paymentForm.amount}
                                    onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <input
                                    type="date"
                                    required
                                    value={paymentForm.dueDate}
                                    onChange={(e) => setPaymentForm((p) => ({ ...p, dueDate: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <input
                                    type="text"
                                    placeholder="Recipient / Vendor"
                                    value={paymentForm.recipient}
                                    onChange={(e) => setPaymentForm((p) => ({ ...p, recipient: e.target.value }))}
                                    style={{ padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                />
                                <button
                                    type="submit"
                                    disabled={isMutating || busy}
                                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.55rem 0.85rem', borderRadius: '8px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
                                >
                                    <Calendar size={14} /> Schedule Payment
                                </button>
                            </form>

                            <div style={{ overflowX: 'auto', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                    <thead>
                                        <tr style={{ background: 'var(--bg-color, #F8FAFC)', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                                            {['Payment Name', 'Recipient', 'Due Date', 'Amount', 'Status', 'Actions'].map((h) => (
                                                <th key={h} style={{ padding: '0.65rem 0.8rem', textAlign: h === 'Actions' ? 'right' : 'left', fontSize: '0.7rem', textTransform: 'uppercase', color: '#64748B' }}>{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {eventPayments.length === 0 ? (
                                            <tr><td colSpan={6} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B' }}>No scheduled payments for this event.</td></tr>
                                        ) : (
                                            eventPayments.map((p) => {
                                                const pid = p.id ?? p._id;
                                                const isPaid = String(p.status).toUpperCase() === 'PAID';
                                                return (
                                                    <tr key={pid} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.65rem 0.8rem', fontWeight: 750 }}>{p.name || p.title}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{p.recipient || p.person?.name || '—'}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{(p.due_date || p.dueDate || '').slice(0, 10)}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem', fontWeight: 800 }}>{formatCurrency(p.amount)}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem' }}>{isPaid ? 'Paid' : (p.status || 'Pending')}</td>
                                                        <td style={{ padding: '0.65rem 0.8rem', textAlign: 'right' }}>
                                                            {!isPaid && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => runAction(() => onMarkPaymentPaid(pid))}
                                                                    style={{ border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#065F46', borderRadius: '6px', padding: '0.25rem 0.55rem', fontSize: '0.72rem', fontWeight: 750, cursor: 'pointer', marginRight: '0.4rem' }}
                                                                >
                                                                    Mark Paid
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                aria-label="Delete scheduled payment"
                                                                onClick={() => runAction(() => onDeletePayment(pid))}
                                                                style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer' }}
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default LifeEventDetailsModal;
