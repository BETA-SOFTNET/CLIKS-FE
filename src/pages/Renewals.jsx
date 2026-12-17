import React, { useMemo, useState } from 'react';
import {
    AlertTriangle,
    CalendarClock,
    CheckCircle2,
    FileCheck2,
    IndianRupee,
    Plus,
    ShieldAlert,
    Trash2,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth, useCurrency } from '../context';
import { renewalService } from '../services/renewalService';
import {
    buildActiveRenewalAlerts,
    enrichRenewal,
    parseLocalDate,
} from '../lib/renewalUtils';
import RenewalDialog from '../components/renewals/RenewalDialog';
import RenewalFilters from '../components/renewals/RenewalFilters';
import RenewalCard from '../components/renewals/RenewalCard';
import RenewalFormModal from '../components/renewals/RenewalFormModal';
import RenewalDetailModal from '../components/renewals/RenewalDetailModal';
import MarkRenewedModal from '../components/renewals/MarkRenewedModal';
import RenewalAlertsBanner from '../components/renewals/RenewalAlertsBanner';
import './renewals.css';

const StatCard = ({ label, value, subtext, icon: Icon, iconTone }) => (
    <div className="renewal-stat-card">
        <div className="renewal-stat-top">
            <div>
                <p className="stat-label">{label}</p>
                <h3 className="renewal-stat-value">{value}</h3>
            </div>
            <div className={`renewal-stat-icon renewal-stat-icon-${iconTone}`}>
                <Icon size={14} aria-hidden="true" />
            </div>
        </div>
        <p className="stat-subtext">{subtext}</p>
    </div>
);

function matchesDateFilter(item, dateFilter) {
    if (!dateFilter) return true;
    const days = item.remainingDays;
    if (dateFilter === 'expired') return item.status === 'Expired';
    if (dateFilter === '7d') return days !== null && days >= 0 && days <= 7;
    if (dateFilter === '30d') return days !== null && days >= 0 && days <= 30;
    if (dateFilter === '90d') return days !== null && days >= 0 && days <= 90;
    if (dateFilter === 'this-month') {
        const dt = parseLocalDate(item.expiryDate);
        if (!dt) return false;
        const now = new Date();
        return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
    }
    return true;
}

export default function Renewals() {
    const { user } = useAuth();
    const { currency, formatCurrency } = useCurrency();
    const uid = user?.id || user?._id || 'guest';
    const queryClient = useQueryClient();

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [dateFilter, setDateFilter] = useState('');
    const [sortOrder, setSortOrder] = useState('asc');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingRenewal, setEditingRenewal] = useState(null);
    const [viewingRenewal, setViewingRenewal] = useState(null);
    const [renewingItem, setRenewingItem] = useState(null);
    const [deletingRenewal, setDeletingRenewal] = useState(null);
    const [feedback, setFeedback] = useState(null);

    const {
        data: rawRenewals = [],
        isLoading,
        isError,
        error,
    } = useQuery({
        queryKey: ['renewals', uid],
        queryFn: () => renewalService.getRenewals(uid),
    });

    const { data: dismissedAlerts = [] } = useQuery({
        queryKey: ['renewals-dismissed', uid],
        queryFn: () => renewalService.getDismissedAlerts(uid),
    });

    const invalidateRenewalQueries = () => {
        queryClient.invalidateQueries({ queryKey: ['renewals', uid] });
        queryClient.invalidateQueries({ queryKey: ['renewals-dismissed', uid] });
    };

    const showSuccess = (message) => {
        setFeedback({ type: 'success', message });
    };

    const createMutation = useMutation({
        mutationFn: (payload) => renewalService.createRenewal(payload, uid),
        onSuccess: (created) => {
            invalidateRenewalQueries();
            setIsFormOpen(false);
            setEditingRenewal(null);
            showSuccess(`Added "${created.title}" to Renewal Tracker.`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, payload }) => renewalService.updateRenewal(id, payload, uid),
        onSuccess: (updated) => {
            invalidateRenewalQueries();
            setIsFormOpen(false);
            setEditingRenewal(null);
            showSuccess(`Updated "${updated.title}".`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => renewalService.deleteRenewal(id, uid),
        onSuccess: () => {
            invalidateRenewalQueries();
            setViewingRenewal(null);
            setDeletingRenewal(null);
            showSuccess('Renewal deleted.');
        },
    });

    const markRenewedMutation = useMutation({
        mutationFn: ({ id, newExpiryDate, cost, notes }) =>
            renewalService.markAsRenewed(id, { newExpiryDate, cost, notes }, uid),
        onSuccess: (updated) => {
            invalidateRenewalQueries();
            setRenewingItem(null);
            showSuccess(`Marked "${updated.title}" as renewed until ${updated.expiryDate}.`);
        },
    });

    const dismissAlertMutation = useMutation({
        mutationFn: (alertKey) => renewalService.dismissAlert(alertKey, uid),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['renewals-dismissed', uid] });
        },
    });

    const enrichedRenewals = useMemo(
        () => rawRenewals.map((item) => enrichRenewal(item)),
        [rawRenewals]
    );

    const activeAlerts = useMemo(
        () => buildActiveRenewalAlerts(rawRenewals, dismissedAlerts),
        [rawRenewals, dismissedAlerts]
    );

    const metrics = useMemo(() => {
        let activeCount = 0;
        let expiringSoonCount = 0;
        let expiredCount = 0;
        let upcomingCosts = 0;

        enrichedRenewals.forEach((item) => {
            if (item.status === 'Expired') {
                expiredCount += 1;
                upcomingCosts += item.renewalCost;
            } else if (item.status === 'Expiring Soon') {
                expiringSoonCount += 1;
                upcomingCosts += item.renewalCost;
            } else {
                activeCount += 1;
                if (item.remainingDays !== null && item.remainingDays <= 90) {
                    upcomingCosts += item.renewalCost;
                }
            }
        });

        return {
            total: enrichedRenewals.length,
            activeCount,
            expiringSoonCount,
            expiredCount,
            upcomingCosts,
        };
    }, [enrichedRenewals]);

    const visibleRenewals = useMemo(() => {
        const q = search.trim().toLowerCase();
        return enrichedRenewals
            .filter((item) => {
                if (q) {
                    const haystack = [item.title, item.category, item.notes]
                        .map((v) => String(v || '').toLowerCase());
                    if (!haystack.some((v) => v.includes(q))) return false;
                }
                if (category && item.category !== category) return false;
                if (statusFilter && item.status !== statusFilter) return false;
                if (!matchesDateFilter(item, dateFilter)) return false;
                return true;
            })
            .sort((a, b) => {
                const diffA = a.remainingDays ?? Number.MAX_SAFE_INTEGER;
                const diffB = b.remainingDays ?? Number.MAX_SAFE_INTEGER;
                return sortOrder === 'asc' ? diffA - diffB : diffB - diffA;
            });
    }, [enrichedRenewals, search, category, statusFilter, dateFilter, sortOrder]);

    const handleFormSubmit = async (payload) => {
        if (editingRenewal) {
            await updateMutation.mutateAsync({ id: editingRenewal.id, payload });
        } else {
            await createMutation.mutateAsync(payload);
        }
    };

    const handleDelete = (item) => {
        deleteMutation.reset();
        setDeletingRenewal(item);
    };

    return (
        <div className="page-fade-in cliks-page renewals-page">
            <div className="cliks-responsive-header">
                <div data-tour="renewals-header">
                    <div className="cliks-page-title-row renewal-header-heading">
                        <div className="cliks-header-icon renewal-header-icon">
                            <CalendarClock size={22} />
                        </div>
                        <h1 className="cliks-page-title renewal-header-title">Renewal Tracker</h1>
                    </div>
                    <p className="cliks-page-subtitle renewal-header-subtitle">
                        Track documents, insurance policies, subscriptions, and expiry dates with private on-device OCR
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.68rem' }}>
                    <button
                        type="button"
                        className="cliks-btn-primary"
                        onClick={() => {
                            setEditingRenewal(null);
                            setIsFormOpen(true);
                        }}
                    >
                        <Plus size={18} strokeWidth={2.5} />
                        <span>Add Renewal</span>
                    </button>
                </div>
            </div>

            <div className="content-wrapper" style={{ padding: 0 }}>
                {isLoading && <p role="status" className="cliks-alert-banner cliks-alert-status">Loading renewals...</p>}
                {isError && (
                    <div role="alert" className="renewal-feedback-banner renewal-feedback-error">
                        <AlertTriangle size={16} />
                        <span>{error?.message || 'Unable to load renewals.'} Values may be from the last successful load or unconfirmed zeros.</span>
                    </div>
                )}

                {feedback && (
                    <div
                        role={feedback.type === 'error' ? 'alert' : 'status'}
                        className={`renewal-feedback-banner ${
                            feedback.type === 'error' ? 'renewal-feedback-error' : 'renewal-feedback-success'
                        }`}
                    >
                        <CheckCircle2 size={16} />
                        <span>{feedback.message}</span>
                    </div>
                )}

                <RenewalAlertsBanner
                    alerts={activeAlerts}
                    onDismissAlert={(key) => dismissAlertMutation.mutate(key)}
                    onOpenRenewal={(id) => {
                        const match = enrichedRenewals.find((r) => r.id === id);
                        if (match) setViewingRenewal(match);
                    }}
                />

                {/* Summary Stats */}
                <div className="renewal-stats-grid">
                    <StatCard
                        label="Total Renewals"
                        value={metrics.total}
                        subtext="Tracked documents & plans"
                        icon={FileCheck2}
                        iconTone="neutral"
                    />
                    <StatCard
                        label="Active Renewals"
                        value={metrics.activeCount}
                        subtext="Within safe validity"
                        icon={CheckCircle2}
                        iconTone="active"
                    />
                    <StatCard
                        label="Expiring Soon"
                        value={metrics.expiringSoonCount}
                        subtext="Within reminder window"
                        icon={ShieldAlert}
                        iconTone="expiring"
                    />
                    <StatCard
                        label="Expired Renewals"
                        value={metrics.expiredCount}
                        subtext="Action overdue"
                        icon={AlertTriangle}
                        iconTone="expired"
                    />
                    <StatCard
                        label="Upcoming Renewal Costs"
                        value={formatCurrency(metrics.upcomingCosts)}
                        subtext="Due within 90d & overdue"
                        icon={IndianRupee}
                        iconTone="cost"
                    />
                </div>

                {/* Filters */}
                <RenewalFilters
                    search={search}
                    onSearchChange={setSearch}
                    category={category}
                    onCategoryChange={setCategory}
                    statusFilter={statusFilter}
                    onStatusChange={setStatusFilter}
                    dateFilter={dateFilter}
                    onDateFilterChange={setDateFilter}
                    sortOrder={sortOrder}
                    onSortOrderChange={setSortOrder}
                />

                {/* Renewal Cards */}
                {visibleRenewals.length === 0 ? (
                    <div className="renewal-empty-card">
                        <div className="renewal-empty-icon">
                            <CalendarClock size={24} />
                        </div>
                        <h3>
                            {enrichedRenewals.length === 0
                                ? 'No renewals tracked yet'
                                : 'No renewals match your filters'}
                        </h3>
                        <p>
                            {enrichedRenewals.length === 0
                                ? 'Add your passport, driving licence, insurance policy, domain, or subscription manually or scan it with local OCR.'
                                : 'Try clearing or adjusting your search query, category, status, or date window.'}
                        </p>
                        {enrichedRenewals.length === 0 && (
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={() => {
                                    setEditingRenewal(null);
                                    setIsFormOpen(true);
                                }}
                            >
                                <Plus size={16} />
                                <span>Add First Renewal</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="renewal-cards-grid">
                        {visibleRenewals.map((item) => (
                            <RenewalCard
                                key={item.id}
                                renewal={item}
                                formatCurrency={formatCurrency}
                                isMutating={deleteMutation.isPending || markRenewedMutation.isPending}
                                onView={setViewingRenewal}
                                onEdit={(r) => {
                                    setEditingRenewal(r);
                                    setIsFormOpen(true);
                                }}
                                onDelete={handleDelete}
                                onMarkRenewed={setRenewingItem}
                            />
                        ))}
                    </div>
                )}
            </div>

            <RenewalFormModal
                isOpen={isFormOpen}
                editingRenewal={editingRenewal}
                isLocalStorage={renewalService.isPrototypeMode()}
                currencySymbol={currency?.symbol || '₹'}
                isSubmitting={createMutation.isPending || updateMutation.isPending}
                onClose={() => {
                    setIsFormOpen(false);
                    setEditingRenewal(null);
                }}
                onSubmit={handleFormSubmit}
            />

            <RenewalDetailModal
                renewal={deletingRenewal ? null : viewingRenewal}
                formatCurrency={formatCurrency}
                onClose={() => setViewingRenewal(null)}
                onEdit={(r) => {
                    setEditingRenewal(r);
                    setIsFormOpen(true);
                }}
                onDelete={handleDelete}
                onMarkRenewed={setRenewingItem}
            />

            {deletingRenewal && (
                <RenewalDialog
                    titleId="delete-renewal-title"
                    title="Delete Renewal"
                    icon={Trash2}
                    busy={deleteMutation.isPending}
                    onClose={() => setDeletingRenewal(null)}
                >
                    <div className="renewal-modal-body">
                        <p className="renewal-mark-summary">Delete <strong>{deletingRenewal.title}</strong> and its renewal history?</p>
                        {deleteMutation.isError && (
                            <p role="alert" className="renewal-form-error">
                                {deleteMutation.error?.message || 'Failed to delete renewal.'}
                            </p>
                        )}
                    </div>
                    <div className="modal-footer">
                        <button type="button" className="modal-btn-cancel" disabled={deleteMutation.isPending} onClick={() => setDeletingRenewal(null)}>
                            Cancel
                        </button>
                        <button type="button" className="modal-btn-submit renewal-delete-button" disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate(deletingRenewal.id)}>
                            {deleteMutation.isPending ? 'Deleting...' : 'Delete Renewal'}
                        </button>
                    </div>
                </RenewalDialog>
            )}

            <MarkRenewedModal
                renewal={renewingItem}
                currencySymbol={currency?.symbol || '₹'}
                isSubmitting={markRenewedMutation.isPending}
                onClose={() => setRenewingItem(null)}
                onConfirm={(payload) => markRenewedMutation.mutateAsync(payload)}
            />
        </div>
    );
}
