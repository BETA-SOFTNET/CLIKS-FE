import { formatFinancialCurrency } from '../../../lib/formatCurrency';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, Trash2, X } from 'lucide-react';
import '../../../styles/modals.css';
import './accounting-description.css';

export default function AccountingDescriptionCell({ name, description, onOpen }) {
    const previewRef = useRef(null);
    const [isTruncated, setIsTruncated] = useState(false);
    const interactive = Boolean(onOpen && isTruncated);

    useLayoutEffect(() => {
        const preview = previewRef.current;
        const measure = () => {
            if (previewRef.current === preview) {
                setIsTruncated(preview.scrollWidth > preview.clientWidth);
            }
        };
        measure();
        document.fonts?.ready.then(measure);
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(preview);
        return () => observer.disconnect();
    }, [description, isTruncated]);

    const Preview = interactive ? 'button' : 'span';

    return (
        <td className="accounting-description-cell">
            <Preview
                ref={previewRef}
                className="accounting-description-preview"
                {...(interactive && {
                    type: 'button',
                    'aria-label': `View description for ${name}`,
                    onClick: () => onOpen({ name, description }),
                })}
            >
                {description || '—'}
            </Preview>
        </td>
    );
}

export function AccountingDescriptionDialog({ name, description, onClose }) {
    const dialogRef = useRef(null);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (typeof dialog.showModal !== 'function') {
            dialog.setAttribute('open', '');
            return;
        }
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return createPortal(
        <dialog
            ref={dialogRef}
            className="modal-card accounting-description-dialog"
            aria-labelledby="accounting-description-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <header className="modal-header">
                <h2 id="accounting-description-title" className="modal-title">Description Details</h2>
                <button type="button" className="modal-close-btn" aria-label="Close description details" onClick={onClose}>
                    <X size={16} />
                </button>
            </header>
            <div className="accounting-description-body">
                <h3>{name}</h3>
                <p>{description}</p>
            </div>
        </dialog>,
        document.body
    );
}

export function IncomeDetailsDialog({ record, dateLabel, timeLabel, amountLabel, currencySymbol, onEdit, onDelete, onClose }) {
    const dialogRef = useRef(null);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (typeof dialog.showModal !== 'function') {
            dialog.setAttribute('open', '');
            return;
        }
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return createPortal(
        <dialog
            ref={dialogRef}
            className="modal-card accounting-description-dialog"
            aria-labelledby="income-details-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <header className="modal-header">
                <h2 id="income-details-title" className="modal-title">Income Details</h2>
                <button type="button" className="modal-close-btn" aria-label="Close income details" onClick={onClose}>
                    <X size={16} />
                </button>
            </header>
            <div className="accounting-description-body income-details-body">
                <dl className="income-details-list">
                    <div className="income-details-field">
                        <dt className="income-details-label">Name</dt>
                        <dd className="income-details-value income-details-name">{record?.name || '—'}</dd>
                    </div>
                    <div className="income-details-field">
                        <dt className="income-details-label">Description</dt>
                        <dd className="income-details-value income-details-description">{record?.description || '—'}</dd>
                    </div>
                    <div className="income-details-grid">
                        <div className="income-details-field">
                            <dt className="income-details-label">Date</dt>
                            <dd className="income-details-value">{dateLabel || '—'}</dd>
                        </div>
                        <div className="income-details-field">
                            <dt className="income-details-label">Time</dt>
                            <dd className="income-details-value">{timeLabel || '—'}</dd>
                        </div>
                    </div>
                    <div className="income-details-field">
                        <dt className="income-details-label">Amount</dt>
                        <dd className="income-details-value income-details-amount">{amountLabel || formatFinancialCurrency(0, currencySymbol)}</dd>
                    </div>
                </dl>
                <div className="income-details-actions">
                    <button
                        type="button"
                        className="income-details-action-btn income-details-edit-btn"
                        onClick={() => {
                            onClose();
                            onEdit?.(record);
                        }}
                    >
                        <Pencil size={14} /> Edit
                    </button>
                    <button
                        type="button"
                        className="income-details-action-btn income-details-delete-btn"
                        onClick={() => {
                            onClose();
                            onDelete?.(record.id);
                        }}
                    >
                        <Trash2 size={14} /> Delete
                    </button>
                </div>
            </div>
        </dialog>,
        document.body
    );
}
