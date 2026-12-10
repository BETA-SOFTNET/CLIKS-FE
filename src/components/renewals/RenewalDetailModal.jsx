import React from 'react';
import RenewalDialog from './RenewalDialog';
import { Calendar, CheckCircle2, Edit2, History, ShieldCheck, Trash2 } from 'lucide-react';
import { formatRenewalDisplayDate } from '../../lib/renewalUtils';
import RenewalStatusBadge from './RenewalStatusBadge';

export default function RenewalDetailModal({
    renewal,
    formatCurrency,
    onClose,
    onEdit,
    onDelete,
    onMarkRenewed,
}) {
    if (!renewal) return null;

    return (
        <RenewalDialog
            titleId="renewal-detail-title"
            title={renewal.title}
            subtitle={
                <div className="renewal-detail-subtitle">
                    <span className="renewal-category-tag">{renewal.category}</span>
                    <RenewalStatusBadge status={renewal.status} />
                </div>
            }
            closeLabel="Close details"
            wide
            onClose={onClose}
        >
            <div className="renewal-modal-body">
                <div className="renewal-detail-grid">
                    <div className="renewal-detail-cell">
                        <span className="modal-label">Expiry Date</span>
                        <strong>{formatRenewalDisplayDate(renewal.expiryDate)}</strong>
                    </div>
                    <div className="renewal-detail-cell">
                        <span className="modal-label">Remaining Time</span>
                        <strong>{renewal.remainingLabel}</strong>
                    </div>
                    <div className="renewal-detail-cell">
                        <span className="modal-label">Issue Date</span>
                        <strong>{renewal.issueDate ? formatRenewalDisplayDate(renewal.issueDate) : 'Not provided'}</strong>
                    </div>
                    <div className="renewal-detail-cell">
                        <span className="modal-label">Renewal Cost</span>
                        <strong>{renewal.renewalCost > 0 ? formatCurrency(renewal.renewalCost) : 'None / Free'}</strong>
                    </div>
                    <div className="renewal-detail-cell">
                        <span className="modal-label">Reminder Window</span>
                        <strong>{renewal.reminderDays} days before expiry</strong>
                    </div>
                    <div className="renewal-detail-cell">
                        <span className="modal-label">Frequency</span>
                        <strong>{renewal.frequency || 'Yearly'}</strong>
                    </div>
                </div>

                {(renewal.documentNumber || renewal.hasDocumentNumber) && (
                    <div className="renewal-privacy-note">
                        <ShieldCheck size={14} aria-hidden="true" />
                        <span>
                            {renewal.documentNumber
                                ? `Document Reference (active session only): ${renewal.documentNumber}`
                                : 'A sensitive document number was associated when created; omitted from browser storage for privacy.'}
                        </span>
                    </div>
                )}

                {renewal.notes && (
                    <div className="renewal-detail-notes">
                        <span className="modal-label">Notes</span>
                        <p>{renewal.notes}</p>
                    </div>
                )}

                <div className="renewal-history-section">
                    <div className="renewal-history-title">
                        <History size={15} aria-hidden="true" />
                        <span>Renewal History ({renewal.renewalHistory?.length || 0})</span>
                    </div>
                    {!renewal.renewalHistory?.length ? (
                        <p className="renewal-history-empty">No past renewals recorded yet.</p>
                    ) : (
                        <ul className="renewal-history-list">
                            {renewal.renewalHistory.map((item) => (
                                <li key={item.id} className="renewal-history-item">
                                    <div>
                                        <div className="renewal-history-dates">
                                            <Calendar size={12} aria-hidden="true" />
                                            <span>
                                                {item.previousExpiryDate ? formatRenewalDisplayDate(item.previousExpiryDate) : 'Prior'}
                                                {' -> '}
                                                <strong>{formatRenewalDisplayDate(item.newExpiryDate)}</strong>
                                            </span>
                                        </div>
                                        {item.notes && <div className="renewal-history-note">{item.notes}</div>}
                                    </div>
                                    <div className="renewal-history-right">
                                        {item.cost > 0 && <strong>{formatCurrency(item.cost)}</strong>}
                                        <span>{formatRenewalDisplayDate(item.renewedAt)}</span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

            </div>
            <div className="modal-footer">
                <button
                    type="button"
                    className="modal-btn-cancel"
                    onClick={() => onDelete?.(renewal)}
                >
                    <Trash2 size={14} />
                    Delete
                </button>
                <button
                    type="button"
                    className="modal-btn-cancel"
                    onClick={() => {
                        onClose?.();
                        onEdit?.(renewal);
                    }}
                >
                    <Edit2 size={14} />
                    Edit
                </button>
                <button
                    type="button"
                    className="modal-btn-submit"
                    onClick={() => {
                        onClose?.();
                        onMarkRenewed?.(renewal);
                    }}
                >
                    <CheckCircle2 size={14} />
                    Mark as Renewed
                </button>
            </div>
        </RenewalDialog>
    );
}
