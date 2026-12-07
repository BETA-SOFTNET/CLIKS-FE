import React from 'react';
import { Calendar, CheckCircle2, Edit2, Eye, RefreshCw, Trash2, Bell } from 'lucide-react';
import { formatRenewalDisplayDate } from '../../lib/renewalUtils';
import RenewalStatusBadge, { getCategoryIcon } from './RenewalStatusBadge';

export default function RenewalCard({
    renewal,
    formatCurrency,
    onView,
    onEdit,
    onDelete,
    onMarkRenewed,
    isMutating = false,
}) {
    const CategoryIcon = getCategoryIcon(renewal.category);

    return (
        <article className={`renewal-card renewal-card-${renewal.status.toLowerCase().replace(/\s+/g, '-')}`}>
            <div className="renewal-card-top">
                <div className="renewal-card-left">
                    <div className="renewal-card-icon" aria-hidden="true">
                        <CategoryIcon size={18} />
                    </div>
                    <div className="renewal-card-heading">
                        <h3 className="renewal-card-title">{renewal.title}</h3>
                        <div className="renewal-card-badges">
                            <span className="renewal-category-tag">{renewal.category}</span>
                            <RenewalStatusBadge status={renewal.status} />
                        </div>
                    </div>
                </div>

                <div className="renewal-card-right">
                    <div className="renewal-card-cost">
                        {renewal.renewalCost > 0 ? formatCurrency(renewal.renewalCost) : 'No fee'}
                    </div>
                    <div className={`renewal-remaining-text renewal-remaining-${renewal.status.toLowerCase().replace(/\s+/g, '-')}`}>
                        {renewal.remainingLabel}
                    </div>
                </div>
            </div>

            <div className="renewal-card-meta">
                <span className="renewal-meta-chip">
                    <Calendar size={13} aria-hidden="true" />
                    Expires: <strong>{formatRenewalDisplayDate(renewal.expiryDate)}</strong>
                </span>
                <span className="renewal-meta-chip">
                    <RefreshCw size={13} aria-hidden="true" />
                    {renewal.frequency || 'Yearly'}
                </span>
                <span className="renewal-meta-chip">
                    <Bell size={13} aria-hidden="true" />
                    {renewal.reminderDays}d notice
                </span>
                {renewal.documentNumber && (
                    <span className="renewal-meta-chip renewal-doc-chip" title="Session-only sensitive number">
                        Ref: {renewal.documentNumber}
                    </span>
                )}
            </div>

            {renewal.notes && (
                <p className="renewal-card-notes">{renewal.notes}</p>
            )}

            <div className="renewal-card-footer">
                <div className="renewal-history-hint">
                    {renewal.renewalHistory?.length > 0
                        ? `Renewed ${renewal.renewalHistory.length} time${renewal.renewalHistory.length > 1 ? 's' : ''}`
                        : (renewal.issueDate ? `Issued ${formatRenewalDisplayDate(renewal.issueDate)}` : 'Manual / OCR entry')}
                </div>
                <div className="renewal-card-actions">
                    <button
                        type="button"
                        className="renewal-action-pill"
                        onClick={() => onView(renewal)}
                        title="View details"
                        aria-label={`View ${renewal.title}`}
                    >
                        <Eye size={14} />
                        <span>View</span>
                    </button>
                    <button
                        type="button"
                        className="renewal-action-pill renewal-action-renew"
                        onClick={() => onMarkRenewed(renewal)}
                        disabled={isMutating}
                        title="Mark as renewed"
                        aria-label={`Mark ${renewal.title} as renewed`}
                    >
                        <CheckCircle2 size={14} />
                        <span>Renewed</span>
                    </button>
                    <button
                        type="button"
                        className="action-btn hover-blue"
                        onClick={() => onEdit(renewal)}
                        disabled={isMutating}
                        title="Edit"
                        aria-label={`Edit ${renewal.title}`}
                    >
                        <Edit2 size={15} />
                    </button>
                    <button
                        type="button"
                        className="action-btn hover-red"
                        onClick={() => onDelete(renewal)}
                        disabled={isMutating}
                        title="Delete"
                        aria-label={`Delete ${renewal.title}`}
                    >
                        <Trash2 size={15} />
                    </button>
                </div>
            </div>
        </article>
    );
}
