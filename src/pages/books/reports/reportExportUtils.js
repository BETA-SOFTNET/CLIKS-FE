function sanitizeFilenamePart(str = '') {
    return String(str)
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

export function buildReportFilename(title, periodLabel, ext) {
    const base = sanitizeFilenamePart(title || 'Financial_Report');
    const period = sanitizeFilenamePart(periodLabel || 'All_Dates');
    return `${base}_${period}.${ext}`;
}

function escapeCsvCell(val) {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

export function exportReportCsv({ title, periodLabel, columns = [], rows = [], summaryItems = [] }) {
    if (!rows || rows.length === 0) return false;

    const lines = [
        [title || 'Financial Report'],
        [`Period: ${periodLabel || 'All Dates'}`],
        [],
        columns.map((c) => c.label),
        ...rows.map((r) => columns.map((c) => r[c.key] ?? '—')),
    ];

    if (summaryItems && summaryItems.length > 0) {
        lines.push([]);
        summaryItems.forEach((s) => lines.push([s.label, s.value]));
    }

    const csvContent = lines.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildReportFilename(title, periodLabel, 'csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
}

export async function exportReportExcel({ title, periodLabel, columns = [], rows = [], summaryItems = [] }) {
    if (!rows || rows.length === 0) return false;

    const sheetRows = [
        [title || 'Financial Report'],
        [`Period: ${periodLabel || 'All Dates'}`],
        [],
        columns.map((c) => c.label),
        ...rows.map((r) => columns.map((c) => r[c.key] ?? '—')),
    ];

    if (summaryItems && summaryItems.length > 0) {
        sheetRows.push([]);
        summaryItems.forEach((s) => sheetRows.push([s.label, s.value]));
    }

    try {
        const XLSX = await import('xlsx');
        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Report');
        XLSX.writeFile(wb, buildReportFilename(title, periodLabel, 'xlsx'));
        return true;
    } catch {
        window.alert('Excel export is unavailable. Please try again.');
        return false;
    }
}

export function printReportTable({ title, subtitle = '', periodLabel = 'All Dates', columns = [], rows = [], summaryItems = [] }) {
    if (!rows || rows.length === 0) return false;

    const win = window.open('', '_blank', 'width=960,height=720');
    if (!win) {
        window.print();
        return true;
    }

    const escapeHtml = (v) =>
        String(v ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

    const headersHtml = columns.map((c) => `<th style="text-align:${c.align === 'right' ? 'right' : 'left'}">${escapeHtml(c.label)}</th>`).join('');
    const bodyHtml = rows
        .map(
            (r) =>
                `<tr>${columns
                    .map((c) => `<td style="text-align:${c.align === 'right' ? 'right' : 'left'}">${escapeHtml(r[c.key] ?? '—')}</td>`)
                    .join('')}</tr>`,
        )
        .join('');
    const summaryHtml = (summaryItems || [])
        .map((s) => `<div class="summary-chip"><span>${escapeHtml(s.label)}</span><strong>${escapeHtml(s.value)}</strong></div>`)
        .join('');

    win.document.write(`<!doctype html>
<html>
<head>
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; padding: 24px; color: #0F172A; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    p { margin: 0 0 16px; color: #475569; font-size: 13px; }
    .summary { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
    .summary-chip { border: 1px solid #E2E8F0; border-radius: 8px; padding: 8px 12px; font-size: 12px; }
    .summary-chip span { display: block; color: #64748B; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #E2E8F0; padding: 8px 10px; }
    th { background: #F8FAFC; font-weight: 700; color: #475569; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(subtitle)} | Period: ${escapeHtml(periodLabel)}</p>
  <div class="summary">${summaryHtml}</div>
  <table>
    <thead><tr>${headersHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
    return true;
}
