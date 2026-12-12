import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Printer, FileSpreadsheet, ShieldCheck, Calculator } from 'lucide-react';
import DownloadDocumentModal from '../../../components/common/DownloadDocumentModal';
import { useProtectedPdfDownload } from '../../../hooks/useProtectedPdfDownload';
import { generateTaxSummaryPdfBytes, generateItr1PdfBytes } from '../../../lib/pdfGenerator';
import {
  getRecordDetailGroups,
  exportSavedRecordToCsv,
  printSavedRecord,
} from './taxSavedRecordsUtils';

const SavedTaxRecordDetailsModal = ({ record, onClose, currencySymbol }) => {
  const { requestPdfDownload, downloadModalProps } = useProtectedPdfDownload();

  useEffect(() => {
    if (!record) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [record, onClose]);

  if (!record) return null;

  const groups = getRecordDetailGroups(record, currencySymbol);
  const isItr1 = record.kind === 'itr1';

  const handleDownloadPdf = () => {
    if (isItr1) {
      requestPdfDownload({
        filename: `ITR1_Saved_Calculation_FY_${record.taxYear || 'Record'}.pdf`,
        source: () =>
          generateItr1PdfBytes({
            currentYear: record.taxYear,
            regime: record.regime,
            salary: record.salary,
            calculations: {
              salaryStdDeduction: record.salaryStdDeduction,
              netSalary: record.netSalary,
              houseStdDeduction: record.houseStdDeduction,
              allowedInterest: record.allowedInterest,
              netHouseProperty: record.netHouseProperty,
              netOtherSources: record.netOtherSources,
              grossTotalIncome: record.grossTotalIncome,
              totalDeductions: record.totalDeductions,
              taxableIncome: record.taxableIncome,
              baseTax: record.baseTax,
              rebate: record.rebate,
              cess: record.cess,
              totalTax: record.estimatedTax,
              totalPaid: record.totalPaid,
              remainingPayable: record.dueAmount,
              refund: record.potentialRefund,
            },
          }),
      });
      return;
    }

    requestPdfDownload({
      filename: `Annual_Tax_Breakdown_FY_${record.taxYear || 'Record'}.pdf`,
      source: () =>
        generateTaxSummaryPdfBytes({
          taxYear: record.taxYear,
          taxData: record.formState,
          totalTaxPaid: record.totalPaid,
          remainingTax: record.dueAmount,
          refund: record.potentialRefund,
          calculation: record.calculation,
        }),
    });
  };

  return createPortal(
    <>
      <div
        role="presentation"
        onClick={onClose}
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
          aria-label={isItr1 ? 'Tax Compliance Record Details' : 'Annual Tax Breakdown Record Details'}
          onClick={(e) => e.stopPropagation()}
          style={{
            background: 'var(--card-bg, #FFFFFF)',
            color: 'var(--text-main, #0F172A)',
            borderRadius: '20px',
            border: '1px solid var(--border-color, #E2E8F0)',
            width: '100%',
            maxWidth: '720px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          }}
        >
          {/* Fixed Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '1.15rem 1.5rem',
              borderBottom: '1px solid var(--border-color, #E2E8F0)',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '10px',
                  background: '#ECFDF5',
                  color: '#1B6B3A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {isItr1 ? <Calculator size={20} /> : <ShieldCheck size={20} />}
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 850 }}>
                  {isItr1 ? 'ITR-1 Sahaj Saved Calculation' : 'Annual Tax Breakdown Details'}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                  FY {record.taxYear || '—'} ({record.assessmentYear}) • {record.regimeLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close details modal"
              onClick={onClose}
              style={{
                background: 'var(--bg-color, #F1F5F9)',
                border: 'none',
                borderRadius: '10px',
                padding: '0.45rem',
                cursor: 'pointer',
                color: 'var(--text-muted, #64748B)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Scrollable Body */}
          <div
            style={{
              padding: '1.25rem 1.5rem',
              overflowY: 'auto',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
            }}
          >
            {groups.map((group) => (
              <section
                key={group.title}
                style={{
                  border: '1px solid var(--border-color, #E2E8F0)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    background: 'var(--bg-color, #F8FAFC)',
                    padding: '0.6rem 1rem',
                    borderBottom: '1px solid var(--border-color, #E2E8F0)',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    color: '#1B6B3A',
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                  }}
                >
                  {group.title}
                </div>
                <div style={{ padding: '0.35rem 1rem' }}>
                  {group.rows.map(([label, value], idx) => (
                    <div
                      key={label}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1rem',
                        padding: '0.55rem 0',
                        borderBottom:
                          idx === group.rows.length - 1
                            ? 'none'
                            : '1px solid var(--border-color, #F1F5F9)',
                        fontSize: '0.84rem',
                      }}
                    >
                      <span style={{ color: 'var(--text-muted, #475569)', fontWeight: 600 }}>
                        {label}
                      </span>
                      <span style={{ fontWeight: 800, textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Fixed Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.6rem',
              padding: '0.95rem 1.5rem',
              borderTop: '1px solid var(--border-color, #E2E8F0)',
              background: 'var(--bg-color, #F8FAFC)',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
              <button
                type="button"
                onClick={() => exportSavedRecordToCsv(record)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.55rem 0.9rem',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#334155',
                  fontWeight: 750,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                }}
              >
                <FileSpreadsheet size={15} /> Export CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.55rem 0.9rem',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#1B6B3A',
                  color: '#FFFFFF',
                  fontWeight: 750,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                }}
              >
                <Download size={15} /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => printSavedRecord(record)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.55rem 0.9rem',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#334155',
                  fontWeight: 750,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                }}
              >
                <Printer size={15} /> Print
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0.55rem 1.05rem',
                borderRadius: '10px',
                border: '1px solid #CBD5E1',
                background: '#FFFFFF',
                color: '#0F172A',
                fontWeight: 800,
                fontSize: '0.78rem',
                cursor: 'pointer',
              }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
      <DownloadDocumentModal {...downloadModalProps} />
    </>,
    document.body
  );
};

export default SavedTaxRecordDetailsModal;
