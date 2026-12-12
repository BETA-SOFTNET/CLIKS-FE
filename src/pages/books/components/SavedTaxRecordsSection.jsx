import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Pencil, Trash2, AlertTriangle, RefreshCw, X } from 'lucide-react';
import SavedTaxRecordDetailsModal from './SavedTaxRecordDetailsModal';
import { formatInr, formatTaxDate } from './taxSavedRecordsUtils';

const SavedTaxRecordsSection = ({
  currencySymbol,
  activeTab,
  onTabChange,
  annualRecords = [],
  itr1Records = [],
  isLoading = false,
  error = null,
  onRetry,
  onEditAnnual,
  onEditItr1,
  onDeleteRecord,
  isDeleting = false,
  statusMessage = null,
  onDismissStatus,
}) => {
  const [viewingRecord, setViewingRecord] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const activeRows = activeTab === 'compliance' ? itr1Records : annualRecords;

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    const ok = await onDeleteRecord?.(deleteTarget);
    if (ok) {
      if (viewingRecord && viewingRecord.id === deleteTarget.id && viewingRecord.kind === deleteTarget.kind) {
        setViewingRecord(null);
      }
      setDeleteTarget(null);
    }
  };

  return (
    <div style={{ marginTop: '2rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-start',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        {/* Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Saved Tax Records Tabs"
          style={{
            display: 'inline-flex',
            background: 'var(--bg-color, #F1F5F9)',
            padding: '4px',
            borderRadius: '12px',
            border: '1px solid var(--border-color, #E2E8F0)',
            gap: '4px',
          }}
        >
          {[
            { id: 'annual', label: 'Annual Tax Breakdown', count: annualRecords.length },
            { id: 'compliance', label: 'Tax Compliance', count: itr1Records.length },
          ].map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onTabChange(tab.id)}
                style={{
                  padding: '0.5rem 0.95rem',
                  borderRadius: '9px',
                  border: 'none',
                  background: selected ? '#1B6B3A' : '#FFFFFF',
                  color: selected ? '#FFFFFF' : '#334155',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{tab.label}</span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    background: selected ? 'rgba(255,255,255,0.2)' : '#E2E8F0',
                    color: selected ? '#FFFFFF' : '#475569',
                    fontWeight: 800,
                  }}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.7rem 1rem',
            marginBottom: '0.9rem',
            borderRadius: '12px',
            background: statusMessage.type === 'error' ? '#FEF2F2' : '#ECFDF5',
            border: `1px solid ${statusMessage.type === 'error' ? '#FECACA' : '#A7F3D0'}`,
            color: statusMessage.type === 'error' ? '#DC2626' : '#065F46',
            fontSize: '0.82rem',
            fontWeight: 700,
          }}
        >
          <span>{statusMessage.text}</span>
          {onDismissStatus && (
            <button
              type="button"
              onClick={onDismissStatus}
              aria-label="Dismiss message"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                display: 'flex',
                padding: '2px',
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}

      <div
        style={{
          background: 'var(--card-bg, #FFFFFF)',
          borderRadius: '16px',
          border: '1px solid var(--border-color, #E2E8F0)',
          overflow: 'hidden',
        }}
      >
        {isLoading ? (
          <div style={{ padding: '2.25rem', textAlign: 'center', color: 'var(--text-muted, #64748B)', fontSize: '0.86rem', fontWeight: 600 }}>
            Loading saved tax records...
          </div>
        ) : error ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#DC2626', fontSize: '0.86rem', fontWeight: 600 }}>
            <p style={{ margin: '0 0 0.75rem' }}>Unable to load saved tax records.</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 0.9rem',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  fontWeight: 750,
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={14} /> Retry
              </button>
            )}
          </div>
        ) : activeRows.length === 0 ? (
          <div style={{ padding: '2.25rem', textAlign: 'center', color: 'var(--text-muted, #64748B)', fontSize: '0.86rem', fontWeight: 600 }}>
            {activeTab === 'compliance'
              ? 'No saved ITR-1 Tax Compliance calculations yet. Open the ITR-1 calculator and click Save Calculation.'
              : 'No saved Annual Tax Breakdown records yet. Enter your tax details above and click Update Tax Records.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', minWidth: '760px' }}>
              <thead>
                <tr style={{ background: 'var(--bg-color, #F8FAFC)', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                  {(activeTab === 'compliance'
                    ? [
                        'Financial Year',
                        'Tax Regime',
                        'Gross Annual Income',
                        'Taxable Income',
                        'Estimated Tax',
                        'Total Paid',
                        'Due Amount',
                        'Potential Refund',
                        'Saved Date',
                        'Actions',
                      ]
                    : [
                        'Financial Year',
                        'Gross Annual Income',
                        'Estimated Tax',
                        'Total Paid',
                        'Due Amount',
                        'Potential Refund',
                        'Last Updated',
                        'Actions',
                      ]
                  ).map((col) => (
                    <th
                      key={col}
                      style={{
                        textAlign: col === 'Actions' ? 'right' : 'left',
                        padding: '0.75rem 0.9rem',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        color: 'var(--text-muted, #64748B)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeRows.map((rec, idx) => (
                  <tr
                    key={`${rec.kind}-${rec.id ?? rec.taxYear}-${idx}`}
                    onClick={() => setViewingRecord(rec)}
                    style={{
                      borderBottom:
                        idx === activeRows.length - 1 ? 'none' : '1px solid var(--border-color, #F1F5F9)',
                      cursor: 'pointer',
                      transition: 'background 0.12s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--bg-color, #F8FAFC)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <td style={{ padding: '0.8rem 0.9rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                      FY {rec.taxYear || '—'}
                    </td>

                    {activeTab === 'compliance' && (
                      <td style={{ padding: '0.8rem 0.9rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {rec.regimeLabel}
                      </td>
                    )}

                    <td style={{ padding: '0.8rem 0.9rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatInr(rec.grossIncome, currencySymbol)}
                    </td>

                    {activeTab === 'compliance' && (
                      <td style={{ padding: '0.8rem 0.9rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatInr(rec.taxableIncome, currencySymbol)}
                      </td>
                    )}

                    <td style={{ padding: '0.8rem 0.9rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                      {formatInr(rec.estimatedTax, currencySymbol)}
                    </td>
                    <td style={{ padding: '0.8rem 0.9rem', fontWeight: 800, color: '#059669', whiteSpace: 'nowrap' }}>
                      {formatInr(rec.totalPaid, currencySymbol)}
                    </td>
                    <td style={{ padding: '0.8rem 0.9rem', fontWeight: 800, color: '#EF4444', whiteSpace: 'nowrap' }}>
                      {formatInr(rec.dueAmount, currencySymbol)}
                    </td>
                    <td style={{ padding: '0.8rem 0.9rem', fontWeight: 800, color: '#2563EB', whiteSpace: 'nowrap' }}>
                      {formatInr(rec.potentialRefund, currencySymbol)}
                    </td>
                    <td style={{ padding: '0.8rem 0.9rem', color: 'var(--text-muted, #64748B)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {formatTaxDate(activeTab === 'compliance' ? (rec.createdAt || rec.updatedAt) : rec.updatedAt)}
                    </td>
                    <td
                      style={{ padding: '0.8rem 0.9rem', textAlign: 'right', whiteSpace: 'nowrap' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          aria-label={`View FY ${rec.taxYear} record`}
                          title="View Details"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewingRecord(rec);
                          }}
                          style={{
                            border: '1px solid #E2E8F0',
                            background: '#FFFFFF',
                            color: '#334155',
                            borderRadius: '8px',
                            padding: '0.35rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                          }}
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit FY ${rec.taxYear} record`}
                          title="Edit Record"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (rec.kind === 'itr1') {
                              onEditItr1?.(rec);
                            } else {
                              onEditAnnual?.(rec);
                            }
                          }}
                          style={{
                            border: '1px solid #E2E8F0',
                            background: '#FFFFFF',
                            color: '#1B6B3A',
                            borderRadius: '8px',
                            padding: '0.35rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                          }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete FY ${rec.taxYear} record`}
                          title="Delete Record"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(rec);
                          }}
                          style={{
                            border: '1px solid #FECACA',
                            background: '#FEF2F2',
                            color: '#DC2626',
                            borderRadius: '8px',
                            padding: '0.35rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Details Modal */}
      <SavedTaxRecordDetailsModal
        currencySymbol={currencySymbol}
        record={viewingRecord}
        onClose={() => setViewingRecord(null)}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        createPortal(
          <div
            role="presentation"
            onClick={() => !isDeleting && setDeleteTarget(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem',
              zIndex: 10001,
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm Delete Tax Record"
              onClick={(e) => e.stopPropagation()}
              style={{
                background: 'var(--card-bg, #FFFFFF)',
                color: 'var(--text-main, #0F172A)',
                borderRadius: '18px',
                border: '1px solid var(--border-color, #E2E8F0)',
                padding: '1.4rem',
                maxWidth: '420px',
                width: '100%',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '0.75rem' }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '10px',
                    background: '#FEF2F2',
                    color: '#DC2626',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <AlertTriangle size={20} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 850 }}>Delete Saved Tax Record?</h3>
              </div>
              <p style={{ margin: '0 0 1.25rem', fontSize: '0.84rem', color: 'var(--text-muted, #475569)', lineHeight: 1.5 }}>
                Are you sure you want to delete the{' '}
                <strong>{deleteTarget.kind === 'itr1' ? 'ITR-1 Tax Compliance' : 'Annual Tax Breakdown'}</strong>{' '}
                record for <strong>FY {deleteTarget.taxYear}</strong>? This action cannot be undone.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    background: '#FFFFFF',
                    color: '#334155',
                    fontWeight: 750,
                    fontSize: '0.8rem',
                    cursor: isDeleting ? 'not-allowed' : 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  style={{
                    padding: '0.55rem 1.05rem',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#DC2626',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: isDeleting ? 'wait' : 'pointer',
                    opacity: isDeleting ? 0.7 : 1,
                  }}
                >
                  {isDeleting ? 'Deleting...' : 'Delete Record'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default SavedTaxRecordsSection;
