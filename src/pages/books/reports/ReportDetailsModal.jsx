import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Calendar, Download, Printer, FileSpreadsheet, FileText, AlertCircle } from 'lucide-react';
import { SUPPORTED_TAX_YEARS } from '../../../lib/indianTaxCalculator';
import { buildReportOutput } from './reportDataBuilder';
import { exportReportCsv, exportReportExcel, printReportTable, buildReportFilename } from './reportExportUtils';
import PersonalReportCharts from './PersonalReportCharts';

function getEmptyChartLabels(report, { fromDate, toDate, financialYear, extraValue }) {
    if (report.chartCategoryLabel === 'Month') {
        const year = (fromDate || toDate).slice(0, 4) || new Date().getFullYear();
        const start = new Date(`${fromDate.slice(0, 7) || year + '-01'}-01T00:00:00Z`);
        const end = new Date(`${toDate.slice(0, 7) || year + '-12'}-01T00:00:00Z`);
        const labels = [];
        for (const month = new Date(start); month <= end && labels.length < 12; month.setUTCMonth(month.getUTCMonth() + 1)) {
            labels.push(month.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }));
        }
        return labels;
    }
    if (report.hasFyFilter && financialYear !== 'all') return [`FY ${financialYear}`];
    if (report.extraFilter?.label === report.chartCategoryLabel && extraValue !== 'all') return [extraValue];
    return [];
}

const ReportDetailsModal = ({
    report,
    datasets,
    errorMessages = [],
    isLoading = false,
    currencySymbol = '₹',
    onClose,
    onExportPdf,
}) => {
    const [storedModalState, setStoredModalState] = useState(() => ({
        reportId: report?.id,
        fromDate: '',
        toDate: '',
        financialYear: 'all',
        extraValue: 'all',
        viewMode: 'both',
    }));
    const modalState = storedModalState.reportId === report?.id
        ? storedModalState
        : { reportId: report?.id, fromDate: '', toDate: '', financialYear: 'all', extraValue: 'all', viewMode: 'both' };
    const updateModalState = (key, value) => {
        setStoredModalState(current => {
            const base = current.reportId === report?.id
                ? current
                : { reportId: report?.id, fromDate: '', toDate: '', financialYear: 'all', extraValue: 'all', viewMode: 'both' };
            return { ...base, [key]: value };
        });
    };
    const fromDate = modalState.fromDate;
    const toDate = modalState.toDate;
    const financialYear = modalState.financialYear;
    const extraValue = modalState.extraValue;
    const viewMode = modalState.viewMode;
    const setFromDate = value => updateModalState('fromDate', value);
    const setToDate = value => updateModalState('toDate', value);
    const setFinancialYear = value => updateModalState('financialYear', value);
    const setExtraValue = value => updateModalState('extraValue', value);
    const setViewMode = value => updateModalState('viewMode', value);

    useEffect(() => {
        if (!report) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const handleKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKey);
        };
    }, [report, onClose]);

    const built = useMemo(() => {
        if (!report) return null;
        return buildReportOutput({
            reportId: report.id,
            datasets,
            filters: { fromDate, toDate, financialYear, extraValue },
            currencySymbol,
        });
    }, [report, datasets, fromDate, toDate, financialYear, extraValue, currencySymbol]);

    if (!report || !built) return null;

    const Icon = report.icon;
    const periodLabel = report.hasFyFilter
        ? (financialYear === 'all' ? 'All Financial Years' : `FY ${financialYear}`)
        : (fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Present'}` : 'All Dates');

    const dataState = errorMessages.length ? 'unavailable' : isLoading ? 'loading' : 'ready';
    const isReady = dataState === 'ready';
    const hasRows = isReady && built.rows.length > 0;
    const emptyChartLabels = getEmptyChartLabels(report, { fromDate, toDate, financialYear, extraValue });
    const emptyMessage = {
        unavailable: 'Report data is unavailable.',
        loading: 'Loading report data...',
        ready: 'No records found for the selected period.',
    }[dataState];
    const hasFilters = Boolean(fromDate || toDate || financialYear !== 'all' || extraValue !== 'all');

    const modalContent = (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={report.title}
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
            className="personal-report-modal-overlay"
        >
            <div className={`personal-report-modal${viewMode === 'both' ? ' personal-report-modal--split' : ''}`}>
                {/* Modal Header */}
                <div className="personal-report-modal-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                        <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: '#ECFDF5', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Icon size={20} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main, #0F172A)' }}>{report.title}</h2>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted, #64748B)' }}>{report.desc}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onClose}
                        style={{ border: '1px solid var(--border-color, #E2E8F0)', background: 'var(--bg-muted, #F8FAFC)', color: 'var(--text-main, #0F172A)', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="personal-report-modal-scroll">
                    {/* Filters & View Switcher */}
                    <div className="personal-report-filters">
                        <div className="personal-report-filter-row" hidden={!report.hasDateFilter && !report.hasFyFilter && !built.filterOptions.length}>
                            {report.hasDateFilter && (
                                <>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted, #475569)' }}>
                                        <Calendar size={14} color="#1B6B3A" /> Period:
                                    </div>
                                    <input
                                        type="date"
                                        aria-label="From Date"
                                        value={fromDate}
                                        onChange={(e) => setFromDate(e.target.value)}
                                        style={{ padding: '0.27rem 0.45rem', borderRadius: '8px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.75rem', background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)' }}
                                    />
                                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted, #64748B)' }}>to</span>
                                    <input
                                        type="date"
                                        aria-label="To Date"
                                        value={toDate}
                                        min={fromDate || undefined}
                                        onChange={(e) => setToDate(e.target.value)}
                                        style={{ padding: '0.27rem 0.45rem', borderRadius: '8px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.75rem', background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)' }}
                                    />
                                </>
                            )}

                            {report.hasFyFilter && (
                                <select
                                    aria-label="Financial Year"
                                    value={financialYear}
                                    onChange={(e) => setFinancialYear(e.target.value)}
                                    style={{ padding: '0.27rem 0.45rem', borderRadius: '8px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.75rem', fontWeight: 600, background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)' }}
                                >
                                    <option value="all">All Financial Years</option>
                                    {SUPPORTED_TAX_YEARS.map((y) => (
                                        <option key={y.value} value={y.value}>FY {y.value}</option>
                                    ))}
                                </select>
                            )}

                            {report.extraFilter && (built.filterOptions.length > 0 || extraValue !== 'all') && (
                                <select
                                    aria-label={report.extraFilter.label}
                                    value={extraValue}
                                    onChange={(e) => setExtraValue(e.target.value)}
                                    style={{ padding: '0.27rem 0.45rem', borderRadius: '8px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.75rem', fontWeight: 600, background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)' }}
                                >
                                    <option value="all">All {report.extraFilter.label}s</option>
                                    {[...new Set([...built.filterOptions, ...(extraValue === 'all' ? [] : [extraValue])])].map((opt) => (
                                        <option key={opt} value={opt}>
                                            {opt === 'new' ? 'New Regime' : opt === 'old' ? 'Old Regime' : opt}
                                        </option>
                                    ))}
                                </select>
                            )}

                            {hasFilters && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFromDate('');
                                        setToDate('');
                                        setFinancialYear('all');
                                        setExtraValue('all');
                                    }}
                                    style={{ padding: '0.27rem 0.48rem', borderRadius: '8px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                                >
                                    Reset
                                </button>
                            )}
                        </div>
                        <div className="personal-report-view-bar" role="group" aria-label="Report view">
                            <span>Visualization view</span>
                            <div className="personal-report-view-options">
                                {[
                                    { id: 'table', label: 'Tabular View' },
                                    { id: 'graph', label: 'Integrated Graph View' },
                                    { id: 'both', label: 'Dual Split View' },
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        aria-pressed={viewMode === m.id}
                                        onClick={() => setViewMode(m.id)}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Summary Strip */}
                        {isReady && built.summaryItems?.length > 0 && (
                            <div className="personal-report-summary">
                                {built.summaryItems.map((s) => (
                                    <div key={s.label} style={{ background: 'var(--card-bg, #ffffff)', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '10px', padding: '0.27rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted, #64748B)' }}>{s.label}:</span>
                                        <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-main, #0F172A)' }}>{s.value}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Error / Notice Banners */}
                    {errorMessages.length > 0 && (
                        <div role="alert" style={{ margin: '0.45rem 0.9rem 0', padding: '0.35rem 0.55rem', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: '0.78rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <AlertCircle size={16} />
                            <span>Unable to load report sources: {errorMessages.join(', ')}.</span>
                        </div>
                    )}

                    {isReady && built.notice && (
                        <div style={{ margin: '0.45rem 0.9rem 0', padding: '0.35rem 0.55rem', borderRadius: '10px', background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '0.76rem', fontWeight: 600 }}>
                            {built.notice}
                        </div>
                    )}

                    {/* Modal Body */}
                    <div
                        className={`reports-modal-body${viewMode === 'both' ? ' reports-modal-body--split' : ''}`}
                    >
                        <div className="personal-report-chart-pane" hidden={viewMode === 'table'}>
                            <PersonalReportCharts
                                key={report.id}
                                data={hasRows ? built.chartData : []}
                                supportedCharts={report.supportedCharts}
                                defaultChart={report.defaultChart}
                                title={report.title}
                                periodLabel={periodLabel}
                                emptyLabels={emptyChartLabels}
                                emptyMessage={emptyMessage}
                                categoryLabel={report.chartCategoryLabel ?? built.columns[0]?.label ?? 'Category'}
                                description={report.chartDescription}
                                dataState={dataState}
                                primaryLabel={built.chartValueLabel}
                                secondaryLabel={built.chartSecondaryLabel}
                                valueType={report.chartValueType}
                                currencySymbol={currencySymbol}
                                fromDate={fromDate}
                                toDate={toDate}
                            />
                        </div>

                        {viewMode !== 'graph' && (
                            <div className="personal-report-table-card">
                                <div className="personal-report-table-scroll" tabIndex={0} role="region" aria-label="Report records">
                                    <table aria-label={`${report.title} table`} style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                        <thead>
                                            <tr style={{ background: 'var(--bg-muted, #F8FAFC)', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                                                {built.columns.map((col) => (
                                                    <th
                                                        key={col.key}
                                                        scope="col"
                                                        style={{
                                                            padding: '0.48rem 0.6rem',
                                                            textAlign: col.align === 'right' ? 'right' : 'left',
                                                            fontSize: '0.7rem',
                                                            fontWeight: 800,
                                                            color: 'var(--text-muted, #64748B)',
                                                            textTransform: 'uppercase',
                                                            whiteSpace: 'nowrap',
                                                        }}
                                                    >
                                                        {col.label}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {!hasRows && (
                                                <tr>
                                                    <td colSpan={built.columns.length} style={{ padding: '1.4rem 0.75rem', textAlign: 'center', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                                                        {emptyMessage}
                                                    </td>
                                                </tr>
                                            )}
                                            {hasRows && built.rows.map((row, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid var(--border-color, #F1F5F9)' }}>
                                                    {built.columns.map((col) => (
                                                        <td
                                                            key={col.key}
                                                            style={{
                                                                padding: '0.45rem 0.6rem',
                                                                textAlign: col.align === 'right' ? 'right' : 'left',
                                                                color: 'var(--text-main, #0F172A)',
                                                                fontWeight: col.align === 'right' ? 700 : 500,
                                                            }}
                                                        >
                                                            {row[col.key] ?? '—'}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>

                </div>
                {/* Modal Footer / Exports */}
                <div className="personal-report-modal-footer">
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                        Period: {periodLabel}
                    </span>
                    <div className="personal-report-export-options">
                        <button
                            type="button"
                            disabled={!hasRows}
                            onClick={() => exportReportCsv({ title: report.title, periodLabel, columns: built.columns, rows: built.rows, summaryItems: built.summaryItems })}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', borderRadius: '8px', border: '1px solid var(--border-color, #CBD5E1)', background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)', fontSize: '0.75rem', fontWeight: 700, cursor: hasRows ? 'pointer' : 'not-allowed', opacity: hasRows ? 1 : 0.5 }}
                        >
                            <Download size={14} /> Export CSV
                        </button>
                        <button
                            type="button"
                            disabled={!hasRows}
                            onClick={() => exportReportExcel({ title: report.title, periodLabel, columns: built.columns, rows: built.rows, summaryItems: built.summaryItems })}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', borderRadius: '8px', border: '1px solid var(--border-color, #CBD5E1)', background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)', fontSize: '0.75rem', fontWeight: 700, cursor: hasRows ? 'pointer' : 'not-allowed', opacity: hasRows ? 1 : 0.5 }}
                        >
                            <FileSpreadsheet size={14} /> Export Excel
                        </button>
                        <button
                            type="button"
                            disabled={!hasRows}
                            onClick={() => onExportPdf?.({
                                filename: buildReportFilename(report.title, periodLabel, 'pdf'),
                                title: report.title,
                                subtitle: report.desc,
                                periodLabel,
                                summaryItems: built.summaryItems,
                                columns: built.columns,
                                rows: built.rows,
                            })}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', borderRadius: '8px', border: 'none', background: '#1B6B3A', color: '#ffffff', fontSize: '0.75rem', fontWeight: 700, cursor: hasRows ? 'pointer' : 'not-allowed', opacity: hasRows ? 1 : 0.5 }}
                        >
                            <FileText size={14} /> Export PDF
                        </button>
                        <button
                            type="button"
                            disabled={!hasRows}
                            onClick={() => printReportTable({ title: report.title, subtitle: report.desc, periodLabel, columns: built.columns, rows: built.rows, summaryItems: built.summaryItems })}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', borderRadius: '8px', border: '1px solid var(--border-color, #CBD5E1)', background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)', fontSize: '0.75rem', fontWeight: 700, cursor: hasRows ? 'pointer' : 'not-allowed', opacity: hasRows ? 1 : 0.5 }}
                        >
                            <Printer size={14} /> Print
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
};

export default ReportDetailsModal;
