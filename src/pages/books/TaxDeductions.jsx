import { useCurrency } from '../../context';
import { formatFinancialCurrency } from '../../lib/formatCurrency';
import React, { useState, useMemo, useRef } from 'react';
import { ShieldCheck, PieChart, Download, X } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { financePlusService } from '../../services';
import Itr1Modal from './components/Itr1Modal';
import SavedTaxRecordsSection from './components/SavedTaxRecordsSection';
import {
  isItr1TaxRecord,
  selectAnnualTaxRecord,
  taxRecordsQuery,
  normalizeAnnualTaxRecord,
  normalizeItr1TaxRecord,
} from './components/taxSavedRecordsUtils';
import DownloadDocumentModal from '../../components/common/DownloadDocumentModal';
import { useProtectedPdfDownload } from '../../hooks/useProtectedPdfDownload';
import { generateTaxSummaryPdfBytes } from '../../lib/pdfGenerator';
import {
  SUPPORTED_TAX_YEARS,
  getCurrentIndianFinancialYear,
  getAssessmentYearLabel,
  getTaxSummaryFromRecord,
  parseTaxRecordToFormState,
  calculateTaxFromState,
  serializeTaxRecordPayload,
} from '../../lib/indianTaxCalculator';

const TaxDeductions = () => {
  const { currency } = useCurrency();
  const queryClient = useQueryClient();
  const { requestPdfDownload, downloadModalProps } = useProtectedPdfDownload();
  const [taxYear, setTaxYear] = useState(() => getCurrentIndianFinancialYear());
  const [isItrModalOpen, setIsItrModalOpen] = useState(false);
  const [isProjectionOpen, setIsProjectionOpen] = useState(false);
  const [taxDraft, setTaxDraft] = useState(null);
  const [savedRecordsTab, setSavedRecordsTab] = useState('annual');
  const [editingAnnualRecord, setEditingAnnualRecord] = useState(null);
  const [editingItr1Record, setEditingItr1Record] = useState(null);
  const [recordsStatus, setRecordsStatus] = useState(null);
  const topFormRef = useRef(null);

  const {
    data: rawRecords,
    isLoading: recordsLoading,
    error: recordsError,
    refetch: refetchRecords,
  } = useQuery(taxRecordsQuery);

  const records = useMemo(() => (Array.isArray(rawRecords) ? rawRecords : []), [rawRecords]);

  const annualRecords = useMemo(
    () => records.filter(r => !isItr1TaxRecord(r)).map(normalizeAnnualTaxRecord).filter(Boolean),
    [records]
  );

  const itr1Records = useMemo(
    () => records.filter(r => isItr1TaxRecord(r)).map(normalizeItr1TaxRecord).filter(Boolean),
    [records]
  );

  const savedAnnualRecord = selectAnnualTaxRecord(records, taxYear);
  const taxData = useMemo(
    () => taxDraft ?? parseTaxRecordToFormState(savedAnnualRecord),
    [taxDraft, savedAnnualRecord],
  );
  const hasTaxInput = Object.entries(taxData).some(([key, value]) => (
    key !== 'regime' && (typeof value === 'string' || typeof value === 'number')
      && String(value).trim() !== '' && Number.isFinite(Number(value))
      && (Number(value) !== 0 || typeof value === 'string')
  ));
  const canExport = hasTaxInput || (taxDraft === null && Boolean(savedAnnualRecord));
  const savedSummary = taxDraft === null ? getTaxSummaryFromRecord(savedAnnualRecord, taxYear) : null;
  const selectYear = (year) => {
    setTaxYear(year);
    setTaxDraft(null);
    setEditingAnnualRecord(null);
  };

  const refreshTaxViews = () => Promise.all(
    [taxRecordsQuery.queryKey, ['finance-dashboard-enhanced'], ['books-dashboard-data']]
      .map(queryKey => queryClient.invalidateQueries({ queryKey }))
  );

  const taxMutation = useMutation({
    mutationFn: ({ editingId, payload }) => {
      if (editingId != null && typeof financePlusService.updateTaxRecord === 'function') {
        return financePlusService.updateTaxRecord(editingId, payload);
      }
      return financePlusService.saveTaxRecord(payload);
    },
    onSuccess: async (_data, variables) => {
      await refreshTaxViews();
      if (!isItr1TaxRecord(variables.payload)) {
        setTaxDraft(null);
      }
      setEditingAnnualRecord(null);
      setEditingItr1Record(null);
      setRecordsStatus({
        type: 'success',
        text: variables?.editingId != null
          ? 'Saved tax record updated successfully.'
          : 'Tax record saved successfully.',
      });
    },
    onError: (err) => {
      setRecordsStatus({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to save tax record. Please try again.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (record) => {
      if (record?.id == null || typeof financePlusService.deleteTaxRecord !== 'function') {
        throw new Error('Deleting individual tax records is not supported by the current backend API.');
      }
      return financePlusService.deleteTaxRecord(record.id);
    },
    onSuccess: async (_data, deletedRecord) => {
      await refreshTaxViews();
      if (editingAnnualRecord?.id === deletedRecord?.id) {
        setEditingAnnualRecord(null);
        setTaxDraft(null);
      }
      if (editingItr1Record?.id === deletedRecord?.id) {
        setEditingItr1Record(null);
      }
      setRecordsStatus({
        type: 'success',
        text: `Deleted ${deletedRecord?.kind === 'itr1' ? 'ITR-1 calculation' : 'Annual Tax Breakdown'} record for FY ${deletedRecord?.taxYear}.`,
      });
    },
    onError: (err) => {
      setRecordsStatus({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to delete tax record.',
      });
    },
  });

  const calculation = useMemo(
    () => calculateTaxFromState({ taxYear, state: taxData }),
    [taxYear, taxData]
  );

  const estimatedTax = calculation.totalTaxLiability;
  const totalTaxPaid = calculation.paymentBreakdown.totalTaxPaid;
  const remainingTax = calculation.remainingTaxPayable;
  const refund = calculation.potentialRefund;
  const taxableIncome = calculation.totalTaxableIncome;
  const assessmentYear = getAssessmentYearLabel(taxYear);

  const handleNumericChange = (field, rawValue) => {
    const parsed = Number(rawValue);
    setTaxDraft({
      ...taxData,
      [field]: Number.isFinite(parsed) && parsed >= 0 ? rawValue : 0,
    });
  };

  const handleSave = () => {
    if (taxMutation.isPending) return;
    taxMutation.mutate({
      editingId: editingAnnualRecord?.id ?? null,
      payload: serializeTaxRecordPayload({
        taxYear,
        state: taxData,
        calculation,
        createdAt: editingAnnualRecord?.createdAt ?? null,
      }),
    });
  };

  const handleEditAnnual = (rec) => {
    setEditingAnnualRecord(rec);
    if (rec.taxYear) {
      setTaxYear(rec.taxYear);
    }
    setTaxDraft(parseTaxRecordToFormState(rec.raw));
    topFormRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const handleEditItr1 = (rec) => {
    setEditingItr1Record(rec);
    setIsItrModalOpen(true);
  };

  const handleDeleteRecord = async (rec) => {
    try {
      await deleteMutation.mutateAsync(rec);
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div style={{ padding: '1.812rem', maxWidth: '1000px', margin: '0 auto', fontFamily: "'Inter', sans-serif" }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.812rem', flexWrap: 'wrap', gap: '0.906rem' }}>
        <div>
          <div data-tour="tax-deductions-heading" style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', marginBottom: '0.453rem', width: 'fit-content' }}>
            <div style={{ width: 42, height: 42, borderRadius: '12px', background: '#FEE2E2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ShieldCheck size={24} /></div>
            <h1 style={{ fontSize: '1.586rem', fontWeight: 900, color: '#0F172A', margin: 0 }}>Tax & Deductions</h1>
          </div>
          <p style={{ color: '#64748B', fontSize: '0.861rem', margin: 0 }}>Calculate and manage your annual tax liability</p>
        </div>
        <div style={{ display: 'flex', gap: '0.906rem', flexWrap: 'wrap' }}>
            <select
              aria-label="Financial Year"
              value={taxYear}
              onChange={e => selectYear(e.target.value)}
              style={{ padding: '0.544rem 0.906rem', borderRadius: '10px', border: '1px solid #E2E8F0', fontWeight: 700, outline: 'none' }}
            >
              {SUPPORTED_TAX_YEARS.map(y => (
                <option key={y.value} value={y.value}>FY {y.value}</option>
              ))}
            </select>
            <select
              aria-label="Tax Regime"
              value={taxData.regime}
              onChange={e => setTaxDraft({ ...taxData, regime: e.target.value })}
              style={{ padding: '0.544rem 0.906rem', borderRadius: '10px', border: '1px solid #E2E8F0', fontWeight: 700, outline: 'none' }}
            >
              <option value="new">New Regime</option>
              <option value="old">Old Regime</option>
            </select>
            <button
              disabled={!canExport}
              onClick={() => requestPdfDownload({
                filename: `Tax_Summary_FY_${taxYear}.pdf`,
                source: () => generateTaxSummaryPdfBytes({
                  taxYear,
                  calculation,
                }),
              })}
              style={{ display: 'flex', alignItems: 'center', gap: '0.453rem', padding: '0.544rem 1.359rem', background: '#1B6B3A', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
            >
                <Download size={18} /> Export Summary
            </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.133rem', marginBottom: '1.812rem' }}>
        {[
          { label: 'Estimated Tax', val: savedSummary?.estimated ?? (taxDraft ? estimatedTax : null), color: '#1E293B' },
          { label: 'Total Paid', val: savedSummary?.paid ?? (taxDraft ? totalTaxPaid : null), color: '#059669' },
          { label: 'Due Amount', val: savedSummary?.remaining ?? (taxDraft ? remainingTax : null), color: '#EF4444' },
          { label: 'Potential Refund', val: savedSummary?.refund ?? (taxDraft ? refund : null), color: '#2563EB' },
        ].map(card => (
          <div key={card.label} style={{ background: 'white', padding: '1.133rem', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
            <span style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>{card.label}</span>
            <div style={{ fontSize: '1.133rem', fontWeight: 900, color: card.color, marginTop: '4px' }}>{formatFinancialCurrency(card.val, currency.symbol, { maximumFractionDigits: 2 })}</div>
          </div>
        ))}
      </div>

      <div ref={topFormRef} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1.812rem' }}>
        <div style={{ background: 'white', borderRadius: '16px', padding: '1.812rem', border: '1px solid #E2E8F0' }}>
          <h3 style={{ fontSize: '0.997rem', fontWeight: 800, color: '#1E293B', marginBottom: '1.359rem' }}>Annual Tax Breakdown</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.133rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.359rem' }}>
              <div>
                <label htmlFor="tax-gross-income" style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>GROSS ANNUAL INCOME</label>
                <input id="tax-gross-income" type="number" min="0" value={taxData.gross_income === 0 && !savedAnnualRecord ? '' : taxData.gross_income} onChange={e => handleNumericChange('gross_income', e.target.value)} style={{ width: '100%', padding: '0.68rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
              </div>
              <div>
                <label htmlFor="tax-tds-paid" style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>TDS ALREADY PAID</label>
                <input id="tax-tds-paid" type="number" min="0" value={taxData.tds_paid === 0 && !savedAnnualRecord ? '' : taxData.tds_paid} onChange={e => handleNumericChange('tds_paid', e.target.value)} style={{ width: '100%', padding: '0.68rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.359rem' }}>
              <div>
                <label htmlFor="tax-advance-tax" style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>ADVANCE TAX</label>
                <input id="tax-advance-tax" type="number" min="0" value={taxData.advance_tax === 0 && !savedAnnualRecord ? '' : taxData.advance_tax} onChange={e => handleNumericChange('advance_tax', e.target.value)} style={{ width: '100%', padding: '0.68rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
              </div>
              <div>
                <label htmlFor="tax-self-assessment" style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>SELF-ASSESSMENT TAX</label>
                <input id="tax-self-assessment" type="number" min="0" value={taxData.self_assessment_tax === 0 && !savedAnnualRecord ? '' : taxData.self_assessment_tax} onChange={e => handleNumericChange('self_assessment_tax', e.target.value)} style={{ width: '100%', padding: '0.68rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
              </div>
            </div>

            <div style={{ height: '1px', background: '#F1F5F9' }} />

            <h4 style={{ fontSize: '0.77rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Standard Deductions</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.906rem' }}>
              <div>
                <label htmlFor="tax-epf" style={{ fontSize: '0.634rem', fontWeight: 700, color: '#94A3B8', display: 'block', marginBottom: '0.363rem' }}>EPF</label>
                <input id="tax-epf" type="number" min="0" value={taxData.epf === 0 && !savedAnnualRecord ? '' : taxData.epf} onChange={e => handleNumericChange('epf', e.target.value)} style={{ width: '100%', padding: '0.544rem', borderRadius: '8px', border: '1px solid #E2E8F0' }} />
              </div>
              <div>
                <label htmlFor="tax-esi" style={{ fontSize: '0.634rem', fontWeight: 700, color: '#94A3B8', display: 'block', marginBottom: '0.363rem' }}>ESI</label>
                <input id="tax-esi" type="number" min="0" value={taxData.esi === 0 && !savedAnnualRecord ? '' : taxData.esi} onChange={e => handleNumericChange('esi', e.target.value)} style={{ width: '100%', padding: '0.544rem', borderRadius: '8px', border: '1px solid #E2E8F0' }} />
              </div>
              <div>
                <label htmlFor="tax-prof-tax" style={{ fontSize: '0.634rem', fontWeight: 700, color: '#94A3B8', display: 'block', marginBottom: '0.363rem' }}>PROF TAX</label>
                <input id="tax-prof-tax" type="number" min="0" value={taxData.prof_tax === 0 && !savedAnnualRecord ? '' : taxData.prof_tax} onChange={e => handleNumericChange('prof_tax', e.target.value)} style={{ width: '100%', padding: '0.544rem', borderRadius: '8px', border: '1px solid #E2E8F0' }} />
              </div>
            </div>

            <div>
              <label htmlFor="tax-additional-savings" style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>ADDITIONAL TAX SAVINGS (80C, 80D, etc.)</label>
              <input id="tax-additional-savings" type="number" min="0" value={taxData.tax_savings === 0 && !savedAnnualRecord ? '' : taxData.tax_savings} onChange={e => handleNumericChange('tax_savings', e.target.value)} style={{ width: '100%', padding: '0.68rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
            </div>

            <button
              type="button"
              disabled={taxMutation.isPending}
              onClick={handleSave}
              style={{ width: '100%', padding: '0.906rem', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, cursor: taxMutation.isPending ? 'wait' : 'pointer', opacity: taxMutation.isPending ? 0.7 : 1, marginTop: '0.906rem' }}
            >
              {taxMutation.isPending ? 'Saving...' : 'Update Tax Records'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.812rem' }}>
          <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '1.359rem', border: '1px solid #E2E8F0' }}>
            <h3 style={{ fontSize: '0.906rem', fontWeight: 800, color: '#1E293B', marginBottom: '1.133rem' }}>Quick Calculator</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.906rem' }}>
                <div style={{ padding: '0.906rem', background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, marginBottom: '4px' }}>Taxable Base</div>
                    <div style={{ fontSize: '0.997rem', fontWeight: 900, color: '#0F172A' }}>{formatFinancialCurrency(taxableIncome, currency.symbol, { maximumFractionDigits: 2 })}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsProjectionOpen(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', color: '#059669', fontSize: '0.77rem', fontWeight: 700, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                >
                    <PieChart size={18} />
                    View Detailed Projection
                </button>
            </div>
          </div>

          <div style={{ background: '#1E293B', borderRadius: '16px', padding: '1.359rem', color: 'white' }}>
            <h3 style={{ fontSize: '0.906rem', fontWeight: 800, marginBottom: '0.906rem' }}>Tax Compliance</h3>
            <p style={{ fontSize: '0.77rem', opacity: 0.8, lineHeight: 1.5 }}>
              Ensure all your TDS certificates (Form 16/16A) are collected and verified against Form 26AS for smooth filing.
            </p>
            <div style={{ marginTop: '0.906rem', display: 'flex', gap: '8px' }}>
                <span 
                    onClick={() => {
                      setEditingItr1Record(null);
                      setIsItrModalOpen(true);
                    }}
                    style={{ 
                        fontSize: '0.589rem', 
                        fontWeight: 800, 
                        padding: '0.272rem 0.544rem', 
                        borderRadius: '6px', 
                        background: 'rgba(255,255,255,0.1)',
                        cursor: 'pointer',
                        transition: 'background 0.2s',
                    }}
                    onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
                    onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                    title="Click to calculate detailed ITR-1"
                >
                    ITR-1 ⚡ Click to Calculate
                </span>
                <span style={{ fontSize: '0.589rem', fontWeight: 800, padding: '0.272rem 0.544rem', borderRadius: '6px', background: 'rgba(255,255,255,0.1)' }}>{assessmentYear}</span>
            </div>
          </div>
        </div>
      </div>

      {recordsError && rawRecords === undefined && <p role="alert" style={{ color: 'var(--accent-error, #B91C1C)', fontSize: '0.75rem' }}>Tax record balances could not be confirmed.</p>}
      <SavedTaxRecordsSection
        activeTab={savedRecordsTab}
        onTabChange={setSavedRecordsTab}
        annualRecords={annualRecords}
        itr1Records={itr1Records}
        isLoading={recordsLoading}
        error={recordsError}
        currencySymbol={currency.symbol}
        onRetry={() => refetchRecords()}
        onEditAnnual={handleEditAnnual}
        onEditItr1={handleEditItr1}
        onDeleteRecord={handleDeleteRecord}
        isDeleting={deleteMutation.isPending}
        statusMessage={recordsStatus}
        onDismissStatus={() => setRecordsStatus(null)}
      />

      {isProjectionOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '1rem' }}>
          <div role="dialog" aria-modal="true" aria-label="Detailed Tax Projection" style={{ background: 'white', borderRadius: '16px', padding: '1.5rem', maxWidth: '520px', width: '100%', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0F172A' }}>
                Detailed Tax Projection — FY {taxYear} ({assessmentYear})
              </h3>
              <button type="button" onClick={() => setIsProjectionOpen(false)} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
              {[
                ['Tax Regime', calculation.regime === 'old' ? 'Old Regime' : 'New Regime'],
                ['Gross Annual Income', `₹${calculation.incomeBreakdown.totalGrossIncome.toLocaleString('en-IN')}`],
                ['Standard Deduction', `-₹${calculation.exemptionBreakdown.standardDeduction.toLocaleString('en-IN')}`],
                ['Eligible Chapter VI-A & Prof. Tax', `-₹${calculation.deductionBreakdown.totalDeductions.toLocaleString('en-IN')}`],
                ['Taxable Income', `₹${calculation.totalTaxableIncome.toLocaleString('en-IN')}`],
                ['Slab Tax (Before Rebate)', `₹${Math.round(calculation.taxBeforeRebate).toLocaleString('en-IN')}`],
                ['Section 87A Rebate', `-₹${Math.round(calculation.rebate).toLocaleString('en-IN')}`],
                ['Surcharge', `₹${Math.round(calculation.surcharge).toLocaleString('en-IN')}`],
                ['Health & Education Cess (4%)', `₹${Math.round(calculation.cess).toLocaleString('en-IN')}`],
                ['Estimated Tax Liability', `₹${estimatedTax.toLocaleString('en-IN')}`],
                ['Total Tax Paid', `₹${totalTaxPaid.toLocaleString('en-IN')}`],
                ['Due Amount', `₹${remainingTax.toLocaleString('en-IN')}`],
                ['Potential Refund', `₹${refund.toLocaleString('en-IN')}`],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#475569', fontWeight: 600 }}>{label}</span>
                  <span style={{ color: '#0F172A', fontWeight: 800 }}>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Itr1Modal
        isOpen={isItrModalOpen}
        onClose={() => {
          setIsItrModalOpen(false);
          setEditingItr1Record(null);
        }}
        currentYear={taxYear}
        initialNotes={taxData.notes}
        editingRecord={editingItr1Record}
        isSaving={taxMutation.isPending}
        onSaveCalculation={(calcData) => {
          const { editingId, ...payload } = calcData;
          setSavedRecordsTab('compliance');
          taxMutation.mutate({
            editingId: editingId ?? null,
            payload: { ...payload, tax_year: payload.tax_year || taxYear },
          });
        }}
      />
      <DownloadDocumentModal {...downloadModalProps} />
    </div>
  );
};

export default TaxDeductions;
