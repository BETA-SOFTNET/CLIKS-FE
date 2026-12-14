import { useCurrency } from '../../context';
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Calendar, Sparkles, AlertCircle } from 'lucide-react';
import {
    LIFE_EVENT_CATEGORIES,
    calculateLifeEventMetrics,
} from './lifeEventCalculations';

const EMPTY_FORM = {
    name: '',
    category: 'Marriage',
    customCategory: '',
    targetDate: '',
    estimatedBudget: '',
    alreadySaved: '',
    walletId: '',
    goalId: '',
    notes: '',
};

const AddLifeEventModal = ({
    isOpen,
    onClose,
    onSubmit,
    editingEvent = null,
    wallets = [],
    goals = [],
    isSaving = false,
    apiError = '',
}) => {
    const { formatCurrency } = useCurrency();
    const [form, setForm] = useState(() => {
        if (editingEvent) {
            const isPreset = LIFE_EVENT_CATEGORIES.includes(editingEvent.category) && editingEvent.category !== 'Other Events';
            return {
                name: editingEvent.name || editingEvent.event_name || '',
                category: isPreset ? editingEvent.category : 'Other Events',
                customCategory: isPreset ? '' : (editingEvent.customCategory || editingEvent.category || ''),
                targetDate: (editingEvent.targetDate || editingEvent.target_date || '').slice(0, 10),
                estimatedBudget: String(editingEvent.estimatedBudget ?? editingEvent.estimated_budget ?? ''),
                alreadySaved: String(editingEvent.alreadySaved ?? editingEvent.already_saved ?? '0'),
                walletId: String(editingEvent.walletId ?? editingEvent.wallet_id ?? ''),
                goalId: String(editingEvent.goalId ?? editingEvent.goal_id ?? ''),
                notes: editingEvent.notes || editingEvent.description || '',
            };
        }
        return EMPTY_FORM;
    });
    const [validationError, setValidationError] = useState('');

    useEffect(() => {
        if (!isOpen) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !isSaving) onClose();
        };
        window.addEventListener('keydown', onKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, isSaving, onClose]);

    const liveMetrics = useMemo(
        () =>
            calculateLifeEventMetrics({
                estimatedBudget: form.estimatedBudget,
                alreadySaved: form.alreadySaved,
                contributions: editingEvent?.contributions || [],
                targetDate: form.targetDate,
                isCompleted: Boolean(editingEvent?.isCompleted ?? editingEvent?.is_completed),
            }),
        [form.estimatedBudget, form.alreadySaved, form.targetDate, editingEvent]
    );

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isSaving) return;

        if (!form.name.trim()) {
            setValidationError('Event Name is required.');
            return;
        }
        if (form.category === 'Other Events' && !form.customCategory.trim()) {
            setValidationError('Please enter a custom category.');
            return;
        }
        if (!form.targetDate) {
            setValidationError('Target Date is required.');
            return;
        }
        const budgetNum = Number(form.estimatedBudget);
        if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
            setValidationError('Estimated Budget must be greater than zero.');
            return;
        }
        const savedNum = form.alreadySaved === '' ? 0 : Number(form.alreadySaved);
        if (!Number.isFinite(savedNum) || savedNum < 0) {
            setValidationError('Already Saved cannot be negative.');
            return;
        }

        setValidationError('');
        const resolvedCategory =
            form.category === 'Other Events' ? form.customCategory.trim() : form.category;

        onSubmit({
            name: form.name.trim(),
            category: resolvedCategory,
            isCustomCategory: form.category === 'Other Events',
            targetDate: form.targetDate,
            estimatedBudget: budgetNum,
            alreadySaved: savedNum,
            walletId: form.walletId || null,
            goalId: form.goalId || null,
            notes: form.notes.trim(),
        });
    };

    const errorToShow = validationError || apiError;

    return createPortal(
        <div
            role="presentation"
            onClick={() => !isSaving && onClose()}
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
                role="dialog"
                aria-modal="true"
                aria-label={editingEvent ? 'Edit Event' : 'Add Event'}
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'var(--card-bg, #FFFFFF)',
                    color: 'var(--text-main, #0F172A)',
                    borderRadius: '20px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    width: '100%',
                    maxWidth: '580px',
                    maxHeight: '90vh',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.28)',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '1.15rem 1.4rem',
                        borderBottom: '1px solid var(--border-color, #E2E8F0)',
                        flexShrink: 0,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div
                            style={{
                                width: 38,
                                height: 38,
                                borderRadius: '10px',
                                background: '#DCF2E4',
                                color: '#1B6B3A',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Calendar size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 850 }}>
                                {editingEvent ? 'Edit Event' : 'Add Event'}
                            </h3>
                            <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-muted, #64748B)' }}>
                                Plan your savings target, timeline, and linked wallet or goal.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Close modal"
                        disabled={isSaving}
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

                <form
                    onSubmit={handleSubmit}
                    style={{
                        padding: '1.25rem 1.4rem',
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.95rem',
                    }}
                >
                    {errorToShow && (
                        <div
                            role="alert"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.65rem 0.9rem',
                                borderRadius: '10px',
                                background: '#FEF2F2',
                                border: '1px solid #FECACA',
                                color: '#DC2626',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                            }}
                        >
                            <AlertCircle size={16} />
                            <span>{errorToShow}</span>
                        </div>
                    )}

                    <div>
                        <label htmlFor="life-event-name" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                            Event Name *
                        </label>
                        <input
                            id="life-event-name"
                            type="text"
                            required
                            placeholder="e.g. Sister's Wedding, Home Down Payment"
                            value={form.name}
                            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                            style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', boxSizing: 'border-box' }}
                        />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem' }}>
                        <div>
                            <label htmlFor="life-event-category" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                                Event Category *
                            </label>
                            <select
                                id="life-event-category"
                                value={form.category}
                                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                            >
                                {LIFE_EVENT_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label htmlFor="life-event-target-date" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                                Target Date *
                            </label>
                            <input
                                id="life-event-target-date"
                                type="date"
                                required
                                value={form.targetDate}
                                onChange={(e) => setForm((p) => ({ ...p, targetDate: e.target.value }))}
                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    {form.category === 'Other Events' && (
                        <div>
                            <label htmlFor="life-event-custom-category" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                                Custom Category *
                            </label>
                            <input
                                id="life-event-custom-category"
                                type="text"
                                required
                                placeholder="e.g. Sabbatical, Startup Seed Fund"
                                value={form.customCategory}
                                onChange={(e) => setForm((p) => ({ ...p, customCategory: e.target.value }))}
                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', boxSizing: 'border-box' }}
                            />
                        </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem' }}>
                        <div>
                            <label htmlFor="life-event-budget" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                                Estimated Budget *
                            </label>
                            <input
                                id="life-event-budget"
                                type="number"
                                min="1"
                                step="any"
                                required
                                placeholder="e.g. 500000"
                                value={form.estimatedBudget}
                                onChange={(e) => setForm((p) => ({ ...p, estimatedBudget: e.target.value }))}
                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', boxSizing: 'border-box' }}
                            />
                        </div>

                        <div>
                            <label htmlFor="life-event-saved" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                                Already Saved
                            </label>
                            <input
                                id="life-event-saved"
                                type="number"
                                min="0"
                                step="any"
                                placeholder="0"
                                value={form.alreadySaved}
                                onChange={(e) => setForm((p) => ({ ...p, alreadySaved: e.target.value }))}
                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem' }}>
                        <div>
                            <label htmlFor="life-event-wallet" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                                Associated Wallet (Optional)
                            </label>
                            <select
                                id="life-event-wallet"
                                value={form.walletId}
                                onChange={(e) => setForm((p) => ({ ...p, walletId: e.target.value }))}
                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                            >
                                <option value="">None</option>
                                {wallets.map((w) => (
                                    <option key={w.id || w._id} value={w.id || w._id}>
                                        {w.name || w.title} ({formatCurrency(w.current_amount ?? w.balance ?? 0)})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label htmlFor="life-event-goal" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                                Linked Financial Goal (Optional)
                            </label>
                            <select
                                id="life-event-goal"
                                value={form.goalId}
                                onChange={(e) => setForm((p) => ({ ...p, goalId: e.target.value }))}
                                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                            >
                                <option value="">None</option>
                                {goals.map((g) => (
                                    <option key={g.id || g._id} value={g.id || g._id}>
                                        {g.title || g.name} ({formatCurrency(g.current_amount ?? g.saved_amount ?? 0)} / {formatCurrency(g.target_amount ?? 0)})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="life-event-notes" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.35rem' }}>
                            Notes / Description (Optional)
                        </label>
                        <textarea
                            id="life-event-notes"
                            rows={2}
                            placeholder="Key milestones, venue notes, or family responsibilities..."
                            value={form.notes}
                            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                            style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', resize: 'vertical', boxSizing: 'border-box' }}
                        />
                    </div>

                    {/* Auto-Calculated Live Summary */}
                    <div
                        style={{
                            background: 'var(--bg-color, #F8FAFC)',
                            border: '1px solid var(--border-color, #E2E8F0)',
                            borderRadius: '14px',
                            padding: '0.9rem 1rem',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.74rem', fontWeight: 800, color: '#1B6B3A', marginBottom: '0.65rem', textTransform: 'uppercase' }}>
                            <Sparkles size={14} /> Live Funding Projection
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.7rem' }}>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>Remaining Amount</div>
                                <div style={{ fontSize: '0.92rem', fontWeight: 850 }}>{formatCurrency(liveMetrics.remainingAmount)}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>Required / Month</div>
                                <div style={{ fontSize: '0.92rem', fontWeight: 850, color: liveMetrics.isOverdue ? '#DC2626' : '#1B6B3A' }}>
                                    {liveMetrics.isOverdue ? 'Overdue' : formatCurrency(liveMetrics.requiredMonthlySavings)}
                                </div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>Savings Progress</div>
                                <div style={{ fontSize: '0.92rem', fontWeight: 850 }}>{liveMetrics.savingsProgress.toFixed(1)}%</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>Time Remaining</div>
                                <div style={{ fontSize: '0.92rem', fontWeight: 850 }}>{liveMetrics.timeRemainingLabel}</div>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.35rem' }}>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={onClose}
                            style={{
                                padding: '0.65rem 1.15rem',
                                borderRadius: '10px',
                                border: '1px solid #CBD5E1',
                                background: '#FFFFFF',
                                color: '#334155',
                                fontWeight: 750,
                                fontSize: '0.84rem',
                                cursor: 'pointer',
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            style={{
                                padding: '0.65rem 1.35rem',
                                borderRadius: '10px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                                color: '#FFFFFF',
                                fontWeight: 800,
                                fontSize: '0.84rem',
                                cursor: isSaving ? 'wait' : 'pointer',
                                opacity: isSaving ? 0.7 : 1,
                            }}
                        >
                            {isSaving ? 'Saving...' : 'Save Event'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
};

export default AddLifeEventModal;
