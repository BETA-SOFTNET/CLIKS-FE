import React, { useMemo, useState } from 'react';
import {
    Bell,
    BellOff,
    CalendarDays,
    CheckCircle2,
    Eye,
    Landmark,
    Pencil,
    Plus,
    RefreshCw,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatFinancialCurrency } from '../../../lib/formatCurrency';
import { useCurrency } from '../../../context';
import { loansService } from '../../../services';
import {
    calculatePayoffPlan,
    getEmiReminderStatus,
    isLoanCompleted,
    normalizeLoan,
} from './loanMapUtils';
import {
    ConfirmActionModal,
    LoanDetailsModal,
    LoanFormModal,
    RepaymentFormModal,
} from './LoanMapModals';

const cardStyle = {
    background: 'var(--card-bg, #FFFFFF)',
    color: 'var(--text-main, #0F172A)',
    borderRadius: '16px',
    padding: '1.35rem',
    border: '1px solid var(--border-color, #E2E8F0)',
    boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
};

const actionButtonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.38rem',
    padding: '0.48rem 0.68rem',
    borderRadius: '9px',
    border: '1px solid var(--border-color, #E2E8F0)',
    color: 'var(--text-main, #334155)',
    background: 'var(--card-bg, #FFFFFF)',
    fontSize: '0.72rem',
    fontWeight: 800,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
};

function getLoanRows(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.loans)) return data.loans;
    if (Array.isArray(data?.data)) return data.data;
    return null;
}

function formatDate(value) {
    if (!value) return 'Not set';
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime())
        ? String(value)
        : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function getLoanWritePayload(loan, remindersEnabled = loan.remindersEnabled) {
    return {
        loan_name: loan.name,
        loan_type: loan.type,
        lender_name: loan.lenderName,
        original_amount: loan.originalAmount,
        outstanding_principal: loan.outstandingPrincipal,
        annual_interest_rate: loan.annualInterestRate,
        monthly_emi: loan.monthlyEmi,
        remaining_tenure_months: loan.remainingTenureMonths,
        loan_start_date: loan.startDate,
        next_emi_due_date: loan.nextEmiDueDate,
        reminders_enabled: remindersEnabled,
        reminder_days_before: loan.reminderDaysBefore,
        notes: loan.notes,
    };
}

function LoanStatus({ loan }) {
    const completed = isLoanCompleted(loan);
    return (
        <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            padding: '0.24rem 0.58rem',
            borderRadius: '999px',
            background: completed ? 'var(--success-soft, #DCFCE7)' : 'var(--bg-color, #EFF6FF)',
            color: completed ? 'var(--success-ink, #166534)' : 'var(--text-muted, #475569)',
            fontSize: '0.68rem',
            fontWeight: 850,
        }}>
            {completed ? <CheckCircle2 size={12} /> : null}
            {completed ? 'Completed' : 'Active'}
        </span>
    );
}

function LoanCard({ formatCurrency, loan: rawLoan, isUpdating, onView, onEdit, onDelete, onAddRepayment, onToggleReminders }) {
    const loan = normalizeLoan(rawLoan);
    const originalAmount = loan.originalAmount;
    const outstanding = loan.outstandingPrincipal;
    const principalRepaid = originalAmount !== null && outstanding !== null
        ? Math.max(0, originalAmount - outstanding)
        : null;
    const progress = originalAmount > 0 && outstanding !== null
        ? Math.min(100, Math.max(0, ((originalAmount - outstanding) / originalAmount) * 100))
        : 0;
    const status = getEmiReminderStatus(loan);

    return (
        <article
            role="button"
            tabIndex={0}
            onClick={() => onView(loan)}
            onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onView(loan);
                }
            }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                padding: '1rem',
                minWidth: 0,
                border: '1px solid var(--border-color, #E2E8F0)',
                borderRadius: '14px',
                background: 'var(--card-bg, #FFFFFF)',
                cursor: 'pointer',
                transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
            }}
            onMouseEnter={(event) => {
                event.currentTarget.style.borderColor = 'var(--primary, #1B6B3A)';
                event.currentTarget.style.boxShadow = '0 5px 16px rgba(15, 23, 42, 0.08)';
            }}
            onMouseLeave={(event) => {
                event.currentTarget.style.borderColor = 'var(--border-color, #E2E8F0)';
                event.currentTarget.style.boxShadow = 'none';
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', minWidth: 0 }}>
                    <span style={{ display: 'grid', placeItems: 'center', width: 38, height: 38, flexShrink: 0, borderRadius: '11px', color: 'var(--primary, #1B6B3A)', background: 'var(--primary-soft, #E8F5EC)' }}>
                        <Landmark size={19} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 850, overflowWrap: 'anywhere' }}>{loan.name || 'Unnamed loan'}</h4>
                        <div style={{ marginTop: '0.18rem', color: 'var(--text-muted, #64748B)', fontSize: '0.73rem' }}>{loan.type} · {loan.lenderName || 'Lender not set'}</div>
                    </div>
                </div>
                <LoanStatus loan={loan} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.65rem 0.8rem' }}>
                {[
                    ['Original amount', formatCurrency(originalAmount)],
                    ['Outstanding balance', formatCurrency(outstanding)],
                    ['Principal repaid', formatCurrency(principalRepaid)],
                    ['Interest rate', `${loan.annualInterestRate ?? 0}%`],
                    ['Monthly EMI', formatCurrency(loan.monthlyEmi)],
                    ['Remaining tenure', `${loan.remainingTenureMonths ?? 0} months`],
                    ['Next payment', formatDate(loan.nextEmiDueDate)],
                    ['EMI status', status || '—'],
                ].map(([label, value]) => (
                    <div key={label} style={{ minWidth: 0 }}>
                        <div style={{ color: 'var(--text-muted, #64748B)', fontSize: '0.63rem', fontWeight: 800, letterSpacing: '0.03em', textTransform: 'uppercase' }}>{label}</div>
                        <div style={{ marginTop: '0.15rem', fontSize: '0.78rem', fontWeight: 800, overflowWrap: 'anywhere' }}>{value}</div>
                    </div>
                ))}
            </div>

            <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', marginBottom: '0.35rem', color: 'var(--text-muted, #64748B)', fontSize: '0.68rem', fontWeight: 750 }}>
                    <span>Repayment progress</span>
                    <span>{principalRepaid === null || originalAmount <= 0 ? '0%' : `${progress.toFixed(1)}%`}</span>
                </div>
                <div
                    role="progressbar"
                    aria-label={`${loan.name} repayment progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={principalRepaid === null || originalAmount <= 0 ? 0 : progress}
                    style={{ height: '8px', overflow: 'hidden', borderRadius: '99px', background: 'var(--bg-color, #E2E8F0)' }}
                >
                    <div style={{ width: `${principalRepaid === null || originalAmount <= 0 ? 0 : progress}%`, height: '100%', borderRadius: 'inherit', background: 'var(--primary, #1B6B3A)', transition: 'width 0.2s ease' }} />
                </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); onToggleReminders(loan); }}
                    disabled={isUpdating}
                    aria-label={`${loan.remindersEnabled ? 'Disable' : 'Enable'} reminders for ${loan.name}`}
                    title={loan.remindersEnabled ? 'Disable EMI reminders' : 'Enable EMI reminders'}
                    style={{ ...actionButtonStyle, color: loan.remindersEnabled ? 'var(--primary, #1B6B3A)' : 'var(--text-muted, #64748B)' }}
                >
                    {loan.remindersEnabled ? <Bell size={14} /> : <BellOff size={14} />}
                    {loan.remindersEnabled ? 'Reminders on' : 'Reminders off'}
                </button>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <button type="button" onClick={(event) => { event.stopPropagation(); onAddRepayment(loan); }} style={{ ...actionButtonStyle, color: '#FFFFFF', borderColor: 'var(--primary, #1B6B3A)', background: 'var(--primary, #1B6B3A)' }}>+ Repayment</button>
                    <button type="button" aria-label={`View ${loan.name}`} onClick={(event) => { event.stopPropagation(); onView(loan); }} style={actionButtonStyle}><Eye size={14} /> View</button>
                    <button type="button" aria-label={`Edit ${loan.name}`} onClick={(event) => { event.stopPropagation(); onEdit(loan); }} style={{ ...actionButtonStyle, color: 'var(--primary, #1B6B3A)' }}><Pencil size={14} /> Edit</button>
                    <button type="button" aria-label={`Delete ${loan.name}`} onClick={(event) => { event.stopPropagation(); onDelete(loan); }} style={{ ...actionButtonStyle, color: 'var(--accent-error, #B91C1C)' }}><Trash2 size={14} /> Delete</button>
                </div>
            </div>
        </article>
    );
}

function SummaryCard({ label, value, icon: Icon, hint }) {
    return (
        <div style={{ padding: '1rem', minWidth: 0, borderRadius: '14px', border: '1px solid var(--border-color, #E2E8F0)', background: 'var(--card-bg, #FFFFFF)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'flex-start' }}>
                <span style={{ color: 'var(--text-muted, #64748B)', fontSize: '0.67rem', fontWeight: 850, textTransform: 'uppercase', letterSpacing: '0.035em' }}>{label}</span>
                <span style={{ display: 'grid', placeItems: 'center', width: 28, height: 28, flexShrink: 0, borderRadius: '9px', color: 'var(--primary, #1B6B3A)', background: 'var(--primary-soft, #E8F5EC)' }}>{React.createElement(Icon, { size: 15 })}</span>
            </div>
            <div style={{ marginTop: '0.42rem', fontSize: '1.08rem', fontWeight: 900, overflowWrap: 'anywhere' }}>{value}</div>
            {hint && <div style={{ marginTop: '0.18rem', color: 'var(--text-muted, #64748B)', fontSize: '0.68rem' }}>{hint}</div>}
        </div>
    );
}

function DebtPayoffPlanner({ formatCurrency, loans, plan, strategy, onStrategyChange, additionalBudget, onBudgetChange }) {
    const hasActiveLoans = loans.length > 0;
    const projectionUnavailable = hasActiveLoans && plan.estimatedDebtFreeDate === null;

    return (
        <section style={{ ...cardStyle, marginTop: '1.15rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                    <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 850 }}>Debt Payoff Planner</h3>
                    <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted, #64748B)', fontSize: '0.75rem' }}>Projected results are estimates using monthly reducing-balance interest.</p>
                </div>
                <label style={{ minWidth: '220px', display: 'grid', gap: '0.3rem', color: 'var(--text-muted, #64748B)', fontSize: '0.67rem', fontWeight: 800, textTransform: 'uppercase' }}>
                    Additional monthly repayment
                    <input type="number" min="0" step="100" value={additionalBudget} onChange={(event) => onBudgetChange(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.7rem', borderRadius: '9px', border: '1px solid var(--border-color, #E2E8F0)', color: 'var(--text-main, #0F172A)', background: 'var(--card-bg, #FFFFFF)', fontSize: '0.8rem', textTransform: 'none' }} />
                </label>
            </div>

            <div role="group" aria-label="Debt repayment strategy" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.4rem', padding: '0.25rem', borderRadius: '11px', background: 'var(--bg-color, #F1F5F9)' }}>
                {[
                    ['snowball', 'Debt Snowball'],
                    ['avalanche', 'Debt Avalanche'],
                ].map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={strategy === value}
                        onClick={() => onStrategyChange(value)}
                        style={{
                            ...actionButtonStyle,
                            border: 0,
                            color: strategy === value ? '#FFFFFF' : 'var(--text-muted, #475569)',
                            background: strategy === value ? 'var(--primary, #1B6B3A)' : 'transparent',
                        }}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {plan.errors.length > 0 && (
                <p role="alert" style={{ margin: '0.85rem 0 0', color: 'var(--accent-error, #B91C1C)', fontSize: '0.8rem', fontWeight: 700 }}>{plan.errors[0]}</p>
            )}
            {projectionUnavailable && (
                <p role="status" style={{ margin: '0.85rem 0 0', color: 'var(--text-muted, #64748B)', fontSize: '0.78rem' }}>
                    A complete payoff date cannot be estimated with these minimum payments. Review the EMI amounts or additional budget.
                </p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))', gap: '0.7rem', marginTop: '0.9rem' }}>
                {[
                    ['Estimated remaining interest', formatCurrency(plan.totalInterest)],
                    ['Estimated interest savings', formatCurrency(Math.max(0, plan.interestSavings ?? 0))],
                    ['Estimated debt-free date', hasActiveLoans && plan.estimatedDebtFreeDate ? formatDate(plan.estimatedDebtFreeDate) : 'Not calculated'],
                    ['Estimated months saved', `${Math.max(0, plan.monthsSaved ?? 0)} months`],
                ].map(([label, value]) => (
                    <div key={label} style={{ padding: '0.8rem', borderRadius: '11px', background: 'var(--bg-color, #F8FAFC)' }}>
                        <div style={{ color: 'var(--text-muted, #64748B)', fontSize: '0.64rem', fontWeight: 800, textTransform: 'uppercase' }}>{label}</div>
                        <div style={{ marginTop: '0.25rem', fontSize: '0.86rem', fontWeight: 850, overflowWrap: 'anywhere' }}>{value}</div>
                    </div>
                ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: '1rem', marginTop: '1rem' }}>
                <div>
                    <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.81rem', fontWeight: 850 }}>
                        Recommended order {plan.firstLoan ? `· First: ${plan.firstLoan.name}` : ''}
                    </h4>
                    {plan.order.length === 0 && <p className="text-muted">No loans to prioritize.</p>}
                    <ol style={{ display: 'grid', gap: '0.45rem', margin: 0, paddingLeft: '1.25rem' }}>
                        {plan.order.map((loan, index) => (
                            <li key={loan.id} style={{ paddingLeft: '0.15rem', color: 'var(--text-muted, #475569)', fontSize: '0.76rem' }}>
                                <span style={{ color: 'var(--text-main, #0F172A)', fontWeight: 800 }}>{loan.name}</span>
                                <div style={{ marginTop: '0.16rem', fontSize: '0.7rem' }}>
                                    Month 1 payment: {formatCurrency(plan.allocationByLoan[loan.id] ?? loan.monthlyEmi)}
                                    {' · '}
                                    Estimated payoff: {plan.completionDates[loan.id] ? formatDate(plan.completionDates[loan.id]) : 'Unable to estimate'}
                                </div>
                                {index === 0 && <span style={{ color: 'var(--primary, #1B6B3A)', fontSize: '0.66rem', fontWeight: 850 }}>Priority loan</span>}
                            </li>
                        ))}
                    </ol>
                </div>
                <div>
                    <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.81rem', fontWeight: 850 }}>Monthly payment allocation</h4>
                    <div style={{ display: 'grid', gap: '0.45rem' }}>
                        {plan.order.length === 0 && <p className="text-muted">No payments to allocate.</p>}
                        {plan.order.map((loan) => (
                            <div key={loan.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', padding: '0.55rem 0.65rem', borderRadius: '9px', background: 'var(--bg-color, #F8FAFC)', fontSize: '0.74rem' }}>
                                <span style={{ overflowWrap: 'anywhere' }}>{loan.name}</span>
                                <strong style={{ whiteSpace: 'nowrap' }}>{formatCurrency(plan.allocationByLoan[loan.id] ?? loan.monthlyEmi)}</strong>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

function EmiReminders({ formatCurrency, loans }) {
    const rows = loans
        .filter((loan) => loan.nextEmiDueDate)
        .sort((a, b) => String(a.nextEmiDueDate).localeCompare(String(b.nextEmiDueDate)));

    return (
        <section style={{ ...cardStyle, marginTop: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.7rem' }}>
                <CalendarDays size={17} color="var(--primary, #1B6B3A)" />
                <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 850 }}>Upcoming EMI Reminders</h3>
            </div>
            {rows.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-muted, #64748B)', fontSize: '0.78rem' }}>No upcoming EMI dates are available.</p>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '0.55rem' }}>
                    {rows.map((loan) => {
                        const status = getEmiReminderStatus(loan) || 'Upcoming';
                        return (
                            <div key={loan.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.7rem', padding: '0.65rem 0.75rem', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '10px' }}>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontSize: '0.78rem', fontWeight: 800, overflowWrap: 'anywhere' }}>{loan.name}</div>
                                    <div style={{ marginTop: '0.15rem', color: 'var(--text-muted, #64748B)', fontSize: '0.7rem' }}>{formatDate(loan.nextEmiDueDate)} · {formatCurrency(loan.monthlyEmi)}</div>
                                </div>
                                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                    <span style={{ fontSize: '0.7rem', fontWeight: 850 }}>{status}</span>
                                    <div style={{ marginTop: '0.15rem', color: 'var(--text-muted, #64748B)', fontSize: '0.65rem' }}>
                                        {loan.remindersEnabled ? `Reminder ${loan.reminderDaysBefore}d before` : 'Reminders off'}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

export default function LoanMap() {
    const { currency } = useCurrency();
    const formatCurrency = amount => formatFinancialCurrency(amount, currency.symbol);
    const queryClient = useQueryClient();
    const [loanModal, setLoanModal] = useState(null);
    const [viewingLoan, setViewingLoan] = useState(null);
    const [repaymentModal, setRepaymentModal] = useState(null);
    const [loanDeleteTarget, setLoanDeleteTarget] = useState(null);
    const [repaymentDeleteTarget, setRepaymentDeleteTarget] = useState(null);
    const [notice, setNotice] = useState('');
    const [operationError, setOperationError] = useState('');
    const [strategy, setStrategy] = useState('snowball');
    const [additionalBudget, setAdditionalBudget] = useState('');

    const loansQuery = useQuery({
        queryKey: ['loan-map'],
        queryFn: loansService.getLoans,
        retry: 1,
    });
    const rawRows = getLoanRows(loansQuery.data);
    const dataAvailable = rawRows !== null;
    const loans = useMemo(
        () => (rawRows ?? []).map(normalizeLoan),
        [rawRows],
    );
    const activeLoans = useMemo(
        () => loans.filter((loan) => !isLoanCompleted(loan)),
        [loans],
    );
    const plan = useMemo(
        () => calculatePayoffPlan(activeLoans, strategy, additionalBudget),
        [activeLoans, strategy, additionalBudget],
    );
    const responseShapeError = loansQuery.isSuccess && !dataAvailable
        ? new Error('The loans API returned an unsupported response. Expected a list of loans.')
        : null;
    const listError = loansQuery.error || responseShapeError;

    const invalidateLoanViews = () => {
        [
            ['loan-map'],
            ['accounts'],
            ['finance-dashboard-enhanced'],
            ['books-dashboard-data'],
            ['loan-map-detail'],
            ['loan-map-repayments'],
        ].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
    };

    const onMutationStart = () => {
        setNotice('');
        setOperationError('');
    };
    const createLoanMutation = useMutation({
        mutationFn: loansService.createLoan,
        onMutate: onMutationStart,
        onSuccess: () => {
            setLoanModal(null);
            setNotice('Loan saved successfully.');
            invalidateLoanViews();
        },
        onError: (error) => setOperationError(error?.message || 'Unable to save loan.'),
    });
    const updateLoanMutation = useMutation({
        mutationFn: ({ id, data }) => loansService.updateLoan(id, data),
        onMutate: onMutationStart,
        onSuccess: () => {
            setLoanModal(null);
            setNotice('Loan updated successfully.');
            invalidateLoanViews();
        },
        onError: (error) => setOperationError(error?.message || 'Unable to update loan.'),
    });
    const deleteLoanMutation = useMutation({
        mutationFn: loansService.deleteLoan,
        onMutate: onMutationStart,
        onSuccess: () => {
            setLoanDeleteTarget(null);
            setNotice('Loan deleted.');
            invalidateLoanViews();
        },
        onError: (error) => setOperationError(error?.message || 'Unable to delete loan.'),
    });
    const createRepaymentMutation = useMutation({
        mutationFn: ({ loanId, data }) => loansService.createRepayment(loanId, data),
        onMutate: onMutationStart,
        onSuccess: (_result, variables) => {
            setRepaymentModal(null);
            setNotice('Repayment saved successfully.');
            invalidateLoanViews();
            queryClient.invalidateQueries({ queryKey: ['loan-map-repayments', variables.loanId] });
        },
        onError: (error) => setOperationError(error?.message || 'Unable to save repayment.'),
    });
    const updateRepaymentMutation = useMutation({
        mutationFn: ({ loanId, repaymentId, data }) => loansService.updateRepayment(loanId, repaymentId, data),
        onMutate: onMutationStart,
        onSuccess: (_result, variables) => {
            setRepaymentModal(null);
            setNotice('Repayment updated successfully.');
            invalidateLoanViews();
            queryClient.invalidateQueries({ queryKey: ['loan-map-repayments', variables.loanId] });
        },
        onError: (error) => setOperationError(error?.message || 'Unable to update repayment.'),
    });
    const deleteRepaymentMutation = useMutation({
        mutationFn: ({ loanId, repaymentId }) => loansService.deleteRepayment(loanId, repaymentId),
        onMutate: onMutationStart,
        onSuccess: (_result, variables) => {
            setRepaymentDeleteTarget(null);
            setNotice('Repayment deleted.');
            invalidateLoanViews();
            queryClient.invalidateQueries({ queryKey: ['loan-map-repayments', variables.loanId] });
        },
        onError: (error) => setOperationError(error?.message || 'Unable to delete repayment.'),
    });

    const savingLoan = createLoanMutation.isPending || updateLoanMutation.isPending;
    const savingRepayment = createRepaymentMutation.isPending || updateRepaymentMutation.isPending;
    const outstandingIsKnown = activeLoans.every((loan) =>
        loan.outstandingPrincipal !== null && loan.remainingPayableCharges !== null,
    );
    const emiIsKnown = activeLoans.every((loan) => loan.monthlyEmi !== null);
    const totalOutstanding = activeLoans.reduce((sum, loan) =>
        sum + (loan.outstandingPrincipal ?? 0) + (loan.remainingPayableCharges ?? 0), 0);
    const totalMonthlyEmi = activeLoans.reduce((sum, loan) => sum + (loan.monthlyEmi ?? 0), 0);
    const queryReady = dataAvailable && !loansQuery.isPending;
    const debtFreeDate = queryReady && activeLoans.length > 0 && plan.estimatedDebtFreeDate
        ? formatDate(plan.estimatedDebtFreeDate)
        : 'Not calculated';

    const handleLoanSave = (payload) => {
        if (loanModal?.id !== undefined && loanModal?.id !== null) {
            return updateLoanMutation.mutateAsync({ id: loanModal.id, data: payload });
        }
        return createLoanMutation.mutateAsync(payload);
    };
    const handleRepaymentSave = (payload) => {
        if (repaymentModal?.repayment) {
            return updateRepaymentMutation.mutateAsync({
                loanId: repaymentModal.loan.id,
                repaymentId: repaymentModal.repayment.id,
                data: payload,
            });
        }
        return createRepaymentMutation.mutateAsync({ loanId: repaymentModal.loan.id, data: payload });
    };
    const handleReminderToggle = (loan) => {
        const normalized = normalizeLoan(loan);
        updateLoanMutation.mutate({
            id: normalized.id,
            data: getLoanWritePayload(normalized, !normalized.remindersEnabled),
        });
    };

    return (
        <section id="loan-map" data-tour="accounting-loan-map" style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.9rem', marginBottom: '1.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', minWidth: 0 }}>
                    <div style={{ width: 42, height: 42, flexShrink: 0, borderRadius: '12px', background: 'var(--primary-soft, #E8F5EC)', color: 'var(--primary, #1B6B3A)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Landmark size={22} />
                    </div>
                    <div>
                        <h3 style={{ margin: 0, fontSize: '0.997rem', fontWeight: 800 }}>Loan Map</h3>
                        <p style={{ margin: 0, color: 'var(--text-muted, #64748B)', fontSize: '0.68rem', lineHeight: 1.4 }}>
                            Manage multiple loans, track outstanding balances and plan faster debt repayment.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => { setOperationError(''); setLoanModal({}); }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0, padding: '0.58rem 1rem', border: 0, borderRadius: '10px', color: '#FFFFFF', background: 'var(--primary, #1B6B3A)', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
                >
                    <Plus size={16} /> Add Loan
                </button>
            </div>

            {notice && (
                <div role="status" style={{ marginBottom: '0.85rem', padding: '0.65rem 0.8rem', borderRadius: '10px', color: 'var(--success-ink, #166534)', background: 'var(--success-soft, #DCFCE7)', fontSize: '0.78rem', fontWeight: 750 }}>
                    {notice}
                </div>
            )}
            {operationError && (
                <div role="alert" style={{ marginBottom: '0.85rem', padding: '0.65rem 0.8rem', borderRadius: '10px', color: 'var(--accent-error, #B91C1C)', background: 'var(--accent-error-bg, #FEF2F2)', fontSize: '0.78rem', fontWeight: 750 }}>
                    {operationError}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 185px), 1fr))', gap: '0.75rem' }}>
                <SummaryCard label="Total Outstanding Debt" value={formatCurrency(queryReady && outstandingIsKnown ? totalOutstanding : 0)} icon={ShieldCheck} hint="Current principal and settled charges" />
                <SummaryCard label="Total Monthly EMI" value={formatCurrency(queryReady && emiIsKnown ? totalMonthlyEmi : 0)} icon={CalendarDays} hint="Active loan minimum payments" />
                <SummaryCard label="Active Loans" value={queryReady ? activeLoans.length : 0} icon={Landmark} hint="Loans not fully settled" />
                <SummaryCard label="Estimated Debt-Free Date" value={debtFreeDate} icon={CheckCircle2} hint="Estimate based on current plan" />
            </div>

            <div style={{ marginTop: '1.15rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
                    <h3 style={{ margin: 0, fontSize: '0.91rem', fontWeight: 850 }}>Your Loans</h3>
                    {loansQuery.isFetching && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-muted, #64748B)', fontSize: '0.7rem' }}><RefreshCw size={13} /> Syncing</span>}
                </div>
                {listError && dataAvailable && <p role="alert" style={{ margin: '0 0 0.7rem', color: 'var(--accent-error, #B91C1C)', fontSize: '0.75rem' }}>Could not refresh loan data. Displaying the last saved records.</p>}
                {loansQuery.isPending && !dataAvailable ? (
                    <div role="status" style={{ padding: '1.8rem 1rem', textAlign: 'center', color: 'var(--text-muted, #64748B)', fontSize: '0.82rem' }}>Loading loans…</div>
                ) : listError && !dataAvailable ? (
                    <div style={{ padding: '1.5rem', textAlign: 'center', borderRadius: '12px', border: '1px solid var(--border-color, #E2E8F0)', background: 'var(--bg-color, #F8FAFC)' }}>
                        <p role="alert" style={{ margin: '0 0 0.7rem', color: 'var(--accent-error, #B91C1C)', fontSize: '0.8rem', fontWeight: 750 }}>
                            Unable to load Loan Map data: {listError.message}. Displayed amounts are unconfirmed.
                        </p>
                        <button type="button" onClick={() => loansQuery.refetch()} style={actionButtonStyle}><RefreshCw size={14} /> Retry</button>
                    </div>
                ) : dataAvailable && loans.length === 0 ? (
                    <div style={{ padding: '1.8rem 1rem', textAlign: 'center', borderRadius: '12px', border: '1px dashed var(--border-color, #CBD5E1)', color: 'var(--text-muted, #64748B)', fontSize: '0.8rem' }}>
                        No loans yet. Add your first loan to begin tracking repayments.
                    </div>
                ) : (
                    <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: '0.75rem' }}>
                            {loans.map((loan) => (
                                <LoanCard
                                    formatCurrency={formatCurrency}
                                    key={loan.id}
                                    loan={loan}
                                    isUpdating={updateLoanMutation.isPending}
                                    onView={setViewingLoan}
                                    onEdit={(record) => setLoanModal(record)}
                                    onDelete={setLoanDeleteTarget}
                                    onAddRepayment={(record) => setRepaymentModal({ loan: record, repayment: null })}
                                    onToggleReminders={handleReminderToggle}
                                />
                            ))}
                        </div>
                    </>
                )}
            </div>

            <EmiReminders formatCurrency={formatCurrency} loans={activeLoans} />

            <DebtPayoffPlanner formatCurrency={formatCurrency}
                loans={activeLoans}
                plan={plan}
                strategy={strategy}
                onStrategyChange={setStrategy}
                additionalBudget={additionalBudget}
                onBudgetChange={setAdditionalBudget}
            />

            {loanModal !== null && (
                <LoanFormModal
                    key={loanModal?.id ?? 'new-loan'}
                    loan={loanModal?.id === undefined ? null : loanModal}
                    isSaving={savingLoan}
                    requestError={loanModal?.id !== undefined ? updateLoanMutation.error : createLoanMutation.error}
                    onClose={() => setLoanModal(null)}
                    onSave={handleLoanSave}
                />
            )}
            {viewingLoan && (
                <LoanDetailsModal
                    currencySymbol={currency.symbol}
                    loan={viewingLoan}
                    plan={plan}
                    onClose={() => setViewingLoan(null)}
                    onAddRepayment={(loan) => setRepaymentModal({ loan, repayment: null })}
                    onEditRepayment={(loan, repayment) => setRepaymentModal({ loan, repayment })}
                    onDeleteRepayment={(loan, repayment) => setRepaymentDeleteTarget({ loan, repayment })}
                />
            )}
            {repaymentModal && (
                <RepaymentFormModal
                    key={repaymentModal.repayment?.id ?? `new-repayment-${repaymentModal.loan.id}`}
                    loan={repaymentModal.loan}
                    repayment={repaymentModal.repayment}
                    isSaving={savingRepayment}
                    requestError={repaymentModal.repayment ? updateRepaymentMutation.error : createRepaymentMutation.error}
                    onClose={() => setRepaymentModal(null)}
                    onSave={handleRepaymentSave}
                />
            )}
            {loanDeleteTarget && (
                <ConfirmActionModal
                    title="Delete loan?"
                    message={`Delete ${loanDeleteTarget.name || 'this loan'}? Its repayment history must be archived or removed by the server.`}
                    isPending={deleteLoanMutation.isPending}
                    error={deleteLoanMutation.error}
                    onClose={() => setLoanDeleteTarget(null)}
                    onConfirm={() => deleteLoanMutation.mutate(loanDeleteTarget.id)}
                />
            )}
            {repaymentDeleteTarget && (
                <ConfirmActionModal
                    title="Delete repayment?"
                    message={`Delete the ${formatCurrency(repaymentDeleteTarget.repayment.paymentAmount)} repayment dated ${formatDate(repaymentDeleteTarget.repayment.paymentDate)}? The server must reverse its principal, interest, and charges atomically.`}
                    isPending={deleteRepaymentMutation.isPending}
                    error={deleteRepaymentMutation.error}
                    onClose={() => setRepaymentDeleteTarget(null)}
                    onConfirm={() => deleteRepaymentMutation.mutate({
                        loanId: repaymentDeleteTarget.loan.id,
                        repaymentId: repaymentDeleteTarget.repayment.id,
                    })}
                />
            )}
        </section>
    );
}
