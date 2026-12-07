import { useRef, useState } from 'react';
import { CreditCard, Edit2, FileText, Trash2 } from 'lucide-react';
import { formatBookEntryAmount, formatEntryDisplayDate, openBookEntry } from '../lib/bookEntry';
import BookEntryDialog from './BookEntryDialog';

const MISSING = '\u2014';

export default function BookEntriesTable({ type, entries, onDelete, isDeleting, isError = false }) {
    const [viewing, setViewing] = useState(null);
    const pendingEdit = useRef(null);
    const isIncome = type === 'income';
    const recordType = isIncome ? 'Income' : 'Expense';

    return (
        <>
            <div className={`book-entries-list ${isIncome ? 'income-list-container' : 'expense-list-container'}`}>
                <table className={`book-entries-table ${isIncome ? 'income-table' : 'expense-table'}`}>
                    <thead>
                        <tr>
                            <th scope="col">Source Name</th>
                            <th scope="col">Category</th>
                            <th scope="col">Date</th>
                            {!isIncome && <th scope="col">Method</th>}
                            <th scope="col">Amount</th>
                            <th scope="col">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {entries.length === 0 ? (
                            <tr className="entry-empty-row">
                                <td colSpan={isIncome ? 5 : 6}>
                                    {isError ? `Unable to load ${type} records.` : `No ${type} records found.`}
                                </td>
                            </tr>
                        ) : entries.map((entry, index) => (
                            <tr key={entry.id ?? index} className="entry-book-row" onClick={() => setViewing(entry)}>
                                <td className="entry-cell-main">
                                    <button
                                        type="button"
                                        className="entry-title"
                                        aria-label={`View ${type} details${entry.title ? ` for ${entry.title}` : ''}`}
                                        title={entry.title || undefined}
                                    >
                                        {entry.title || MISSING}
                                    </button>
                                    {isIncome && entry.recurring && <span className="entry-recurring">Recurring</span>}
                                </td>
                                <td className="entry-cell-category">
                                    <span className="entry-category" title={entry.category || undefined}>{entry.category || MISSING}</span>
                                </td>
                                <td className="entry-cell-date">{formatEntryDisplayDate(entry.date)}</td>
                                {!isIncome && (
                                    <td className="entry-cell-method">
                                        <div className="entry-method-inner">
                                            {entry.paymentMethod && <CreditCard size={14} aria-hidden="true" />}
                                            <span className="entry-method-label" title={entry.paymentMethod || undefined}>{entry.paymentMethod || MISSING}</span>
                                        </div>
                                    </td>
                                )}
                                <td className="entry-cell-amount">
                                    {entry.amount == null
                                        ? MISSING
                                        : `${isIncome && entry.amount > 0 ? '+' : ''}${formatBookEntryAmount(isIncome ? entry.amount : -Math.abs(entry.amount))}`}
                                </td>
                                <td className="entry-cell-actions" onClick={event => event.stopPropagation()}>
                                    <div className="entry-actions-inner">
                                        <button type="button" className="action-btn hover-blue" title="Edit" disabled={entry.id == null}
                                            onClick={() => openBookEntry(type, entry)}>
                                            <Edit2 size={16} />
                                        </button>
                                        <button type="button" className="action-btn hover-red" title="Delete" disabled={isDeleting || entry.id == null}
                                            onClick={() => onDelete(entry)}>
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <BookEntryDialog
                open={Boolean(viewing)}
                titleId={`book-${type}-details-title`}
                title={`View ${recordType} Details`}
                icon={FileText}
                tone={type}
                closeLabel="Close details"
                className="book-entry-details"
                onClose={() => setViewing(null)}
                onExitComplete={() => {
                    if (!pendingEdit.current) return;
                    openBookEntry(type, pendingEdit.current);
                    pendingEdit.current = null;
                }}
            >
                {viewing && (
                    <>
                        <dl className="book-entry-fields book-entry-details-fields">
                            <div>
                                <dt className="book-entry-label">Source Name</dt>
                                <dd>{viewing.title || MISSING}</dd>
                            </div>
                            <div className="book-entry-grid">
                                <div>
                                    <dt className="book-entry-label">Amount</dt>
                                    <dd>{formatBookEntryAmount(viewing.amount)}</dd>
                                </div>
                                <div>
                                    <dt className="book-entry-label">Date</dt>
                                    <dd>{formatEntryDisplayDate(viewing.date)}</dd>
                                </div>
                            </div>
                            <div className="book-entry-grid">
                                <div>
                                    <dt className="book-entry-label">Category</dt>
                                    <dd>{viewing.category || MISSING}</dd>
                                </div>
                                <div>
                                    <dt className="book-entry-label">Payment mode</dt>
                                    <dd>{viewing.paymentMethod || MISSING}</dd>
                                </div>
                            </div>
                            {isIncome && viewing.recurring && (
                                <div><dt className="book-entry-label">Recurring</dt><dd>Yes</dd></div>
                            )}
                            <div>
                                <dt className="book-entry-label">Notes / Reference</dt>
                                <dd>{viewing.notes || viewing.reference || MISSING}</dd>
                            </div>
                            {viewing.notes && viewing.reference && viewing.notes !== viewing.reference && (
                                <div><dt className="book-entry-label">Reference</dt><dd>{viewing.reference}</dd></div>
                            )}
                        </dl>
                        <div className="book-entry-actions">
                            <button type="button" className="book-entry-cancel" onClick={() => setViewing(null)}>Close</button>
                            <button type="button" className="book-entry-submit" disabled={viewing.id == null} onClick={() => {
                                pendingEdit.current = viewing;
                                setViewing(null);
                            }}>Edit</button>
                        </div>
                    </>
                )}
            </BookEntryDialog>
        </>
    );
}
