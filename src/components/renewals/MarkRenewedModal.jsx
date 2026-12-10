import React, { useEffect, useState } from 'react';
import RenewalDialog from './RenewalDialog';
import { CheckCircle2 } from 'lucide-react';
import { formatRenewalDisplayDate, getNextExpiryDateSuggestion } from '../../lib/renewalUtils';

export default function MarkRenewedModal({
    renewal,
    currencySymbol = '₹',
    isSubmitting = false,
    onClose,
    onConfirm,
}) {
    const [newExpiryDate, setNewExpiryDate] = useState('');
    const [cost, setCost] = useState('');
    const [notes, setNotes] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (!renewal) return;
        setNewExpiryDate(getNextExpiryDateSuggestion(renewal.expiryDate, renewal.frequency));
        setCost(renewal.renewalCost ? String(renewal.renewalCost) : '');
        setNotes('');
        setError('');
    }, [renewal]);

    if (!renewal) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!newExpiryDate) {
            setError('Please select the new expiry date.');
            return;
        }
        try {
            await onConfirm({
                id: renewal.id,
                newExpiryDate,
                cost: cost === '' ? 0 : Number(cost),
                notes: notes.trim(),
            });
        } catch (err) {
            setError(err?.message || 'Unable to mark renewal complete.');
        }
    };

    return (
        <RenewalDialog
            titleId="mark-renewed-title"
            title="Mark as Renewed"
            icon={CheckCircle2}
            busy={isSubmitting}
            onClose={onClose}
        >
            <form className="modal-form" onSubmit={handleSubmit}>
                <div className="renewal-modal-body">
                    <p className="renewal-mark-summary">
                        Updating <strong>{renewal.title}</strong> (current expiry:{' '}
                        <strong>{formatRenewalDisplayDate(renewal.expiryDate)}</strong>).
                    </p>

                    <div className="modal-field">
                        <label htmlFor="renewed-new-expiry-input" className="modal-label">New Expiry Date *</label>
                        <input
                            id="renewed-new-expiry-input"
                            type="date"
                            className="modal-input"
                            value={newExpiryDate}
                            onChange={(e) => setNewExpiryDate(e.target.value)}
                            required
                        />
                    </div>

                    <div className="modal-field">
                        <label htmlFor="renewed-cost-input" className="modal-label">
                            Renewal Cost Paid ({currencySymbol})
                        </label>
                        <input
                            id="renewed-cost-input"
                            type="number"
                            min="0"
                            step="any"
                            className="modal-input"
                            placeholder="0.00"
                            value={cost}
                            onChange={(e) => setCost(e.target.value)}
                        />
                    </div>

                    <div className="modal-field">
                        <label htmlFor="renewed-notes-input" className="modal-label">Renewal Reference / Note</label>
                        <input
                            id="renewed-notes-input"
                            type="text"
                            className="modal-input"
                            placeholder="e.g. Receipt #4821, policy endorsed"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                        />
                    </div>

                    {error && <p role="alert" className="renewal-form-error">{error}</p>}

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
                        {isSubmitting ? 'Updating...' : 'Confirm Renewal'}
                    </button>
                </div>
            </form>
        </RenewalDialog>
    );
}
