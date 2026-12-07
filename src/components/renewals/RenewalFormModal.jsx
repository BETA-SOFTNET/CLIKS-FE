import React, { useEffect, useState } from 'react';
import RenewalDialog from './RenewalDialog';
import { CalendarCheck2 } from 'lucide-react';
import {
    REMINDER_OPTIONS,
    RENEWAL_CATEGORIES,
    RENEWAL_FREQUENCIES,
} from '../../lib/renewalUtils';
import RenewalOcrDropzone from './RenewalOcrDropzone';

const EMPTY_FORM = {
    title: '',
    category: 'Driving Licence',
    documentNumber: '',
    issueDate: '',
    expiryDate: '',
    renewalCost: '',
    reminderDays: 30,
    frequency: 'Yearly',
    notes: '',
};

export default function RenewalFormModal({
    isOpen,
    editingRenewal = null,
    currencySymbol = '₹',
    isSubmitting = false,
    isLocalStorage = false,
    onClose,
    onSubmit,
}) {
    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        if (editingRenewal) {
            setForm({
                title: editingRenewal.title || '',
                category: editingRenewal.category || 'Other Documents',
                documentNumber: editingRenewal.documentNumber || '',
                issueDate: editingRenewal.issueDate || '',
                expiryDate: editingRenewal.expiryDate || '',
                renewalCost:
                    editingRenewal.renewalCost !== undefined && editingRenewal.renewalCost !== null && editingRenewal.renewalCost !== 0
                        ? String(editingRenewal.renewalCost)
                        : '',
                reminderDays: Number(editingRenewal.reminderDays) || 30,
                frequency: editingRenewal.frequency || 'Yearly',
                notes: editingRenewal.notes || '',
            });
        } else {
            setForm(EMPTY_FORM);
        }
        setFormError('');
    }, [isOpen, editingRenewal]);

    if (!isOpen) return null;

    const handleExtractedFields = (parsed) => {
        if (!parsed) return;
        setForm((prev) => ({
            ...prev,
            title: prev.title.trim() ? prev.title : (parsed.title || prev.title),
            category: parsed.category || prev.category,
            documentNumber: parsed.documentNumber || prev.documentNumber,
            issueDate: parsed.issueDate || prev.issueDate,
            // Never overwrite user's expiry date with blank when OCR couldn't find one
            expiryDate: parsed.expiryDate ? parsed.expiryDate : prev.expiryDate,
            renewalCost: parsed.renewalCost ? String(parsed.renewalCost) : prev.renewalCost,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');

        if (!form.title.trim()) {
            setFormError('Please enter a renewal title.');
            return;
        }
        if (!form.expiryDate) {
            setFormError('Please select or enter the expiry date.');
            return;
        }
        if (form.issueDate && form.expiryDate && form.issueDate > form.expiryDate) {
            setFormError('Issue date cannot be later than the expiry date.');
            return;
        }
        if (form.renewalCost !== '' && (Number.isNaN(Number(form.renewalCost)) || Number(form.renewalCost) < 0)) {
            setFormError('Renewal cost must be zero or a positive amount.');
            return;
        }

        try {
            await onSubmit({
                title: form.title.trim(),
                category: form.category,
                documentNumber: form.documentNumber.trim(),
                issueDate: form.issueDate || '',
                expiryDate: form.expiryDate,
                renewalCost: form.renewalCost === '' ? 0 : Number(form.renewalCost),
                reminderDays: Number(form.reminderDays) || 30,
                frequency: form.frequency,
                notes: form.notes.trim(),
            });
        } catch (err) {
            setFormError(err?.message || 'Unable to save renewal entry.');
        }
    };

    return (
        <RenewalDialog
            titleId="renewal-form-title"
            title={editingRenewal ? 'Edit Renewal' : 'Add Renewal'}
            icon={CalendarCheck2}
            closeLabel="Close renewal form"
            wide
            busy={isSubmitting}
            onClose={onClose}
        >
            <form className="modal-form" onSubmit={handleSubmit}>
                <div className="renewal-modal-body">
                    {isLocalStorage && (
                        <p className="renewal-local-note">Renewal details are currently stored on this device.</p>
                    )}
                    <RenewalOcrDropzone onExtracted={handleExtractedFields} />

                    <div className="renewal-form-grid">
                        <div className="modal-field renewal-field-span-2">
                            <label htmlFor="renewal-title-input" className="modal-label">Renewal Title *</label>
                            <input
                                id="renewal-title-input"
                                type="text"
                                className="modal-input"
                                placeholder="e.g. Indian Passport, Car Insurance, Figma Pro"
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                required
                            />
                        </div>

                        <div className="modal-field">
                            <label htmlFor="renewal-category-select" className="modal-label">Category *</label>
                            <select
                                id="renewal-category-select"
                                className="modal-select"
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            >
                                {RENEWAL_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>

                        <div className="modal-field">
                            <label htmlFor="renewal-doc-num-input" className="modal-label">Document Number (Optional)</label>
                            <input
                                id="renewal-doc-num-input"
                                type="text"
                                className="modal-input"
                                placeholder="Session-only (not stored locally)"
                                value={form.documentNumber}
                                onChange={(e) => setForm({ ...form, documentNumber: e.target.value })}
                            />
                        </div>

                        <div className="modal-field">
                            <label htmlFor="renewal-issue-date-input" className="modal-label">Issue Date (Optional)</label>
                            <input
                                id="renewal-issue-date-input"
                                type="date"
                                className="modal-input"
                                value={form.issueDate}
                                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                            />
                        </div>

                        <div className="modal-field">
                            <label htmlFor="renewal-expiry-date-input" className="modal-label">Expiry Date *</label>
                            <input
                                id="renewal-expiry-date-input"
                                type="date"
                                className="modal-input"
                                value={form.expiryDate}
                                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                                required
                            />
                        </div>

                        <div className="modal-field">
                            <label htmlFor="renewal-cost-input" className="modal-label">
                                Renewal Cost ({currencySymbol}) (Optional)
                            </label>
                            <input
                                id="renewal-cost-input"
                                type="number"
                                min="0"
                                step="any"
                                className="modal-input"
                                placeholder="0.00"
                                value={form.renewalCost}
                                onChange={(e) => setForm({ ...form, renewalCost: e.target.value })}
                            />
                        </div>

                        <div className="modal-field">
                            <label htmlFor="renewal-reminder-select" className="modal-label">Reminder Before Expiry</label>
                            <select
                                id="renewal-reminder-select"
                                className="modal-select"
                                value={form.reminderDays}
                                onChange={(e) => setForm({ ...form, reminderDays: Number(e.target.value) })}
                            >
                                {REMINDER_OPTIONS.map((days) => (
                                    <option key={days} value={days}>{days} days before expiry</option>
                                ))}
                            </select>
                        </div>

                        <div className="modal-field renewal-field-span-2">
                            <label htmlFor="renewal-frequency-select" className="modal-label">Recurring Frequency</label>
                            <select
                                id="renewal-frequency-select"
                                className="modal-select"
                                value={form.frequency}
                                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                            >
                                {RENEWAL_FREQUENCIES.map((freq) => (
                                    <option key={freq} value={freq}>{freq}</option>
                                ))}
                            </select>
                        </div>

                        <div className="modal-field renewal-field-span-2">
                            <label htmlFor="renewal-notes-input" className="modal-label">Notes (Optional)</label>
                            <textarea
                                id="renewal-notes-input"
                                rows={2}
                                className="modal-textarea"
                                placeholder="Provider portal, agent contact, auto-debit account, etc."
                                value={form.notes}
                                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                            />
                        </div>
                    </div>

                    {formError && (
                        <p role="alert" className="renewal-form-error">{formError}</p>
                    )}

                </div>
                <div className="modal-footer">
                    <button
                        type="button"
                        className="modal-btn-cancel"
                        disabled={isSubmitting}
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="modal-btn-submit"
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Saving...' : (editingRenewal ? 'Save Changes' : 'Save Renewal')}
                    </button>
                </div>
            </form>
        </RenewalDialog>
    );
}
