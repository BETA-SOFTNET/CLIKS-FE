import React, { useState } from 'react';
import { FileText, Download, Printer, Calendar } from 'lucide-react';
import './analytics-responsive.css';
import DownloadDocumentModal from '../../../components/common/DownloadDocumentModal';
import { useProtectedPdfDownload } from '../../../hooks/useProtectedPdfDownload';
import { generateFinanceReportPdfBytes } from '../../../lib/pdfGenerator';

const FinanceReports = ({ transactions = [], budget = 0, currencySymbol = '₹' }) => {
    const { requestPdfDownload, downloadModalProps } = useProtectedPdfDownload();
    const [reportType, setReportType] = useState('Monthly');
    const [selectedMonth, setSelectedMonth] = useState('Jun');
    const [selectedYear, setSelectedYear] = useState('2026');

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    // Filter matching transactions
    const filteredReportTransactions = (Array.isArray(transactions) ? transactions : []).filter(t => {
        const dateStr = t?.date ? String(t.date).trim() : '';
        if (!dateStr) return false;
        
        let monthName = '';
        let yearName = '';
        
        if (dateStr.includes('-')) {
            // YYYY-MM-DD or ISO timestamp
            const parts = dateStr.split('T')[0].split('-');
            const monthIdx = parseInt(parts[1], 10) - 1;
            monthName = months[monthIdx] || '';
            yearName = parts[0];
        } else {
            // "24 Jun 2026"
            const parts = dateStr.split(' ');
            if (parts.length === 3) {
                monthName = parts[1];
                yearName = parts[2];
            }
        }

        if (reportType === 'Monthly') {
            return monthName === selectedMonth && yearName === selectedYear;
        }
        return yearName === selectedYear;
    });

    const incomeSum = filteredReportTransactions
        .filter(t => (t.type || '').toLowerCase() === 'income')
        .reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);

    const expenseSum = filteredReportTransactions
        .filter(t => (t.type || '').toLowerCase() === 'expense')
        .reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);

    const netSavings = incomeSum - expenseSum;

    // Export Handler
    const exportCSV = (fileExtension = 'csv') => {
        if (filteredReportTransactions.length === 0) return alert("No records available to export.");
        
        const headers = ['Date', 'Type', 'Title', 'Description', 'Category', 'Amount'];
        const rows = filteredReportTransactions.map(t => {
            const amt = t.amount === null || t.amount === undefined || t.amount === '' ? NaN : Number(t.amount);
            return [
                t.date || '—',
                t.type || '',
                t.name || t.title || '',
                t.description || '',
                t.category || '',
                Number.isFinite(amt) ? `${currencySymbol}${amt.toLocaleString('en-IN')}` : '—'
            ];
        });

        const content = [headers, ...rows].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Finance_Report_${reportType}_${selectedMonth}_${selectedYear}.${fileExtension}`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExportPDF = () => {
        const periodLabel = reportType === 'Monthly' ? `${selectedMonth} ${selectedYear}` : `Year ${selectedYear}`;
        requestPdfDownload({
            filename: `Finance_Report_${reportType}_${selectedMonth}_${selectedYear}.pdf`,
            source: () => generateFinanceReportPdfBytes({
                reportType,
                periodLabel,
                currencySymbol,
                totalIncome: incomeSum,
                totalExpense: expenseSum,
                netSavings,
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
                    <select 
                        value={reportType} 
                        onChange={e => setReportType(e.target.value)}
                        style={{ padding: '0.363rem 0.589rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.725rem', fontWeight: 700, outline: 'none' }}
                    >
                        <option value="Monthly">Monthly Report</option>
                        <option value="Yearly">Yearly Report</option>
                    </select>

                    {reportType === 'Monthly' && (
                        <select 
                            value={selectedMonth} 
                            onChange={e => setSelectedMonth(e.target.value)}
                            style={{ padding: '0.363rem 0.589rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.725rem', fontWeight: 700, outline: 'none' }}
                        >
                            {months.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                    )}

                    <select 
                        value={selectedYear} 
                        onChange={e => setSelectedYear(e.target.value)}
                        style={{ padding: '0.363rem 0.589rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.725rem', fontWeight: 700, outline: 'none' }}
                    >
                        <option value="2026">2026</option>
                        <option value="2025">2025</option>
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
                            <Calendar size={12} /> {reportType === 'Monthly' ? `${selectedMonth} ${selectedYear}` : selectedYear}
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
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#10B981' }}>{currencySymbol}{incomeSum.toLocaleString('en-IN')}</h5>
                    </div>
                    <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '0.77rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.616rem', color: '#64748B', fontWeight: 750, textTransform: 'uppercase' }}>Expense Summary</span>
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#EF4444' }}>{currencySymbol}{expenseSum.toLocaleString('en-IN')}</h5>
                    </div>
                    <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '0.77rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.616rem', color: '#64748B', fontWeight: 750, textTransform: 'uppercase' }}>Savings Summary</span>
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#7C3AED' }}>{currencySymbol}{netSavings.toLocaleString('en-IN')}</h5>
                    </div>
                    <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '0.77rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.616rem', color: '#64748B', fontWeight: 750, textTransform: 'uppercase' }}>Budget Summary</span>
                        <h5 style={{ margin: '0.227rem 0 0 0', fontSize: '0.997rem', fontWeight: 850, color: '#475569' }}>
                            {reportType === 'Monthly'
                                ? (budget !== null && budget !== undefined && Number.isFinite(Number(budget))
                                    ? `${currencySymbol}${Number(budget).toLocaleString('en-IN')}`
                                    : 'Not Set')
                                : 'N/A'}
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
                                    const parsedAmt = t.amount === null || t.amount === undefined || t.amount === '' ? NaN : Number(t.amount);
                                    return (
                                        <tr key={t.id || idx} style={{ borderBottom: '1px solid #F1F5F9', color: '#334155', fontWeight: 600 }}>
                                            <td style={{ padding: '0.453rem' }}>{t.date || '—'}</td>
                                            <td style={{ padding: '0.453rem', color: (t.type || '').toLowerCase() === 'income' ? '#10B981' : '#EF4444' }}>{t.type || '—'}</td>
                                            <td style={{ padding: '0.453rem', color: '#0F172A', fontWeight: 700 }}>{t.name || t.title || '—'}</td>
                                            <td style={{ padding: '0.453rem' }}>{t.category || 'Other'}</td>
                                            <td style={{ padding: '0.453rem', textAlign: 'right', fontWeight: 750 }}>
                                                {Number.isFinite(parsedAmt) ? `${currencySymbol}${parsedAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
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
                    onClick={() => exportCSV('csv')} 
                    style={{ padding: '0.453rem 0.906rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#475569', fontSize: '0.725rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                    <Download size={14} /> Export CSV
                </button>
                <button 
                    onClick={() => exportCSV('xls')} 
                    style={{ padding: '0.453rem 0.906rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#475569', fontSize: '0.725rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                    <Download size={14} /> Export Excel
                </button>
                <button 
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
