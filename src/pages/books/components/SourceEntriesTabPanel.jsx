import { formatBookEntryAmount } from '../../../lib/bookEntry';
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Trash2, ArrowUpDown, X } from 'lucide-react';
import {
    transactionsService,
    incomeService,
    expensesService,
    goalWalletService,
} from '../../../services';
import { useAuth, useCurrency } from '../../../context';
import { extractFinancialRows, findMatchingBookRecord, normalizeBookEntry, normalizeEntryDate, refreshBookEntryViews } from '../../../lib/bookEntry';
import { customConfirm } from '../../../utils/customConfirm';
import AccountingDescriptionCell, {
    AccountingDescriptionDialog,
    IncomeDetailsDialog,
} from './AccountingDescription';

const STORAGE_KEYS = {
    'fixed-income': (uid) => `cliks_finance_income_sources_${uid}`,
    'additional-income': (uid) => `cliks_finance_add_income_${uid}`,
    'fixed-expense': (uid) => `cliks_finance_expenses_${uid}`,
    'additional-expense': (uid) => `cliks_finance_add_expenses_${uid}`,
};

const INCOME_CATEGORIES = ['Salary', 'Business', 'Freelance', 'Rent Income', 'Investment', 'Dividends', 'Gift', 'Bonus', 'Other'];
const EXPENSE_CATEGORIES = ['Food', 'Travel', 'Shopping', 'Rent', 'Education', 'Medical', 'Entertainment', 'Fuel', 'Bills', 'Other'];
const SCHEDULES = ['Daily', 'Weekly', 'Monthly', 'Yearly'];

const formatAPIDate = (dateStr) => {
    if (!dateStr) return new Date().toISOString().split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}/.test(String(dateStr))) return String(dateStr).slice(0, 10);
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? new Date().toISOString().split('T')[0] : d.toISOString().split('T')[0];
};

const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatTimeDisplay = (timeStr, dateStr) => {
    if (timeStr) return timeStr;
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const readStored = (key) => {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const SourceEntriesTabPanel = ({
    mode,
    externalSearch = '',
    isAddModalOpen = false,
    onCloseAddModal,
    uid,
}) => {
    const { currency } = useCurrency();
    const currencySymbol = currency?.symbol || '₹';
    const queryClient = useQueryClient();

    const isIncome = mode === 'fixed-income' || mode === 'additional-income';
    const isFixed = mode === 'fixed-income' || mode === 'fixed-expense';
    const isAdditional = !isFixed;
    const storageKey = STORAGE_KEYS[mode](uid);

    const [storedItems, setItems] = useState(() => readStored(storageKey));
    const [sortField, setSortField] = useState('date');
    const [sortAsc, setSortAsc] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [viewingRecord, setViewingRecord] = useState(null);
    const [viewingDesc, setViewingDesc] = useState(null);

    const blankForm = useMemo(
        () => ({
            name: '',
            description: '',
            amount: '',
            schedule: 'Monthly',
            category: isIncome ? 'Salary' : 'Other',
            walletId: '',
            date: new Date().toISOString().slice(0, 10),
            time: '',
        }),
        [isIncome]
    );

    const [form, setForm] = useState(blankForm);

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(storedItems));
        } catch {
            // Ignore quota errors
        }
    }, [storedItems, storageKey]);

    const { data: walletsRaw = [] } = useQuery({
        queryKey: ['goal-wallets'],
        queryFn: () => goalWalletService.getWallets(),
        retry: false,
    });
    const wallets = useMemo(() => (Array.isArray(walletsRaw) ? walletsRaw : []), [walletsRaw]);

    const { data: txRaw } = useQuery({
        queryKey: ['transactions'],
        queryFn: () => transactionsService.getTransactions(),
        retry: false,
    });

    const items = useMemo(() => {
        if (txRaw === undefined) return storedItems;
        const targetType = isIncome ? 'income' : 'expense';
        const remembered = new Map(storedItems.filter(item => item.transactionId != null)
            .map(item => [String(item.transactionId), item]));
        const latest = [];
        const seen = new Set();
        for (const tx of extractFinancialRows(txRaw, 'transactions')) {
            const type = String(tx.type ?? tx.transaction_type ?? '').toLowerCase();
            const entry = normalizeBookEntry(tx, targetType);
            if (type !== targetType || entry.id == null || seen.has(String(entry.id))) continue;
            const hasAddPrefix = entry.title.startsWith('[Add] ');
            if (isAdditional !== hasAddPrefix) continue;
            const saved = remembered.get(String(entry.id));
            seen.add(String(entry.id));
            latest.push({
                ...saved,
                id: saved?.id ?? entry.id,
                transactionId: entry.id,
                name: entry.title.replace(/^\[Add\]\s*/, ''),
                description: tx.description ?? saved?.description ?? '',
                amount: entry.amount,
                category: entry.category || 'Other',
                schedule: tx.schedule || saved?.schedule || 'Monthly',
                walletId: saved?.walletId || '',
                date: entry.date,
                time: tx.time || saved?.time || '',
            });
        }
        return [...latest, ...storedItems.filter(item => item.transactionId == null)];
    }, [txRaw, storedItems, isIncome, isAdditional]);

    useEffect(() => {
        if (isAddModalOpen && editingId === null) {
            setForm(blankForm);
            setErrorMsg('');
        }
    }, [isAddModalOpen, editingId, blankForm]);

    const adjustWalletBalance = async (walletId, deltaAmount, add) => {
        if (!walletId) return;
        const w = wallets.find((item) => String(item.id) === String(walletId));
        if (!w) return;
        try {
            const cur = parseFloat(w.current_amount ?? w.balance ?? 0) || 0;
            const next = add ? cur + deltaAmount : Math.max(0, cur - deltaAmount);
            await goalWalletService.updateWallet(w.id, { current_amount: next });
            queryClient.invalidateQueries({ queryKey: ['goal-wallets'] });
        } catch {
            // Non-blocking wallet balance sync
        }
    };

    const refreshEntries = (amount, action) => {
        refreshBookEntryViews(queryClient, { type: isIncome ? 'income' : 'expense', amount, action });
    };

    const closeForm = () => {
        setEditingId(null);
        setForm(blankForm);
        setErrorMsg('');
        onCloseAddModal?.();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSaving) return;
        const amt = parseFloat(form.amount);
        if (!form.name.trim() || !Number.isFinite(amt) || amt <= 0) {
            setErrorMsg('Please enter a valid name and an amount greater than 0.');
            return;
        }

        setIsSaving(true);
        setErrorMsg('');
        const isEdit = editingId !== null;
        const oldEntry = isEdit ? items.find((i) => i.id === editingId) : null;
        const isoDate = normalizeEntryDate(form.date);
        if (!isoDate) {
            setErrorMsg('Enter a valid record date.');
            setIsSaving(false);
            return;
        }
        const titlePrefix = isAdditional ? '[Add] ' : '';

        const entry = {
            ...(oldEntry || {}),
            ...form,
            id: isEdit ? editingId : Date.now(),
            name: form.name.trim(),
            amount: amt,
            date: isoDate,
        };

        let createdTransactionId;
        try {
            const txPayload = {
                type: isIncome ? 'income' : 'expense',
                title: `${titlePrefix}${entry.name}`,
                name: `${titlePrefix}${entry.name}`,
                description: entry.description || '',
                category: entry.category || 'Other',
                amount: entry.amount,
                date: isoDate,
                time: entry.time || '',
                schedule: isFixed ? (entry.schedule || 'Monthly') : 'One-time',
                notes: entry.walletId || entry.description || '',
                status: 'Completed',
            };

            let txId = entry.transactionId;
            if (txId) {
                await transactionsService.updateTransaction(txId, txPayload);
            } else {
                const res = await transactionsService.createTransaction(txPayload);
                txId = res?.id ?? res?.data?.id ?? null;
                if (txId === null) throw new Error('The server did not return an ID for the new transaction.');
                createdTransactionId = txId;
            }

            if (isIncome) {
                const incPayload = {
                    source: entry.name,
                    title: entry.name,
                    name: entry.name,
                    description: entry.description || entry.name,
                    amount: entry.amount,
                    category: entry.category || 'Other',
                    date: isoDate,
                    payment_mode: 'Bank Transfer',
                    payment_method: 'Bank Transfer',
                    notes: entry.description || (isFixed ? entry.schedule : ''),
                    recurring: isFixed,
                };
                let incId = entry.incomeId;
                if (!incId && isEdit) {
                    const existing = await incomeService.getIncome();
                    const matched = findMatchingBookRecord(existing, {
                        type: 'income',
                        title: oldEntry?.name || entry.name,
                        amount: oldEntry?.amount ?? entry.amount,
                        date: oldEntry?.date ? formatAPIDate(oldEntry.date) : isoDate,
                    });
                    incId = matched?.id ?? null;
                }
                if (incId) {
                    await incomeService.updateIncome(incId, incPayload);
                } else {
                    const incRes = await incomeService.createIncome(incPayload);
                    incId = incRes?.id || incRes?.data?.id || null;
                }
                entry.incomeId = incId;
            } else {
                const expPayload = {
                    description: entry.name,
                    name: entry.name,
                    title: entry.name,
                    amount: entry.amount,
                    category: entry.category || 'Other',
                    date: isoDate,
                    payment_mode: 'Bank Transfer',
                    payment_method: 'Bank Transfer',
                    notes: entry.description || (isFixed ? entry.schedule : ''),
                };
                let expId = entry.expenseId;
                if (!expId && isEdit) {
                    const existing = await expensesService.getExpenses();
                    const matched = findMatchingBookRecord(existing, {
                        type: 'expense',
                        title: oldEntry?.name || entry.name,
                        amount: oldEntry?.amount ?? entry.amount,
                        date: oldEntry?.date ? formatAPIDate(oldEntry.date) : isoDate,
                    });
                    expId = matched?.id ?? null;
                }
                if (expId) {
                    await expensesService.updateExpense(expId, expPayload);
                } else {
                    const expRes = await expensesService.createExpense(expPayload);
                    expId = expRes?.id || expRes?.data?.id || null;
                }
                entry.expenseId = expId;
            }

            entry.transactionId = txId;

            if (isEdit && oldEntry) {
                if (oldEntry.walletId && String(oldEntry.walletId) !== String(entry.walletId)) {
                    await adjustWalletBalance(oldEntry.walletId, oldEntry.amount, !isIncome);
                    await adjustWalletBalance(entry.walletId, entry.amount, isIncome);
                } else if (entry.walletId && oldEntry.amount !== entry.amount) {
                    const diff = entry.amount - oldEntry.amount;
                    await adjustWalletBalance(entry.walletId, Math.abs(diff), isIncome ? diff > 0 : diff < 0);
                }
                setItems((prev) => [entry, ...prev.filter(x => x.id !== editingId)]);
            } else {
                await adjustWalletBalance(entry.walletId, entry.amount, isIncome);
                setItems((prev) => [entry, ...prev]);
            }

            refreshEntries(entry.amount, 'save');
            closeForm();
        } catch (err) {
            let rollbackFailed = false;
            if (createdTransactionId != null) {
                try {
                    await transactionsService.deleteTransaction(createdTransactionId);
                } catch {
                    rollbackFailed = true;
                }
            }
            const message = err?.response?.data?.message || err?.message || 'Failed to save record.';
            setErrorMsg(rollbackFailed ? `${message} The server could not undo the transaction. Review Transactions before retrying.` : message);
            if (rollbackFailed || isEdit) refreshEntries(entry.amount, 'reconcile');

        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (entry) => {
        const ok = await customConfirm(`Delete "${entry.name}"?`);
        if (!ok) return;
        try {
            if (entry.transactionId) {
                await transactionsService.deleteTransaction(entry.transactionId);
            }
            if (isIncome) {
                let incId = entry.incomeId;
                if (!incId) {
                    const existing = await incomeService.getIncome();
                    const matched = findMatchingBookRecord(existing, {
                        type: 'income',
                        title: entry.name,
                        amount: entry.amount,
                        date: formatAPIDate(entry.date),
                    });
                    incId = matched?.id ?? null;
                }
                if (incId) await incomeService.deleteIncome(incId);
            } else {
                let expId = entry.expenseId;
                if (!expId) {
                    const existing = await expensesService.getExpenses();
                    const matched = findMatchingBookRecord(existing, {
                        type: 'expense',
                        title: entry.name,
                        amount: entry.amount,
                        date: formatAPIDate(entry.date),
                    });
                    expId = matched?.id ?? null;
                }
                if (expId) await expensesService.deleteExpense(expId);
            }
            await adjustWalletBalance(entry.walletId, entry.amount, !isIncome);
            setItems((prev) => prev.filter((x) => x.id !== entry.id));
            refreshEntries(entry.amount, 'delete');
        } catch (err) {
            refreshEntries(entry.amount, 'reconcile');
            setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to delete record.');
        }
    };

    const filteredItems = useMemo(() => {
        const q = externalSearch.trim().toLowerCase();
        const filtered = items.filter((item) => {
            if (!q) return true;
            return (
                String(item.name || '').toLowerCase().includes(q) ||
                String(item.description || '').toLowerCase().includes(q) ||
                String(item.category || '').toLowerCase().includes(q)
            );
        });

        return filtered.sort((a, b) => {
            let cmp = 0;
            if (sortField === 'amount') {
                cmp = (parseFloat(a.amount) || 0) - (parseFloat(b.amount) || 0);
            } else if (sortField === 'name') {
                cmp = String(a.name || '').localeCompare(String(b.name || ''));
            } else {
                cmp = new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime();
            }
            return sortAsc ? cmp : -cmp;
        });
    }, [items, externalSearch, sortField, sortAsc]);

    const toggleSort = (field) => {
        if (sortField === field) {
            setSortAsc((prev) => !prev);
        } else {
            setSortField(field);
            setSortAsc(true);
        }
    };

    const showModal = isAddModalOpen || editingId !== null;
    const modalTitleMap = {
        'fixed-income': editingId !== null ? 'Edit Fixed Income' : 'Add Fixed Income',
        'additional-income': editingId !== null ? 'Edit Additional Income' : 'Add Additional Income',
        'fixed-expense': editingId !== null ? 'Edit Fixed Expense' : 'Add Fixed Expense',
        'additional-expense': editingId !== null ? 'Edit Additional Expense' : 'Add Additional Expense',
    };

    return (
        <div
            style={{
                background: 'var(--card-bg, #FFFFFF)',
                borderRadius: '16px',
                border: '1px solid var(--border-color, #E2E8F0)',
                overflow: 'hidden',
                width: '100%',
            }}
        >
            {errorMsg && !showModal && (
                <div role="alert" style={{ padding: '0.75rem 1rem', background: '#FEF2F2', color: '#DC2626', fontSize: '0.82rem', fontWeight: 700, borderBottom: '1px solid #FECACA' }}>
                    {errorMsg}
                </div>
            )}

            <div style={{ overflowX: 'auto', width: '100%' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                    <thead className="book-entries-table-header">
                        <tr>
                            <th scope="col">
                                <button type="button" onClick={() => toggleSort('name')} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', color: 'inherit', fontWeight: 'inherit', fontSize: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit', cursor: 'pointer', padding: 0 }}>
                                    Name <ArrowUpDown size={12} />
                                </button>
                            </th>
                            <th scope="col">
                                Description
                            </th>
                            <th scope="col">
                                <button type="button" onClick={() => toggleSort('date')} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', color: 'inherit', fontWeight: 'inherit', fontSize: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit', cursor: 'pointer', padding: 0 }}>
                                    Date <ArrowUpDown size={12} />
                                </button>
                            </th>
                            <th scope="col">
                                Time
                            </th>
                            {isFixed && (
                                <th scope="col">
                                    Schedule
                                </th>
                            )}
                            <th scope="col">
                                <button type="button" onClick={() => toggleSort('amount')} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', color: 'inherit', fontWeight: 'inherit', fontSize: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit', cursor: 'pointer', padding: 0 }}>
                                    Amount <ArrowUpDown size={12} />
                                </button>
                            </th>
                            <th scope="col" style={{ textAlign: 'right' }}>
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredItems.length === 0 ? (
                            <tr>
                                <td colSpan={isFixed ? 7 : 6} style={{ padding: '2.25rem', textAlign: 'center', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                                    No records found. Click the add button above to create one.
                                </td>
                            </tr>
                        ) : (
                            filteredItems.map((row) => (
                                <tr
                                    key={row.id}
                                    onClick={() => setViewingRecord(row)}
                                    style={{ borderBottom: '1px solid var(--border-color, #F1F5F9)', cursor: 'pointer' }}
                                >
                                    <td style={{ padding: '0.75rem 1rem', fontWeight: 750, color: isIncome ? '#10B981' : '#EF4444' }}>
                                        {row.name}
                                    </td>
                                    <AccountingDescriptionCell name={row.name} description={row.description} onOpen={setViewingDesc} />
                                    <td style={{ padding: '0.75rem 1rem' }}>{formatDateDisplay(row.date)}</td>
                                    <td style={{ padding: '0.75rem 1rem' }}>{formatTimeDisplay(row.time, row.date)}</td>
                                    {isFixed && (
                                        <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                                            {row.schedule || 'Monthly'}
                                        </td>
                                    )}
                                    <td style={{ padding: '0.75rem 1rem', fontWeight: 800, color: isIncome ? '#059669' : '#DC2626' }}>
                                        {formatBookEntryAmount(row.amount, currencySymbol)}
                                    </td>
                                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                                            <button
                                                type="button"
                                                aria-label={`View ${row.name}`}
                                                onClick={() => setViewingRecord(row)}
                                                style={{ border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#334155', borderRadius: '8px', padding: '0.35rem', cursor: 'pointer', display: 'inline-flex' }}
                                            >
                                                <Eye size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Edit ${row.name}`}
                                                onClick={() => {
                                                    setEditingId(row.id);
                                                    setForm({
                                                        ...blankForm,
                                                        ...row,
                                                        amount: String(row.amount ?? ''),
                                                        date: formatAPIDate(row.date),
                                                    });
                                                }}
                                                style={{ border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#1B6B3A', borderRadius: '8px', padding: '0.35rem', cursor: 'pointer', display: 'inline-flex' }}
                                            >
                                                <Pencil size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Delete ${row.name}`}
                                                onClick={() => handleDelete(row)}
                                                style={{ border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', borderRadius: '8px', padding: '0.35rem', cursor: 'pointer', display: 'inline-flex' }}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {showModal &&
                createPortal(
                    <div
                        role="presentation"
                        onClick={() => !isSaving && closeForm()}
                        style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', zIndex: 10000 }}
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={modalTitleMap[mode]}
                            onClick={(e) => e.stopPropagation()}
                            style={{ background: 'var(--card-bg, #FFFFFF)', color: 'var(--text-main, #0F172A)', borderRadius: '20px', border: '1px solid var(--border-color, #E2E8F0)', width: '100%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', padding: '1.4rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 850 }}>{modalTitleMap[mode]}</h3>
                                <button type="button" aria-label="Close modal" onClick={closeForm} style={{ border: 'none', background: 'var(--bg-color, #F1F5F9)', borderRadius: '10px', padding: '0.4rem', cursor: 'pointer', display: 'flex' }}>
                                    <X size={18} />
                                </button>
                            </div>

                            {errorMsg && (
                                <div role="alert" style={{ padding: '0.6rem 0.8rem', marginBottom: '0.85rem', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', fontSize: '0.78rem', fontWeight: 700 }}>
                                    {errorMsg}
                                </div>
                            )}

                            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                        {isIncome ? 'Source Name *' : 'Expense Name *'}
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder={isIncome ? 'e.g. Monthly Salary, Bonus' : 'e.g. House Rent, Internet Bill'}
                                        value={form.name}
                                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                                        style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                        Description
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Optional details..."
                                        value={form.description}
                                        onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                                        style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                                    />
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: isFixed ? '1fr 1fr' : '1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                            Amount ({currencySymbol}) *
                                        </label>
                                        <input
                                            type="number"
                                            min="0.01"
                                            step="any"
                                            required
                                            placeholder="0.00"
                                            value={form.amount}
                                            onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                    {isFixed && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                                Schedule
                                            </label>
                                            <select
                                                value={form.schedule}
                                                onChange={(e) => setForm((p) => ({ ...p, schedule: e.target.value }))}
                                                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                                            >
                                                {SCHEDULES.map((s) => (
                                                    <option key={s} value={s}>{s}</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                            Category
                                        </label>
                                        <select
                                            value={form.category}
                                            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                                        >
                                            {(isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                                                <option key={c} value={c}>{c}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                            Associated Wallet
                                        </label>
                                        <select
                                            value={form.walletId}
                                            onChange={(e) => setForm((p) => ({ ...p, walletId: e.target.value }))}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                                        >
                                            <option value="">No Wallet</option>
                                            {wallets.map((w) => (
                                                <option key={w.id} value={w.id}>
                                                    {w.name} ({formatBookEntryAmount(w.current_amount ?? w.balance, currencySymbol)})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                            Date
                                        </label>
                                        <input
                                            type="date"
                                            value={form.date}
                                            onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                            Time
                                        </label>
                                        <input
                                            type="time"
                                            value={form.time}
                                            onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.35rem' }}>
                                    <button type="button" onClick={closeForm} style={{ padding: '0.6rem 1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 750, cursor: 'pointer' }}>
                                        Cancel
                                    </button>
                                    <button type="submit" disabled={isSaving} style={{ padding: '0.6rem 1.25rem', borderRadius: '10px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 800, cursor: isSaving ? 'wait' : 'pointer' }}>
                                        {isSaving ? 'Saving...' : editingId !== null ? 'Update' : 'Save'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}

            {viewingDesc && (
                <AccountingDescriptionDialog {...viewingDesc} onClose={() => setViewingDesc(null)} />
            )}

            {viewingRecord && (
                <IncomeDetailsDialog
                    record={viewingRecord}
                    dateLabel={formatDateDisplay(viewingRecord.date)}
                    timeLabel={formatTimeDisplay(viewingRecord.time, viewingRecord.date)}
                    currencySymbol={currencySymbol}
                    amountLabel={`${formatBookEntryAmount(viewingRecord.amount, currencySymbol)}`}
                    onEdit={(rec) => {
                        setViewingRecord(null);
                        setEditingId(rec.id);
                        setForm({
                            ...blankForm,
                            ...rec,
                            amount: String(rec.amount ?? ''),
                            date: formatAPIDate(rec.date),
                        });
                    }}
                    onDelete={(id) => {
                        setViewingRecord(null);
                        const target = items.find((x) => x.id === id);
                        if (target) handleDelete(target);
                    }}
                    onClose={() => setViewingRecord(null)}
                />
            )}
        </div>
    );
};

export default function ScopedSourceEntriesTabPanel(props) {
    const { user, isSwitchingAccount } = useAuth();
    if (isSwitchingAccount) return null;
    const uid = user?.id ?? user?._id ?? user?.email ?? 'guest';
    return <SourceEntriesTabPanel key={STORAGE_KEYS[props.mode](uid)} {...props} uid={uid} />;
}
