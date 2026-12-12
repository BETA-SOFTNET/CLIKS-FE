import { normalizeBookEntry, normalizeEntryDate, parseEntryAmount } from './bookEntry';

const UNPOSTED = new Set(['pending', 'scheduled', 'expected', 'draft', 'unpaid', 'failed', 'cancelled', 'canceled', 'void']);

export function isTransferRecord(record = {}) {
    const type = String(record.transactionType ?? record.type ?? record.transaction_type ?? '').trim().toLowerCase();
    const category = String(record.category?.name ?? record.category_name ?? record.category ?? '').trim().toLowerCase();
    return ['transfer', 'internal transfer', 'internal_transfer'].includes(type)
        || ['transfer', 'internal transfer', 'internal_transfer'].includes(category);
}

function normalizeActivity(record, type) {
    const entry = normalizeBookEntry(record, type);
    return {
        ...record,
        ...entry,
        additional: entry.title.startsWith('[Add] '),
        type,
        name: entry.title.replace(/^\[Add\]\s*/, ''),
        title: entry.title.replace(/^\[Add\]\s*/, ''),
    };
}

export function isPostedActivity(record) {
    return !isTransferRecord(record) && !UNPOSTED.has(String(record.status ?? '').trim().toLowerCase());
}

const fingerprint = (row) => row.date && row.title && row.amount !== null
    ? JSON.stringify([row.date, row.title.toLowerCase().trim(), row.amount]) : '';

export function reconcileFinancialActivity(type, source, transactions, { includeUnposted = false } = {}) {
    if (!Array.isArray(source) && !Array.isArray(transactions)) return undefined;

    const bookIds = new Set();
    const mirrorIds = new Set();
    const bookByKey = new Map();
    const rows = [];
    for (const record of Array.isArray(source) ? source : []) {
        if (!record) continue;
        const row = normalizeActivity(record, type);
        const id = row.id == null ? null : String(row.id);
        if (id !== null && bookIds.has(id)) continue;
        if (id !== null) bookIds.add(id);
        if (row.transactionId != null) mirrorIds.add(String(row.transactionId));
        else if (fingerprint(row)) {
            const key = fingerprint(row);
            if (!bookByKey.has(key)) bookByKey.set(key, []);
            bookByKey.get(key).push(row);
        }
        if (!isTransferRecord(row) && (includeUnposted || isPostedActivity(row))) rows.push(row);
    }

    const seenTransactions = new Set();
    for (const record of Array.isArray(transactions) ? transactions : []) {
        const recordType = String(record?.type ?? record?.transaction_type ?? record?.transactionType ?? '').trim().toLowerCase();
        if (recordType !== type) continue;
        const row = normalizeActivity(record, type);
        if (!isPostedActivity(row)) continue;
        const rawTransactionId = record.id ?? record._id;
        const transactionId = rawTransactionId == null ? null : String(rawTransactionId);
        if (transactionId !== null) {
            if (seenTransactions.has(transactionId) || mirrorIds.has(transactionId)) continue;
            seenTransactions.add(transactionId);
        }
        const bookId = type === 'income' ? record.income_id ?? record.incomeId : record.expense_id ?? record.expenseId;
        if (bookId != null && (bookIds.has(String(bookId)) || Array.isArray(source))) continue;
        const candidates = bookByKey.get(fingerprint(row));
        const index = candidates?.findIndex(book => book.accountId == null || row.accountId == null || String(book.accountId) === String(row.accountId)) ?? -1;
        if (index >= 0) {
            candidates.splice(index, 1);
            continue;
        }
        rows.push({ ...row, transactionOnly: true, transactionId: rawTransactionId, id: transactionId == null ? null : `tx:${transactionId}` });
    }
    return Array.isArray(source) || rows.length ? rows : undefined;
}

export function financialPeriodRows(rows, period) {
    return (rows ?? []).filter(row => normalizeEntryDate(row.date).startsWith(period));
}

export function sumFinancialActivity(rows) {
    if (!Array.isArray(rows)) return null;
    let total = 0;
    for (const row of rows) {
        const value = parseEntryAmount(row.amount);
        if (value === null) return null;
        total += value;
    }
    return Number.isFinite(total) ? total : null;
}

export function monthlyFinancialTotals(incomes, expenses, now = new Date()) {
    const period = normalizeEntryDate(now).slice(0, 7);
    const income = incomes ? sumFinancialActivity(financialPeriodRows(incomes, period)) : null;
    const expense = expenses ? sumFinancialActivity(financialPeriodRows(expenses, period)) : null;
    return { income, expense, savings: income !== null && expense !== null ? income - expense : null };
}
