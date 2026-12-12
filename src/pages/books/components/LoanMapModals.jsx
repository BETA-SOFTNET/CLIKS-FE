import React, { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, X } from 'lucide-react';
import { loansService } from '../../../services';
import { formatFinancialCurrency } from '../../../lib/formatCurrency';
import {
    LOAN_TYPES,
    getEmiReminderStatus,
    isLoanCompleted,
    normalizeLoan,
    normalizeRepayment,
} from './loanMapUtils';

const fieldStyle = {
    width: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    padding: '0.65rem 0.75rem',
    borderRadius: '10px',
    border: '1px solid var(--border-color, #E2E8F0)',
    color: 'var(--text-main, #0F172A)',
    background: 'var(--card-bg, #FFFFFF)',
    font: 'inherit',
};

const labelStyle = {
    display: 'block',
    marginBottom: '0.35rem',
    color: 'var(--text-muted, #64748B)',
    fontSize: '0.69rem',
    fontWeight: 800,
    letterSpacing: '0.035em',
    textTransform: 'uppercase',
};

const buttonStyle = {
    border: 0,
    borderRadius: '10px',
    padding: '0.65rem 1rem',
    fontWeight: 800,
    fontSize: '0.8rem',
    cursor: 'pointer',
};

function getErrorMessage(error) {
    return error?.response?.data?.message || error?.message || 'Something went wrong. Please try again.';
}

function localToday() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatDate(value) {
    if (!value) return 'Not set';
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime())
        ? String(value)
        : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function ModalFrame({ title, onClose, children, maxWidth = '760px' }) {
    const titleId = useId();
    if (typeof document === 'undefined') return null;
    return createPortal(
        <div
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose?.();
            }}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 11000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
                background: 'rgba(15, 23, 42, 0.58)',
                backdropFilter: 'blur(5px)',
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onMouseDown={(event) => event.stopPropagation()}
                style={{
                    width: '100%',
                    maxWidth,
                    maxHeight: 'min(90dvh, 900px)',
                    overflowY: 'auto',
                    borderRadius: '18px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    background: 'var(--card-bg, #FFFFFF)',
                    color: 'var(--text-main, #0F172A)',
                    boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
                }}
            >
                <header style={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    padding: '1.1rem 1.25rem',
                    borderBottom: '1px solid var(--border-color, #E2E8F0)',
                    background: 'var(--card-bg, #FFFFFF)',
                }}>
                    <h2 id={titleId} style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900 }}>
                        {title}
                    </h2>
                    <button
                        type="button"
                        aria-label="Close dialog"
                        onClick={onClose}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            border: '1px solid var(--border-color, #E2E8F0)',
                            borderRadius: '9px',
                            padding: '0.35rem',
                            color: 'var(--text-muted, #64748B)',
                            background: 'var(--bg-color, #F8FAFC)',
                            cursor: 'pointer',
                        }}
                    >
                        <X size={18} />
                    </button>
                </header>
                <div style={{ padding: '1.25rem' }}>{children}</div>
            </section>
        </div>,
        document.body,
    );
}

function Field({ label, children, style }) {
    return (
        <label style={{ minWidth: 0, ...style }}>
            <span style={labelStyle}>{label}</span>
            {children}
        </label>
    );
}

function FormError({ children }) {
    if (!children) return null;
    return (
        <p role="alert" style={{
            margin: 0,
            padding: '0.7rem 0.85rem',
            borderRadius: '10px',
            border: '1px solid var(--accent-error-border, #FECACA)',
            color: 'var(--accent-error, #B91C1C)',
            background: 'var(--accent-error-bg, #FEF2F2)',
            fontSize: '0.8rem',
            fontWeight: 700,
        }}>
            {children}
        </p>
    );
}

const emptyLoanForm = () => ({
    name: '',
    type: LOAN_TYPES[0],
    lenderName: '',
    originalAmount: '',
    outstandingPrincipal: '',
    annualInterestRate: '',
    monthlyEmi: '',
    remainingTenureMonths: '',
    startDate: '',
    nextEmiDueDate: '',
    remindersEnabled: true,
    reminderDaysBefore: '3',
    notes: '',
});

export function LoanFormModal({ loan, isSaving, requestError, onClose, onSave }) {
    const normalized = loan ? normalizeLoan(loan) : null;
    const [form, setForm] = useState(() => normalized ? {
        name: normalized.name,
        type: normalized.type,
        lenderName: normalized.lenderName,
        originalAmount: normalized.originalAmount ?? '',
        outstandingPrincipal: normalized.outstandingPrincipal ?? '',
        annualInterestRate: normalized.annualInterestRate ?? '',
        monthlyEmi: normalized.monthlyEmi ?? '',
        remainingTenureMonths: normalized.remainingTenureMonths ?? '',
        startDate: String(normalized.startDate).slice(0, 10),
        nextEmiDueDate: String(normalized.nextEmiDueDate).slice(0, 10),
        remindersEnabled: normalized.remindersEnabled,
        reminderDaysBefore: String(normalized.reminderDaysBefore),
        notes: normalized.notes,
    } : emptyLoanForm());
    const [validationError, setValidationError] = useState('');
    const [submissionError, setSubmissionError] = useState('');

    const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        setValidationError('');
        const originalAmount = Number(form.originalAmount);
        const outstandingPrincipal = Number(form.outstandingPrincipal);
        const annualInterestRate = Number(form.annualInterestRate);
        const monthlyEmi = Number(form.monthlyEmi);
        const remainingTenureMonths = Number(form.remainingTenureMonths);
        const reminderDaysBefore = Number(form.reminderDaysBefore);
        setSubmissionError('');

        if (!form.name.trim() || !form.lenderName.trim()) {
            setValidationError('Enter both a loan name and lender name.');
            return;
        }
        if (!LOAN_TYPES.includes(form.type)) {
            setValidationError('Select a valid loan type.');
            return;
        }
        if (!Number.isFinite(originalAmount) || originalAmount <= 0) {
            setValidationError('Original loan amount must be greater than zero.');
            return;
        }
        if (form.outstandingPrincipal === '' || !Number.isFinite(outstandingPrincipal) || outstandingPrincipal < 0 || outstandingPrincipal > originalAmount) {
            setValidationError('Outstanding principal must be between zero and the original loan amount.');
            return;
        }
        if (form.annualInterestRate === '' || !Number.isFinite(annualInterestRate) || annualInterestRate < 0) {
            setValidationError('Annual interest rate must be zero or greater.');
            return;
        }
        if (!Number.isFinite(monthlyEmi) || monthlyEmi <= 0) {
            setValidationError('Monthly EMI must be greater than zero.');
            return;
        }
        if (form.remainingTenureMonths === '' || !Number.isInteger(remainingTenureMonths) || remainingTenureMonths < 0) {
            setValidationError('Remaining tenure must be a non-negative whole number of months.');
            return;
        }
        if (!form.startDate || !form.nextEmiDueDate || form.nextEmiDueDate < form.startDate) {
            setValidationError('Enter valid loan and EMI dates. The next EMI cannot be before the loan start date.');
            return;
        }
        if (!Number.isInteger(reminderDaysBefore) || reminderDaysBefore < 0 || reminderDaysBefore > 30) {
            setValidationError('Reminder lead time must be between zero and 30 days.');
            return;
        }

        try {
            await onSave({
            loan_name: form.name.trim(),
            loan_type: form.type,
            lender_name: form.lenderName.trim(),
            original_amount: originalAmount,
            outstanding_principal: outstandingPrincipal,
            annual_interest_rate: annualInterestRate,
            monthly_emi: monthlyEmi,
            remaining_tenure_months: remainingTenureMonths,
            loan_start_date: form.startDate,
            next_emi_due_date: form.nextEmiDueDate,
            reminders_enabled: form.remindersEnabled,
            reminder_days_before: reminderDaysBefore,
            notes: form.notes.trim(),
            });
        } catch (error) {
            setSubmissionError(getErrorMessage(error));
        }
    };

    return (
        <ModalFrame title={loan ? 'Edit Loan' : 'Add Loan'} onClose={onClose}>
            <form onSubmit={handleSubmit} noValidate>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '0.9rem' }}>
                    <Field label="Loan Name">
                        <input required autoFocus value={form.name} onChange={(event) => setField('name', event.target.value)} style={fieldStyle} maxLength={120} />
                    </Field>
                    <Field label="Loan Type">
                        <select value={form.type} onChange={(event) => setField('type', event.target.value)} style={fieldStyle}>
                            {LOAN_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                    </Field>
                    <Field label="Lender Name">
                        <input required value={form.lenderName} onChange={(event) => setField('lenderName', event.target.value)} style={fieldStyle} maxLength={120} />
                    </Field>
                    <Field label="Original Loan Amount">
                        <input type="number" min="0.01" step="0.01" required value={form.originalAmount} onChange={(event) => setField('originalAmount', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Current Outstanding Principal">
                        <input type="number" min="0" step="0.01" required value={form.outstandingPrincipal} onChange={(event) => setField('outstandingPrincipal', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Annual Interest Rate (%)">
                        <input type="number" min="0" step="0.01" required value={form.annualInterestRate} onChange={(event) => setField('annualInterestRate', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Monthly EMI">
                        <input type="number" min="0.01" step="0.01" required value={form.monthlyEmi} onChange={(event) => setField('monthlyEmi', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Remaining Tenure (Months)">
                        <input type="number" min="0" step="1" required value={form.remainingTenureMonths} onChange={(event) => setField('remainingTenureMonths', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Loan Start Date">
                        <input type="date" required value={form.startDate} onChange={(event) => setField('startDate', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Next EMI Due Date">
                        <input type="date" required value={form.nextEmiDueDate} onChange={(event) => setField('nextEmiDueDate', event.target.value)} style={fieldStyle} />
                    </Field>
                </div>

                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.8rem',
                    marginTop: '1rem',
                    padding: '0.9rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    background: 'var(--bg-color, #F8FAFC)',
                }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', fontWeight: 750 }}>
                        <input
                            type="checkbox"
                            checked={form.remindersEnabled}
                            onChange={(event) => setField('remindersEnabled', event.target.checked)}
                        />
                        Enable EMI reminders
                    </label>
                    {form.remindersEnabled && (
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', color: 'var(--text-muted, #64748B)' }}>
                            Remind me
                            <select
                                aria-label="Reminder lead time"
                                value={form.reminderDaysBefore}
                                onChange={(event) => setField('reminderDaysBefore', event.target.value)}
                                style={{ ...fieldStyle, width: 'auto', padding: '0.4rem 0.55rem' }}
                            >
                                {[0, 1, 3, 5, 7, 14].map((days) => <option key={days} value={days}>{days} days before</option>)}
                            </select>
                        </label>
                    )}
                </div>

                <Field label="Notes (Optional)" style={{ display: 'block', marginTop: '0.95rem' }}>
                    <textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} rows={3} maxLength={2000} style={{ ...fieldStyle, resize: 'vertical' }} />
                </Field>

                <FormError>{validationError || submissionError || (requestError ? getErrorMessage(requestError) : '')}</FormError>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.15rem' }}>
                    <button type="button" onClick={onClose} disabled={isSaving} style={{ ...buttonStyle, color: 'var(--text-main, #334155)', background: 'var(--bg-color, #F1F5F9)' }}>Cancel</button>
                    <button type="submit" disabled={isSaving} style={{ ...buttonStyle, color: '#FFFFFF', background: 'var(--primary, #1B6B3A)', opacity: isSaving ? 0.7 : 1 }}>
                        {isSaving ? 'Saving…' : 'Save Loan'}
                    </button>
                </div>
            </form>
        </ModalFrame>
    );
}

function makeIdempotencyKey() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function RepaymentFormModal({ loan, repayment, isSaving, requestError, onClose, onSave }) {
    const normalizedLoan = normalizeLoan(loan);
    const normalizedRepayment = repayment ? normalizeRepayment(repayment) : null;
    const [form, setForm] = useState(() => normalizedRepayment ? {
        paymentAmount: normalizedRepayment.paymentAmount ?? '',
        paymentDate: String(normalizedRepayment.paymentDate).slice(0, 10),
        paymentType: normalizedRepayment.paymentType.toLowerCase().replace(/\s+/g, '_'),
        principalAmount: normalizedRepayment.principalAmount,
        interestAmount: normalizedRepayment.interestAmount,
        chargesAmount: normalizedRepayment.chargesAmount,
        paymentMethod: normalizedRepayment.paymentMethod || 'Bank Transfer',
        notes: normalizedRepayment.notes,
    } : {
        paymentAmount: '',
        paymentDate: localToday(),
        paymentType: 'regular_emi',
        principalAmount: '',
        interestAmount: '',
        chargesAmount: '0',
        paymentMethod: 'Bank Transfer',
        notes: '',
    });
    const [validationError, setValidationError] = useState('');
    const [submissionError, setSubmissionError] = useState('');
    const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        setValidationError('');
        const paymentAmount = Number(form.paymentAmount);
        const principalAmount = Number(form.principalAmount);
        const interestAmount = Number(form.interestAmount);
        const chargesAmount = Number(form.chargesAmount);
        const toCents = (amount) => Math.round(amount * 100);
        const paymentCents = toCents(paymentAmount);
        const principalCents = toCents(principalAmount);
        const splitTotalCents = toCents(principalAmount) + toCents(interestAmount) + toCents(chargesAmount);
        const availablePrincipal = (normalizedLoan.outstandingPrincipal ?? 0)
            + (normalizedRepayment?.principalAmount ?? 0);
        setSubmissionError('');

        if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
            setValidationError('Payment amount must be greater than zero.');
            return;
        }
        if ([principalAmount, interestAmount, chargesAmount].some((amount) => !Number.isFinite(amount) || amount < 0)) {
            setValidationError('Principal, interest, and charges must be non-negative amounts.');
            return;
        }
        if ([form.principalAmount, form.interestAmount, form.chargesAmount].some((amount) => amount === '')) {
            setValidationError('Enter the principal, interest, and charges breakdown. Use zero when an amount does not apply.');
            return;
        }
        if (normalizedLoan.outstandingPrincipal === null) {
            setValidationError('The current outstanding principal is unavailable. Refresh the loan before recording a payment.');
            return;
        }
        if (paymentCents !== splitTotalCents) {
            setValidationError('Payment amount must equal principal, interest, and charges combined.');
            return;
        }
        if (principalCents > toCents(availablePrincipal)) {
            setValidationError('Principal repayment cannot exceed the outstanding principal.');
            return;
        }
        if (form.paymentType === 'additional_repayment' && principalCents <= 0) {
            setValidationError('An additional repayment must include a principal payment.');
            return;
        }
        if (!form.paymentDate || form.paymentDate > localToday()) {
            setValidationError('Choose a valid payment date that is not in the future.');
            return;
        }
        if (!form.paymentMethod.trim()) {
            setValidationError('Select a payment method.');
            return;
        }
        if (!repayment && normalizedLoan.nextEmiStatus.toLowerCase() === 'paid' && form.paymentType === 'regular_emi') {
            setValidationError('The next EMI is already marked as paid.');
            return;
        }

        const payload = {
            payment_amount: paymentAmount,
            payment_date: form.paymentDate,
            payment_type: form.paymentType,
            principal_amount: principalAmount,
            interest_amount: interestAmount,
            charges_amount: chargesAmount,
            payment_method: form.paymentMethod.trim(),
            notes: form.notes.trim(),
        };
        if (!repayment) payload.idempotency_key = makeIdempotencyKey();
        try {
            await onSave(payload);
        } catch (error) {
            setSubmissionError(getErrorMessage(error));
        }
    };

    return (
        <ModalFrame title={repayment ? 'Edit Repayment' : `Add Repayment — ${normalizedLoan.name}`} onClose={onClose} maxWidth="620px">
            <form onSubmit={handleSubmit} noValidate>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: '0.9rem' }}>
                    <Field label="Payment Amount">
                        <input type="number" min="0.01" step="0.01" required value={form.paymentAmount} onChange={(event) => setField('paymentAmount', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Payment Date">
                        <input type="date" max={localToday()} required value={form.paymentDate} onChange={(event) => setField('paymentDate', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Payment Type">
                        <select value={form.paymentType} onChange={(event) => setField('paymentType', event.target.value)} style={fieldStyle}>
                            <option value="regular_emi">Regular EMI</option>
                            <option value="additional_repayment">Additional Repayment</option>
                        </select>
                    </Field>
                    <Field label="Principal Amount">
                        <input type="number" min="0" step="0.01" required value={form.principalAmount} onChange={(event) => setField('principalAmount', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Interest Amount">
                        <input type="number" min="0" step="0.01" required value={form.interestAmount} onChange={(event) => setField('interestAmount', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Other Charges">
                        <input type="number" min="0" step="0.01" required value={form.chargesAmount} onChange={(event) => setField('chargesAmount', event.target.value)} style={fieldStyle} />
                    </Field>
                    <Field label="Payment Method">
                        <select value={form.paymentMethod} onChange={(event) => setField('paymentMethod', event.target.value)} style={fieldStyle}>
                            {['Bank Transfer', 'UPI', 'Auto-debit', 'Cash', 'Card', 'Other'].map((method) => <option key={method} value={method}>{method}</option>)}
                        </select>
                    </Field>
                </div>
                <Field label="Notes (Optional)" style={{ display: 'block', marginTop: '0.95rem' }}>
                    <textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} rows={3} maxLength={2000} style={{ ...fieldStyle, resize: 'vertical' }} />
                </Field>
                <p style={{ margin: '0.6rem 0 0', color: 'var(--text-muted, #64748B)', fontSize: '0.75rem' }}>
                    Outstanding principal is reduced only by the principal amount—not by the full EMI.
                </p>
                <FormError>{validationError || submissionError || (requestError ? getErrorMessage(requestError) : '')}</FormError>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.15rem' }}>
                    <button type="button" onClick={onClose} disabled={isSaving} style={{ ...buttonStyle, color: 'var(--text-main, #334155)', background: 'var(--bg-color, #F1F5F9)' }}>Cancel</button>
                    <button type="submit" disabled={isSaving} style={{ ...buttonStyle, color: '#FFFFFF', background: 'var(--primary, #1B6B3A)', opacity: isSaving ? 0.7 : 1 }}>
                        {isSaving ? 'Saving…' : repayment ? 'Save Changes' : 'Save Repayment'}
                    </button>
                </div>
            </form>
        </ModalFrame>
    );
}

function DataMessage({ error, children }) {
    if (!error && !children) return null;
    return (
        <p role={error ? 'alert' : 'status'} style={{
            margin: '0.5rem 0',
            color: error ? 'var(--accent-error, #B91C1C)' : 'var(--text-muted, #64748B)',
            fontSize: '0.78rem',
            fontWeight: 650,
        }}>
            {error ? getErrorMessage(error) : children}
        </p>
    );
}

export function LoanDetailsModal({ loan: loanFromList, plan, currencySymbol, onClose, onAddRepayment, onEditRepayment, onDeleteRepayment }) {
    const formatCurrency = amount => formatFinancialCurrency(amount, currencySymbol);
    const listLoan = normalizeLoan(loanFromList);
    const loanQuery = useQuery({
        queryKey: ['loan-map-detail', listLoan.id],
        queryFn: () => loansService.getLoan(listLoan.id),
        enabled: listLoan.id !== null && listLoan.id !== undefined,
    });
    const repaymentQuery = useQuery({
        queryKey: ['loan-map-repayments', listLoan.id],
        queryFn: () => loansService.getRepayments(listLoan.id),
        enabled: listLoan.id !== null && listLoan.id !== undefined,
    });
    const detailedLoan = loanQuery.data?.loan ?? loanQuery.data;
    const loan = normalizeLoan(detailedLoan && typeof detailedLoan === 'object' ? detailedLoan : loanFromList);
    const repaymentRows = Array.isArray(repaymentQuery.data)
        ? repaymentQuery.data
        : Array.isArray(repaymentQuery.data?.repayments)
            ? repaymentQuery.data.repayments
            : null;
    const repayments = (repaymentRows ?? []).map(normalizeRepayment).sort((a, b) =>
        String(b.paymentDate).localeCompare(String(a.paymentDate)),
    );
    const repaymentResponseError = repaymentQuery.isSuccess && repaymentRows === null
        ? new Error('The repayment API returned an unsupported response.')
        : null;
    const principalPaid = repaymentRows === null
        ? null
        : repayments.reduce((sum, item) => sum + item.principalAmount, 0);
    const interestPaid = repaymentRows === null
        ? null
        : repayments.reduce((sum, item) => sum + item.interestAmount, 0);
    const status = getEmiReminderStatus(loan, repayments);
    const schedule = plan?.schedules?.[loan.id] ?? [];

    return (
        <ModalFrame title={`${loan.name || 'Loan'} Details`} onClose={onClose} maxWidth="900px">
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.8rem' }}>
                <button type="button" onClick={() => onAddRepayment?.(loan)} style={{ ...buttonStyle, background: 'var(--primary, #1B6B3A)', color: '#FFFFFF' }}>
                    + Add Repayment
                </button>
            </div>

            <DataMessage error={loanQuery.error} />
            {loanQuery.isFetching && <DataMessage>Refreshing loan information…</DataMessage>}

            <section style={{ marginBottom: '1rem' }}>
                <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.92rem', fontWeight: 850 }}>Complete Loan Information</h3>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
                    gap: '0.55rem',
                }}>
                    {[
                        ['Loan name', loan.name],
                        ['Loan type', loan.type],
                        ['Lender', loan.lenderName],
                        ['Original amount', formatCurrency(loan.originalAmount)],
                        ['Outstanding balance', formatCurrency(loan.outstandingPrincipal)],
                        ['Principal repaid', formatCurrency(principalPaid)],
                        ['Interest paid', formatCurrency(interestPaid)],
                        ['Annual interest', `${loan.annualInterestRate ?? 0}%`],
                        ['Monthly EMI', formatCurrency(loan.monthlyEmi)],
                        ['Remaining tenure', `${loan.remainingTenureMonths ?? 0} months`],
                        ['Loan start date', formatDate(loan.startDate)],
                        ['Status', isLoanCompleted(loan) ? 'Completed' : 'Active'],
                    ].map(([label, value]) => (
                        <div key={label} style={{ padding: '0.7rem', borderRadius: '10px', background: 'var(--bg-color, #F8FAFC)' }}>
                            <div style={{ color: 'var(--text-muted, #64748B)', fontSize: '0.67rem', fontWeight: 800, textTransform: 'uppercase' }}>{label}</div>
                            <div style={{ marginTop: '0.2rem', fontSize: '0.83rem', fontWeight: 800, overflowWrap: 'anywhere' }}>{value ?? '—'}</div>
                        </div>
                    ))}
                </div>
                {loan.notes && <p style={{ margin: '0.75rem 0 0', color: 'var(--text-muted, #64748B)', fontSize: '0.8rem', whiteSpace: 'pre-wrap' }}>Notes: {loan.notes}</p>}
            </section>

            <section style={{ marginBottom: '1rem' }}>
                <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.92rem', fontWeight: 850 }}>Upcoming EMI Details</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center', padding: '0.8rem', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px' }}>
                    <span>Due {formatDate(loan.nextEmiDueDate)}</span>
                    {status && <span style={{ padding: '0.2rem 0.55rem', borderRadius: '999px', background: 'var(--bg-color, #F1F5F9)', fontSize: '0.73rem', fontWeight: 800 }}>{status}</span>}
                    <span style={{ color: 'var(--text-muted, #64748B)', fontSize: '0.78rem' }}>
                        Reminders {loan.remindersEnabled ? `on (${loan.reminderDaysBefore} days before)` : 'off'}
                    </span>
                </div>
            </section>

            <section style={{ marginBottom: '1rem' }}>
                <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.92rem', fontWeight: 850 }}>Repayment History</h3>
                {repaymentQuery.isPending ? (
                    <DataMessage>Loading repayment history…</DataMessage>
                ) : repaymentQuery.error ? (
                    <DataMessage error={repaymentQuery.error} />
                ) : repaymentResponseError ? (
                    <DataMessage error={repaymentResponseError} />
                ) : repayments.length === 0 ? (
                    <DataMessage>No repayments have been recorded for this loan.</DataMessage>
                ) : (
                    <div style={{ overflowX: 'auto', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px' }}>
                        <table style={{ width: '100%', minWidth: '650px', borderCollapse: 'collapse', fontSize: '0.77rem' }}>
                            <thead>
                                <tr style={{ textAlign: 'left', background: 'var(--bg-color, #F8FAFC)' }}>
                                    {['Date', 'Type', 'Payment', 'Principal', 'Interest', 'Charges', 'Method', 'Actions'].map((heading) => (
                                        <th key={heading} style={{ padding: '0.65rem', color: 'var(--text-muted, #64748B)', fontSize: '0.66rem', textTransform: 'uppercase' }}>{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {repayments.map((item) => (
                                    <tr key={item.id} style={{ borderTop: '1px solid var(--border-color, #E2E8F0)' }}>
                                        <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatDate(item.paymentDate)}</td>
                                        <td style={{ padding: '0.65rem' }}>{item.paymentType.replace(/_/g, ' ')}</td>
                                        <td style={{ padding: '0.65rem', whiteSpace: 'nowrap', fontWeight: 800 }}>{formatCurrency(item.paymentAmount)}</td>
                                        <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(item.principalAmount)}</td>
                                        <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(item.interestAmount)}</td>
                                        <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(item.chargesAmount)}</td>
                                        <td style={{ padding: '0.65rem' }}>{item.paymentMethod || '—'}</td>
                                        <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>
                                            <button type="button" onClick={() => onEditRepayment?.(loan, item)} style={{ border: 0, color: 'var(--primary, #1B6B3A)', background: 'transparent', fontWeight: 800, cursor: 'pointer' }}>Edit</button>
                                            <button type="button" onClick={() => onDeleteRepayment?.(loan, item)} style={{ border: 0, color: 'var(--accent-error, #B91C1C)', background: 'transparent', fontWeight: 800, cursor: 'pointer' }}>Delete</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
                    <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 850 }}>Estimated Repayment Schedule</h3>
                    <span style={{ color: 'var(--text-muted, #64748B)', fontSize: '0.7rem' }}>Projection only; actual results depend on lender terms and payment timing.</span>
                </div>
                {plan?.errors?.length > 0 ? (
                    <DataMessage>{plan.errors[0]}</DataMessage>
                ) : schedule.length === 0 ? (
                    <DataMessage>No estimated schedule is available for this loan.</DataMessage>
                ) : (
                    <>
                        <div style={{ overflowX: 'auto', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px' }}>
                            <table style={{ width: '100%', minWidth: '560px', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
                                <thead>
                                    <tr style={{ textAlign: 'left', background: 'var(--bg-color, #F8FAFC)' }}>
                                        {['Due date', 'Est. payment', 'Est. principal', 'Est. interest', 'Est. charges', 'Est. balance'].map((heading) => (
                                            <th key={heading} style={{ padding: '0.65rem', color: 'var(--text-muted, #64748B)', fontSize: '0.66rem', textTransform: 'uppercase' }}>{heading}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {schedule.slice(0, 24).map((row, index) => (
                                        <tr key={`${row.date}-${index}`} style={{ borderTop: '1px solid var(--border-color, #E2E8F0)' }}>
                                            <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatDate(row.date)}</td>
                                            <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(row.payment)}</td>
                                            <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(row.principal)}</td>
                                            <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(row.interest)}</td>
                                            <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(row.charges)}</td>
                                            <td style={{ padding: '0.65rem', whiteSpace: 'nowrap' }}>{formatCurrency(row.remainingBalance)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {schedule.length > 24 && <DataMessage>Showing the first 24 estimated installments.</DataMessage>}
                    </>
                )}
            </section>
        </ModalFrame>
    );
}

export function ConfirmActionModal({ title, message, actionLabel, isPending, error, onClose, onConfirm }) {
    return (
        <ModalFrame title={title} onClose={isPending ? undefined : onClose} maxWidth="440px">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                <div style={{ display: 'grid', placeItems: 'center', width: 40, height: 40, flexShrink: 0, borderRadius: '11px', color: 'var(--accent-error, #DC2626)', background: 'var(--accent-error-bg, #FEF2F2)' }}>
                    <AlertTriangle size={20} />
                </div>
                <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted, #475569)', fontSize: '0.84rem', lineHeight: 1.5 }}>{message}</p>
            </div>
            <FormError>{error ? getErrorMessage(error) : ''}</FormError>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '1.25rem' }}>
                <button type="button" onClick={onClose} disabled={isPending} style={{ ...buttonStyle, color: 'var(--text-main, #334155)', background: 'var(--bg-color, #F1F5F9)' }}>Cancel</button>
                <button type="button" onClick={onConfirm} disabled={isPending} style={{ ...buttonStyle, color: '#FFFFFF', background: 'var(--accent-error, #DC2626)', opacity: isPending ? 0.7 : 1 }}>
                    {isPending ? 'Deleting…' : actionLabel || 'Delete'}
                </button>
            </div>
        </ModalFrame>
    );
}
