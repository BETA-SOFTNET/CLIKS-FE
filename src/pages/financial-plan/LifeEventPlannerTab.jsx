import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Plus,
    Search,
    Heart,
    Baby,
    GraduationCap,
    Home,
    Car,
    Briefcase,
    HeartPulse,
    Plane,
    Sparkles,
    Calendar,
    Wallet,
    PiggyBank,
    Clock,
    Eye,
    Pencil,
    Trash2,
    RefreshCw,
} from 'lucide-react';
import {
    lifeEventsService,
    goalWalletService,
    financePlusService,
    accountsService,
    expensesService,
    plannedPaymentsService,
} from '../../services';
import { customConfirm } from '../../utils/customConfirm';
import AddLifeEventModal from './AddLifeEventModal';
import LifeEventDetailsModal from './LifeEventDetailsModal';
import {
    LIFE_EVENT_CATEGORIES,
    LIFE_EVENT_STATUSES,
    calculateLifeEventMetrics,
    computeLifeEventsSummary,
    formatInr,
} from './lifeEventCalculations';

const CATEGORY_ICONS = {
    Marriage: Heart,
    Childbirth: Baby,
    Education: GraduationCap,
    'House Purchase': Home,
    'Vehicle Purchase': Car,
    Retirement: Briefcase,
    'Medical Planning': HeartPulse,
    Travel: Plane,
    'Other Events': Sparkles,
};

const STATUS_BADGE_STYLES = {
    'Not Started': { bg: '#F1F5F9', color: '#475569' },
    'In Progress': { bg: '#DBEAFE', color: '#1D4ED8' },
    'Fully Funded': { bg: '#DCF2E4', color: '#1B6B3A' },
    Overdue: { bg: '#FEE2E2', color: '#DC2626' },
    Completed: { bg: '#D1FAE5', color: '#065F46' },
};

const normalizeList = (res, key) => {
    if (Array.isArray(res)) return res;
    if (key && Array.isArray(res?.[key])) return res[key];
    if (Array.isArray(res?.data)) return res.data;
    if (key && Array.isArray(res?.data?.[key])) return res.data[key];
    return [];
};

const LifeEventPlannerTab = () => {
    const queryClient = useQueryClient();
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);
    const [selectedEventId, setSelectedEventId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [modalError, setModalError] = useState('');
    const [feedback, setFeedback] = useState(null);

    const eventsQuery = useQuery({
        queryKey: ['life-events'],
        queryFn: () => lifeEventsService.getLifeEvents(),
        retry: false,
    });

    const walletsQuery = useQuery({
        queryKey: ['goal-wallets'],
        queryFn: () => goalWalletService.getWallets(),
        retry: false,
    });

    const goalsQuery = useQuery({
        queryKey: ['goals'],
        queryFn: () => financePlusService.getGoals(),
        retry: false,
    });

    const accountsQuery = useQuery({
        queryKey: ['accounts'],
        queryFn: () => accountsService.getAccounts(),
        retry: false,
    });

    const expensesQuery = useQuery({
        queryKey: ['expenses'],
        queryFn: () => expensesService.getExpenses(),
        retry: false,
    });

    const paymentsQuery = useQuery({
        queryKey: ['planned-payments'],
        queryFn: () => plannedPaymentsService.getPayments(),
        retry: false,
    });

    const rawEvents = useMemo(() => normalizeList(eventsQuery.data, 'events'), [eventsQuery.data]);
    const wallets = useMemo(() => normalizeList(walletsQuery.data, 'wallets'), [walletsQuery.data]);
    const goals = useMemo(() => normalizeList(goalsQuery.data, 'goals'), [goalsQuery.data]);
    const accounts = useMemo(() => normalizeList(accountsQuery.data, 'accounts'), [accountsQuery.data]);
    const expenses = useMemo(() => normalizeList(expensesQuery.data, 'expenses'), [expensesQuery.data]);
    const plannedPayments = useMemo(() => normalizeList(paymentsQuery.data), [paymentsQuery.data]);

    const eventsWithMetrics = useMemo(
        () =>
            rawEvents.map((ev) => {
                const evId = ev.id ?? ev._id;
                const linkedExpenses = expenses.filter(
                    (exp) => String(exp.life_event_id ?? exp.lifeEventId ?? '') === String(evId)
                );
                const metrics = calculateLifeEventMetrics({
                    estimatedBudget: ev.estimatedBudget ?? ev.estimated_budget,
                    alreadySaved: ev.alreadySaved ?? ev.already_saved,
                    contributions: ev.contributions || [],
                    budgetItems: ev.budgetItems || ev.budget_items || [],
                    linkedExpenses,
                    targetDate: ev.targetDate ?? ev.target_date,
                    isCompleted: Boolean(ev.isCompleted ?? ev.is_completed),
                });
                return { ...ev, metrics };
            }),
        [rawEvents, expenses]
    );

    const summary = useMemo(() => computeLifeEventsSummary(eventsWithMetrics), [eventsWithMetrics]);

    const filteredEvents = useMemo(
        () =>
            eventsWithMetrics.filter((ev) => {
                const name = String(ev.name || ev.event_name || '').toLowerCase();
                const cat = String(ev.category || '');
                const matchesSearch = !searchTerm.trim() || name.includes(searchTerm.trim().toLowerCase()) || cat.toLowerCase().includes(searchTerm.trim().toLowerCase());
                const matchesCategory = categoryFilter === 'ALL' || cat === categoryFilter;
                const matchesStatus = statusFilter === 'ALL' || ev.metrics.status === statusFilter;
                return matchesSearch && matchesCategory && matchesStatus;
            }),
        [eventsWithMetrics, searchTerm, categoryFilter, statusFilter]
    );

    const selectedEvent = useMemo(
        () => eventsWithMetrics.find((ev) => String(ev.id ?? ev._id) === String(selectedEventId)) || null,
        [eventsWithMetrics, selectedEventId]
    );

    const refreshAll = () => {
        queryClient.invalidateQueries({ queryKey: ['life-events'] });
        queryClient.invalidateQueries({ queryKey: ['planned-payments'] });
    };

    const saveEventMutation = useMutation({
        mutationFn: ({ id, payload }) =>
            id != null ? lifeEventsService.updateLifeEvent(id, payload) : lifeEventsService.createLifeEvent(payload),
        onSuccess: (_data, variables) => {
            refreshAll();
            setIsAddModalOpen(false);
            setEditingEvent(null);
            setModalError('');
            setFeedback({
                type: 'success',
                text: variables.id != null ? 'Life event updated successfully.' : 'Life event created successfully.',
            });
        },
        onError: (err) => {
            setModalError(err?.response?.data?.message || err?.message || 'Unable to save life event.');
        },
    });

    const deleteEventMutation = useMutation({
        mutationFn: (id) => lifeEventsService.deleteLifeEvent(id),
        onSuccess: (_data, deletedId) => {
            refreshAll();
            if (String(selectedEventId) === String(deletedId)) {
                setSelectedEventId(null);
            }
            setFeedback({ type: 'success', text: 'Life event deleted.' });
        },
        onError: (err) => {
            setFeedback({
                type: 'error',
                text: err?.response?.data?.message || err?.message || 'Failed to delete life event.',
            });
        },
    });

    const handleDeleteEvent = async (ev) => {
        const id = ev.id ?? ev._id;
        const ok = await customConfirm(`Delete life event "${ev.name || ev.event_name}"? Linked wallet and expense records will remain preserved.`);
        if (ok) {
            deleteEventMutation.mutate(id);
        }
    };

    const handleToggleCompleted = async (ev) => {
        const id = ev.id ?? ev._id;
        const nextCompleted = !(ev.isCompleted ?? ev.is_completed);
        await lifeEventsService.updateLifeEvent(id, { isCompleted: nextCompleted, is_completed: nextCompleted });
        refreshAll();
    };

    const handleSchedulePayment = async (eventId, paymentPayload) => {
        try {
            await lifeEventsService.createEventPayment(eventId, paymentPayload);
        } catch (err) {
            // Fallback to plannedPaymentsService if nested endpoint is unavailable, preserving life_event_id link
            if (err?.response?.status === 404) {
                await plannedPaymentsService.createPayment(paymentPayload);
            } else {
                throw err;
            }
        }
        refreshAll();
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Top Sub-Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.9rem' }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 850, color: 'var(--text-main, #0F172A)' }}>
                        Life Event Planner
                    </h2>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.86rem', color: 'var(--text-muted, #64748B)', fontWeight: 500 }}>
                        Plan your finances for important life events and track your savings, budgets and expenses.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setEditingEvent(null);
                        setModalError('');
                        setIsAddModalOpen(true);
                    }}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.7rem 1.25rem',
                        borderRadius: '12px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                        color: '#FFFFFF',
                        fontWeight: 800,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        boxShadow: '0 8px 18px rgba(27, 107, 58, 0.22)',
                    }}
                >
                    <Plus size={18} /> Add Life Event
                </button>
            </div>

            {feedback && (
                <div
                    role="status"
                    style={{
                        padding: '0.7rem 1rem',
                        borderRadius: '12px',
                        background: feedback.type === 'error' ? '#FEF2F2' : '#ECFDF5',
                        border: `1px solid ${feedback.type === 'error' ? '#FECACA' : '#A7F3D0'}`,
                        color: feedback.type === 'error' ? '#DC2626' : '#065F46',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                    }}
                >
                    {feedback.text}
                </div>
            )}

            {/* 4 Summary Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                {[
                    { label: 'Upcoming Events', value: String(summary.upcomingEvents), icon: Calendar, color: '#1B6B3A', bg: '#DCF2E4' },
                    { label: 'Total Planned Budget', value: formatInr(summary.totalPlannedBudget), icon: Wallet, color: '#2563EB', bg: '#DBEAFE' },
                    { label: 'Total Saved', value: formatInr(summary.totalSaved), icon: PiggyBank, color: '#059669', bg: '#D1FAE5' },
                    { label: 'Remaining Amount', value: formatInr(summary.remainingAmount), icon: Clock, color: '#D97706', bg: '#FEF3C7' },
                ].map((card) => (
                    <div
                        key={card.label}
                        style={{
                            background: 'var(--card-bg, #FFFFFF)',
                            padding: '1.1rem',
                            borderRadius: '18px',
                            border: '1px solid var(--border-color, #E2E8F0)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                        }}
                    >
                        <div>
                            <p style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-muted, #64748B)', textTransform: 'uppercase', margin: 0 }}>
                                {card.label}
                            </p>
                            <h3 style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--text-main, #1E293B)', margin: '0.2rem 0 0' }}>
                                {card.value}
                            </h3>
                        </div>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: card.bg, color: card.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <card.icon size={22} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Search & Filters */}
            <div
                style={{
                    background: 'var(--card-bg, #FFFFFF)',
                    padding: '0.9rem 1.1rem',
                    borderRadius: '16px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    alignItems: 'center',
                }}
            >
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                    <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                    <input
                        type="text"
                        placeholder="Search life events..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 2.2rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                    />
                </div>
                <select
                    aria-label="Filter by category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    style={{ padding: '0.55rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.82rem', background: 'var(--card-bg, #FFFFFF)' }}
                >
                    <option value="ALL">All Categories</option>
                    {LIFE_EVENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                    ))}
                </select>
                <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={{ padding: '0.55rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.82rem', background: 'var(--card-bg, #FFFFFF)' }}
                >
                    <option value="ALL">All Statuses</option>
                    {LIFE_EVENT_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                    ))}
                </select>
            </div>

            {/* Events Content */}
            {eventsQuery.isLoading ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                    Loading life events...
                </div>
            ) : eventsQuery.isError ? (
                <div style={{ background: 'var(--card-bg, #FFFFFF)', borderRadius: '16px', border: '1px solid #FECACA', padding: '2rem', textAlign: 'center' }}>
                    <p style={{ margin: '0 0 0.75rem', color: '#DC2626', fontWeight: 700 }}>
                        {eventsQuery.error?.response?.data?.message || eventsQuery.error?.message || 'Unable to load life events from the backend.'}
                    </p>
                    <button
                        type="button"
                        onClick={() => eventsQuery.refetch()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.95rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontWeight: 750, cursor: 'pointer' }}
                    >
                        <RefreshCw size={14} /> Retry
                    </button>
                </div>
            ) : filteredEvents.length === 0 ? (
                <div style={{ background: 'var(--card-bg, #FFFFFF)', borderRadius: '16px', border: '1px dashed var(--border-color, #CBD5E1)', padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted, #64748B)' }}>
                    {rawEvents.length === 0
                        ? 'No life events planned yet. Click "+ Add Life Event" to start planning.'
                        : 'No life events match your current search or filter.'}
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
                    {filteredEvents.map((ev) => {
                        const evId = ev.id ?? ev._id;
                        const m = ev.metrics;
                        const CatIcon = CATEGORY_ICONS[ev.category] || Sparkles;
                        const badge = STATUS_BADGE_STYLES[m.status] || STATUS_BADGE_STYLES['Not Started'];
                        return (
                            <div
                                key={evId}
                                onClick={() => setSelectedEventId(evId)}
                                style={{
                                    background: 'var(--card-bg, #FFFFFF)',
                                    borderRadius: '18px',
                                    border: '1px solid var(--border-color, #E2E8F0)',
                                    padding: '1.15rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.85rem',
                                    cursor: 'pointer',
                                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                                        <div style={{ width: 40, height: 40, borderRadius: '11px', background: '#DCF2E4', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <CatIcon size={20} />
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 850, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {ev.name || ev.event_name}
                                            </h3>
                                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                                                {ev.category} • {(ev.targetDate || ev.target_date || '').slice(0, 10)}
                                            </div>
                                        </div>
                                    </div>
                                    <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 9px', borderRadius: '999px', background: badge.bg, color: badge.color, whiteSpace: 'nowrap' }}>
                                        {m.status}
                                    </span>
                                </div>

                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 750, marginBottom: '0.3rem' }}>
                                        <span>{formatInr(m.totalSaved)} saved of {formatInr(m.estimatedBudget)}</span>
                                        <span>{m.savingsProgress.toFixed(0)}%</span>
                                    </div>
                                    <div style={{ height: '8px', borderRadius: '999px', background: '#E2E8F0', overflow: 'hidden' }}>
                                        <div style={{ width: `${m.savingsProgress}%`, height: '100%', background: m.status === 'Overdue' ? '#DC2626' : '#1B6B3A', borderRadius: '999px' }} />
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', fontSize: '0.74rem', background: 'var(--bg-color, #F8FAFC)', padding: '0.6rem 0.75rem', borderRadius: '10px' }}>
                                    <div>
                                        <div style={{ color: '#64748B', fontWeight: 600 }}>Remaining</div>
                                        <div style={{ fontWeight: 800 }}>{formatInr(m.remainingAmount)}</div>
                                    </div>
                                    <div>
                                        <div style={{ color: '#64748B', fontWeight: 600 }}>Monthly Need</div>
                                        <div style={{ fontWeight: 800 }}>{m.isOverdue ? 'Overdue' : formatInr(m.requiredMonthlySavings)}</div>
                                    </div>
                                    <div>
                                        <div style={{ color: '#64748B', fontWeight: 600 }}>Timeline</div>
                                        <div style={{ fontWeight: 800 }}>{m.timeRemainingLabel}</div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.2rem' }} onClick={(e) => e.stopPropagation()}>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedEventId(evId)}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.85rem', borderRadius: '9px', border: 'none', background: '#ECFDF5', color: '#1B6B3A', fontWeight: 800, fontSize: '0.76rem', cursor: 'pointer' }}
                                    >
                                        <Eye size={14} /> View Plan
                                    </button>
                                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                                        <button
                                            type="button"
                                            aria-label={`Edit ${ev.name || ev.event_name}`}
                                            onClick={() => {
                                                setEditingEvent(ev);
                                                setModalError('');
                                                setIsAddModalOpen(true);
                                            }}
                                            style={{ border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#1B6B3A', borderRadius: '8px', padding: '0.4rem', cursor: 'pointer', display: 'inline-flex' }}
                                        >
                                            <Pencil size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Delete ${ev.name || ev.event_name}`}
                                            onClick={() => handleDeleteEvent(ev)}
                                            style={{ border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', borderRadius: '8px', padding: '0.4rem', cursor: 'pointer', display: 'inline-flex' }}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <AddLifeEventModal
                isOpen={isAddModalOpen}
                onClose={() => {
                    setIsAddModalOpen(false);
                    setEditingEvent(null);
                    setModalError('');
                }}
                onSubmit={(payload) =>
                    saveEventMutation.mutate({
                        id: editingEvent ? (editingEvent.id ?? editingEvent._id) : null,
                        payload,
                    })
                }
                editingEvent={editingEvent}
                wallets={wallets}
                goals={goals}
                isSaving={saveEventMutation.isPending}
                apiError={modalError}
            />

            <LifeEventDetailsModal
                event={selectedEvent}
                onClose={() => setSelectedEventId(null)}
                wallets={wallets}
                goals={goals}
                accounts={accounts}
                expenses={expenses}
                plannedPayments={plannedPayments}
                onToggleCompleted={handleToggleCompleted}
                onCreateBudgetItem={async (eventId, payload) => {
                    await lifeEventsService.createBudgetItem(eventId, payload);
                    refreshAll();
                }}
                onUpdateBudgetItem={async (eventId, itemId, payload) => {
                    await lifeEventsService.updateBudgetItem(eventId, itemId, payload);
                    refreshAll();
                }}
                onDeleteBudgetItem={async (eventId, itemId) => {
                    await lifeEventsService.deleteBudgetItem(eventId, itemId);
                    refreshAll();
                }}
                onCreateContribution={async (eventId, payload) => {
                    await lifeEventsService.createContribution(eventId, payload);
                    refreshAll();
                }}
                onUpdateContribution={async (eventId, cid, payload) => {
                    await lifeEventsService.updateContribution(eventId, cid, payload);
                    refreshAll();
                }}
                onDeleteContribution={async (eventId, cid) => {
                    await lifeEventsService.deleteContribution(eventId, cid);
                    refreshAll();
                }}
                onSchedulePayment={handleSchedulePayment}
                onMarkPaymentPaid={async (pid) => {
                    await plannedPaymentsService.markAsPaid(pid);
                    refreshAll();
                }}
                onDeletePayment={async (pid) => {
                    await plannedPaymentsService.deletePayment(pid);
                    refreshAll();
                }}
            />
        </div>
    );
};

export default LifeEventPlannerTab;
