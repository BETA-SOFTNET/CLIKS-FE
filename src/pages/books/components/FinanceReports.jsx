import { financialPeriodRows, sumFinancialActivity } from '../../../lib/financialActivity';
import { normalizeEntryDate } from '../../../lib/bookEntry';
import { formatFinancialCurrency } from '../../../lib/formatCurrency';
import { exportReportCsv, exportReportExcel } from '../reports/reportExportUtils';
import React, { useState } from 'react';
import { FileText, Download, Calendar } from 'lucide-react';
import './analytics-responsive.css';
import DownloadDocumentModal from '../../../components/common/DownloadDocumentModal';
import { useProtectedPdfDownload } from '../../../hooks/useProtectedPdfDownload';
import { generateFinanceReportPdfBytes } from '../../../lib/pdfGenerator';

const FinanceReports = ({ transactions = [], budget = null, currencySymbol = '₹', incomeAvailable = true, expensesAvailable = true }) => {
    const { requestPdfDownload, downloadModalProps } = useProtectedPdfDownload();
    const [reportType, setReportType] = useState('Monthly');
    const currentPeriod = normalizeEntryDate(new Date());
    const [selectedMonth, setSelectedMonth] = useState(currentPeriod.slice(5, 7));
    const [selectedYear, setSelectedYear] = useState(currentPeriod.slice(0, 4));
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const years = [...new Set([
        currentPeriod.slice(0, 4), String(Number(currentPeriod.slice(0, 4)) - 1), selectedYear,
        ...transactions.map(row => normalizeEntryDate(row.date).slice(0, 4)).filter(Boolean),
    ])].sort().reverse();
    const period = reportType === 'Monthly' ? `${selectedYear}-${selectedMonth}` : selectedYear;
    const periodLabel = reportType === 'Monthly' ? `${months[Number(selectedMonth) - 1]} ${selectedYear}` : `Year ${selectedYear}`;
    const filteredReportTransactions = financialPeriodRows(transactions, period).map(row => ({
        ...row,
        type: row.type.toLowerCase() === 'income' ? 'Income' : 'Expense',
    }));
    const incomeSum = incomeAvailable ? sumFinancialActivity(filteredReportTransactions.filter(t => t.type === 'Income')) : null;
    const expenseSum = expensesAvailable ? sumFinancialActivity(filteredReportTransactions.filter(t => t.type === 'Expense')) : null;
    const canExport = filteredReportTransactions.length > 0 && incomeSum !== null && expenseSum !== null;
    const netSavings = incomeSum === null || expenseSum === null ? null : incomeSum - expenseSum;
    const reportBudget = reportType === 'Monthly' ? budget : null;
    const formatAmount = value => formatFinancialCurrency(value, currencySymbol, { maximumFractionDigits: 2 });
    const summaryItems = [
        { label: 'Income Summary', value: formatAmount(incomeSum) },
        { label: 'Expense Summary', value: formatAmount(expenseSum) },
        { label: 'Savings Summary', value: formatAmount(netSavings) },
        { label: 'Budget Summary', value: formatAmount(reportBudget) },
    ];
    const exportTable = (exporter) => exporter({
        title: `Finance Report ${reportType}`,
        periodLabel,
        columns: ['Date', 'Type', 'Title', 'Description', 'Category', 'Amount'].map(label => ({ label, key: label.toLowerCase() })),
        rows: filteredReportTransactions.map(row => ({
            ...row, title: row.name || row.title, category: row.category || 'Other',
        })),
        summaryItems,
    });

    const handleExportPDF = () => {
        requestPdfDownload({
            filename: `Finance_Report_${reportType}_${selectedMonth}_${selectedYear}.pdf`,
            source: () => generateFinanceReportPdfBytes({
                reportType,
                periodLabel,
                currencySymbol,
                totalIncome: incomeSum,
                totalExpense: expenseSum,
                netSavings,
                budget: reportBudget,
                transactions: filteredReportTransactions,
            }),
        });
    };

    return (
        <div data-tour="books-report-ready" className="analytics-card-container">
            {/* Header */}
            <div className="reports-header-row">
                <h3 data-tour="books-report-heading" style={{ fontSize: '0.997rem', fontWeight: 800, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '0.453rem', margin: 0, width: 'fit-content' }}>
                    <FileText size={20} style={{ color: '#7C3AED' }} /> Reports Engine
                </h3>

                <div className="reports-select-group">
                    <select aria-label="Report type"
                        value={reportType} 
                        onChange={e => setReportType(e.target.value)}
                        style={{ padding: '0.363rem 0.589rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.725rem', fontWeight: 700, outline: 'none' }}
                    >
                        <option value="Monthly">Monthly Report</option>
                        <option value="Yearly">Yearly Report</option>
                    </select>

                    {reportType === 'Monthly' && (
                        <select aria-label="Report month"
                            value={selectedMonth} 
                            onChange={e => setSelectedMonth(e.target.value)}
                            style={{ padding: '0.363rem 0.589rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.725rem', fontWeight: 700, outline: 'none' }}
                        >
                            {months.map((month, index) => <option key={month} value={String(index + 1).padStart(2, '0')}>{month}</option>)}
                        </select>
                    )}

                    <select aria-label="Report year"
                        value={selectedYear} 
                        onChange={e => setSelectedYear(e.target.value)}
                        style={{ padding: '0.363rem 0.589rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.725rem', fontWeight: 700, outline: 'none' }}
                    >
                        {years.map(year => <option key={year} value={year}>{year}</option>)}
                    </select>
                </div>
            </div>

            {/* Print Section Container */}
            <div id="finance-report-sheet" className="reports-sheet-container">
                <div className="reports-statement-summary-header">
                    <div>
                        <h4 style={{ margin: '0 0 0.227rem 0', fontSize: '0.906rem', fontWeight: 800, color: '#0F172A' }}>
                            {reportType} Statement Summary
                        </h4>
                        <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <Calendar size={12} /> {periodLabel}
                        </span>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.652rem', color: '#94A3B8', fontWeight: 600 }}>
                        Generated dynamically via CLIKS Books
                    </div>
                </div>

                {/* Metrics */}
                <div className="reports-metrics-grid">
                    <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '0.77rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.616rem', color: '#64748B', fontWeight: 750, textTransform: 'uppercase' }}>Income Summary</span>
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#10B981' }}>{formatAmount(incomeSum)}</h5>
                    </div>
                    <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '0.77rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.616rem', color: '#64748B', fontWeight: 750, textTransform: 'uppercase' }}>Expense Summary</span>
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#EF4444' }}>{formatAmount(expenseSum)}</h5>
                    </div>
                    <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '0.77rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.616rem', color: '#64748B', fontWeight: 750, textTransform: 'uppercase' }}>Savings Summary</span>
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#7C3AED' }}>{formatAmount(netSavings)}</h5>
                    </div>
                    <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '0.77rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.616rem', color: '#64748B', fontWeight: 750, textTransform: 'uppercase' }}>Budget Summary</span>
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#475569' }}>
                            {formatAmount(reportBudget)}
                        </h5>
                    </div>
                </div>

                {/* Table list */}
                {filteredReportTransactions.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '1.812rem 0', color: '#94A3B8', fontSize: '0.725rem' }}>No transaction history found for selected timeframe.</div>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.707rem' }}>
                            <thead>
                                <tr style={{ borderBottom: '2px solid #E2E8F0', color: '#475569', fontWeight: 750 }}>
                                    <th style={{ padding: '0.453rem' }}>Date</th>
                                    <th style={{ padding: '0.453rem' }}>Type</th>
                                    <th style={{ padding: '0.453rem' }}>Title</th>
                                    <th style={{ padding: '0.453rem' }}>Category</th>
                                    <th style={{ padding: '0.453rem', textAlign: 'right' }}>Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredReportTransactions.map((t, idx) => {
                                    return (
                                        <tr key={t.id || idx} style={{ borderBottom: '1px solid #F1F5F9', color: '#334155', fontWeight: 600 }}>
                                            <td style={{ padding: '0.453rem' }}>{t.date || 'Not set'}</td>
                                            <td style={{ padding: '0.453rem', color: (t.type || '').toLowerCase() === 'income' ? '#10B981' : '#EF4444' }}>{t.type || '—'}</td>
                                            <td style={{ padding: '0.453rem', color: '#0F172A', fontWeight: 700 }}>{t.name || t.title || '—'}</td>
                                            <td style={{ padding: '0.453rem' }}>{t.category || 'Other'}</td>
                                            <td style={{ padding: '0.453rem', textAlign: 'right', fontWeight: 750 }}>
                                                {formatAmount(t.amount)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Export Toolbar */}
            <div className="reports-export-toolbar">
                <button 
                    disabled={!canExport}
                    onClick={() => exportTable(exportReportCsv)}
                    style={{ padding: '0.453rem 0.906rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#475569', fontSize: '0.725rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                    <Download size={14} /> Export CSV
                </button>
                <button 
                    disabled={!canExport}
                    onClick={() => exportTable(exportReportExcel)}
                    style={{ padding: '0.453rem 0.906rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#475569', fontSize: '0.725rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                    <Download size={14} /> Export Excel
                </button>
                <button 
                    disabled={!canExport}
                    onClick={handleExportPDF}
                    style={{ padding: '0.453rem 0.906rem', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', fontSize: '0.725rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                    <Download size={14} /> Export PDF
                </button>
            </div>
            <DownloadDocumentModal {...downloadModalProps} />
        </div>
    );
};

export default FinanceReports;
