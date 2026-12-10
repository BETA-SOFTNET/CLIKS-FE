import React, { useState, useEffect, useMemo, useRef } from 'react';
import { DollarSign, IndianRupee, Trash2, Pencil, Briefcase, Plus, Search, Filter, X, ArrowUpDown, ChevronDown, SortAsc, SortDesc, TrendingUp, TrendingDown, PieChart, ShieldCheck, Bell, Home, Heart, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context';
import { transactionsService, homeService, financePlusService, investmentsService, accountsService, incomeService, expensesService } from '../../services';
import { findMatchingBookRecord, normalizeEntryDate } from '../../lib/bookEntry';
import { bookEntriesQuery } from '../../hooks/useBookEntries';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

import BudgetPlanner from './components/BudgetPlanner';
import BillsReminders from './components/BillsReminders';
import FinancialGoals from './components/FinancialGoals';
import SalaryManager from './components/SalaryManager';
import PropertyManager from './components/PropertyManager';
import PensionManager from './components/PensionManager';
import InvestmentPortfolio from './components/InvestmentPortfolio';
import { plannedPaymentsService } from '../../services';
import FinanceAnalytics from './components/FinanceAnalytics';
import FinanceReports from './components/FinanceReports';
import FinanceSettings from './components/FinanceSettings';
import AccountingDescriptionCell, { AccountingDescriptionDialog, IncomeDetailsDialog } from './components/AccountingDescription';

/* ─── Storage keys scoped per user ────────────────────────────── */
const incomeKey = (uid) => `cliks_finance_income_v2_${uid}`;
const expensesKey = (uid) => `cliks_finance_expenses_${uid}`;
const additionalIncomeKey = (uid) => `cliks_finance_add_income_${uid}`;
const additionalExpensesKey = (uid) => `cliks_finance_add_expenses_${uid}`;

/* ─── Shared input style ─────────────────────────────────────── */
const inp = {
    width: '100%',
    padding: '0.589rem 0.793rem',
    borderRadius: '10px',
    border: '1px solid #E2E8F0',
    fontSize: '0.793rem',
    fontWeight: 500,
    color: '#1E293B',
    background: '#f8fafc',
    outline: 'none',
    boxSizing: 'border-box',
};
const lbl = {
    display: 'block',
    fontSize: '0.68rem',
    fontWeight: 700,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    marginBottom: '0.317rem',
};
const saveBtn = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.453rem',
    padding: '0.589rem 1.359rem',
    background: 'var(--primary-gradient)',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    fontWeight: 700,
    fontSize: '0.793rem',
    cursor: 'pointer',
    boxShadow: '0 3px 10px rgba(27,107,58,0.22)',
};

const BLANK_INCOME = {
    name: '',
    description: '',
    date: '',
    time: '',
    schedule: 'Monthly',
    amount: '',
    category: 'Other',
    walletId: ''
};
const BLANK_EXPENSE = {
    name: '',
    description: '',
    date: '',
    time: '',
    schedule: 'Monthly',
    amount: '',
    category: 'Other',
    walletId: ''
};

const getOrdinal = (d) => {
    const day = parseInt(d);
    if (isNaN(day)) return "";
    if (day > 3 && day < 21) return 'th';
    switch (day % 10) {
        case 1: return "st";
        case 2: return "nd";
        case 3: return "rd";
        default: return "th";
    }
};

const mapCategory = (name) => {
    const n = name.toLowerCase();
    if (n.includes('salary') || n.includes('dividend') || n.includes('interest')) return 'Income';
    if (n.includes('rent') || n.includes('lease')) return 'Rent';
    if (n.includes('loan') || n.includes('debt') || n.includes('emi')) return 'Debt & Loan';
    if (n.includes('tax') || n.includes('gst')) return 'Tax';
    if (n.includes('invest') || n.includes('stock') || n.includes('mutual')) return 'Investment';
    return 'Other';
};

const formatAPIDate = (dStr) => {
    try {
        if (!dStr) return new Date().toISOString().split('T')[0];
        if (dStr.includes('T')) return dStr.split('T')[0];
        if (dStr.includes('-')) return dStr.trim(); // YYYY-MM-DD
        const parts = dStr.trim().split(' ');
        if (parts.length !== 3) return new Date().toISOString().split('T')[0];
        const [d, m, y] = parts;
        const monthMap = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
        const date = new Date(y, monthMap[m], d);
        return isNaN(date.getTime()) ? new Date().toISOString().split('T')[0] : date.toISOString().split('T')[0];
    } catch { return new Date().toISOString().split('T')[0]; }
};

const formatDateDisplay = (dateVal) => {
    if (!dateVal) return '—';
    try {
        let str = String(dateVal).trim();
        if (str.includes('T')) {
            str = str.split('T')[0];
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            const [y, m, d] = str.split('-');
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const mo = months[parseInt(m, 10) - 1] || m;
            return `${d} ${mo} ${y}`;
        }
        return str || '—';
    } catch {
        return String(dateVal) || '—';
    }
};

const formatTimeDisplay = (timeVal, dateVal) => {
    if (timeVal && String(timeVal).trim()) {
        const tStr = String(timeVal).trim();
        if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(tStr)) {
            const [hh, mm] = tStr.split(':');
            let h = parseInt(hh, 10);
            const ampm = h >= 12 ? 'PM' : 'AM';
            h = h % 12 || 12;
            const hStr = h < 10 ? `0${h}` : `${h}`;
            return `${hStr}:${mm} ${ampm}`;
        }
        return tStr;
    }
    if (dateVal && String(dateVal).includes('T')) {
        try {
            const d = new Date(dateVal);
            if (!isNaN(d.getTime())) {
                return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
            }
        } catch { }
    }
    return '—';
};

const Accounting = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const uid = user?.id ?? user?.email ?? 'guest';

    // ── Queries ─────────────────────────────────────────────────────────────

    const { data: dashboardData } = useQuery({ queryKey: ['finance-dashboard-enhanced'], queryFn: () => homeService.getHomeStats(), enabled: !!uid && uid !== 'guest' });
    const { data: executiveGoals = [] } = useQuery({ queryKey: ['finance-goals'], queryFn: financePlusService.getGoals, enabled: !!uid && uid !== 'guest' });
    const { data: salaryRecords = [] } = useQuery({ queryKey: ['salary-records'], queryFn: financePlusService.getSalaryRecords, enabled: !!uid && uid !== 'guest' });
    const { data: properties = [] } = useQuery({ queryKey: ['property-records'], queryFn: financePlusService.getPropertyRecords, enabled: !!uid && uid !== 'guest' });
    const { data: pensionRecords = [] } = useQuery({ queryKey: ['pension-records'], queryFn: financePlusService.getPensionRecords, enabled: !!uid && uid !== 'guest' });
    const { data: notifications = [] } = useQuery({ queryKey: ['finance-notifications'], queryFn: financePlusService.getNotifications, enabled: !!uid && uid !== 'guest' });
    const { data: dbTransactions } = useQuery({ queryKey: ['transactions'], queryFn: () => transactionsService.getTransactions(), enabled: !!uid && uid !== 'guest' });
    const { data: bookExpenseEntries = [] } = useQuery({ ...bookEntriesQuery('expense'), enabled: !!uid && uid !== 'guest' });
    const { data: plannedPayments = [], isLoading: isPlannedLoading } = useQuery({
        queryKey: ['planned-payments'],
        queryFn: async () => {
            const res = await plannedPaymentsService.getPayments();
            return Array.isArray(res) ? res : (res?.data || []);
        },
        enabled: !!uid && uid !== 'guest'
    });

    // ── Mutations ───────────────────────────────────────────────────────────

    const goalCreateMutation = useMutation({ mutationFn: (data) => financePlusService.createGoal(data), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-goals'] }) });
    const goalUpdateMutation = useMutation({ mutationFn: ({ id, data }) => financePlusService.updateGoal(id, data), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-goals'] }) });
    const goalDeleteMutation = useMutation({ mutationFn: (id) => financePlusService.deleteGoal(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-goals'] }) });

    const salaryMutation = useMutation({ mutationFn: (data) => financePlusService.createSalaryRecord(data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['salary-records'] }); queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }); queryClient.invalidateQueries({ queryKey: ['transactions'] }); } });
    const propertyMutation = useMutation({ mutationFn: (data) => financePlusService.createProperty(data), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['property-records'] }) });
    const rentMutation = useMutation({ mutationFn: ({ id, ...data }) => financePlusService.recordRent(id, data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['property-records'] }); queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }); queryClient.invalidateQueries({ queryKey: ['transactions'] }); } });
    const pensionMutation = useMutation({ mutationFn: (data) => financePlusService.recordPension(data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pension-records'] }); queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }); queryClient.invalidateQueries({ queryKey: ['transactions'] }); } });

    const refreshInvestments = () => {
        queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
        queryClient.invalidateQueries({ queryKey: ['investments'] });
        queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
    };
    const investmentCreateMutation = useMutation({ mutationFn: (data) => investmentsService.createInvestment(data), onSuccess: refreshInvestments });
    const investmentDeleteMutation = useMutation({ mutationFn: (id) => investmentsService.deleteInvestment(id), onSuccess: refreshInvestments });

    const accountUpdateMutation = useMutation({ mutationFn: ({ id, data }) => accountsService.updateAccount(id, data), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] }); queryClient.invalidateQueries({ queryKey: ['transactions'] }); } });

    const budgetKey = (uid) => `cliks_finance_budget_${uid}`;
    const [budget, setBudget] = useState(() => {
        try {
            const saved = localStorage.getItem(`cliks_finance_budget_${uid}`);
            if (saved !== null && saved !== undefined && saved !== '') {
                const num = parseFloat(saved);
                if (!isNaN(num) && num >= 0) return num;
            }
        } catch { }
        return null;
    });

    const budgetMutation = useMutation({
        mutationFn: (val) => financePlusService.updateSettings({ global_budget: val }),
        onSuccess: (_, savedVal) => {
            setBudget(savedVal);
            try {
                localStorage.setItem(budgetKey(uid), String(savedVal));
            } catch { }
            queryClient.setQueryData(['finance-dashboard-enhanced'], (old) => (
                old && typeof old === 'object' ? { ...old, globalBudget: savedVal } : old
            ));
            queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
        },
    });

    const [isSynced, setIsSynced] = useState(false);

    // Data states for legacy/local sync
    const [incomeSources, setIncomeSources] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [additionalIncomeSources, setAdditionalIncomeSources] = useState([]);
    const [additionalExpenses, setAdditionalExpenses] = useState([]);

    /* ─── NEW EXTENDED STATE & HELPERS ───────────────────────── */
    const [wallets, setWallets] = useState([]);

    useEffect(() => {
        if (dashboardData) {
            if (dashboardData.accounts) setWallets(dashboardData.accounts);
            if (dashboardData.globalBudget !== undefined && dashboardData.globalBudget !== null) {
                const apiBudget = Number(dashboardData.globalBudget);
                if (!isNaN(apiBudget) && apiBudget >= 0) {
                    setBudget(apiBudget);
                    try {
                        localStorage.setItem(budgetKey(uid), String(apiBudget));
                    } catch { }
                }
            }
        }
    }, [dashboardData, uid]);

    const handleUpdateBudget = async (value) => {
        const parsed = parseFloat(value);
        if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error('Please enter a valid non-negative budget amount.');
        }
        return await budgetMutation.mutateAsync(parsed);
    };

    const settingsKey = (uid) => `cliks_finance_settings_${uid}`;
    const [settings, setSettings] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem(settingsKey(uid))) || {
                currency: 'INR',
                dateFormat: 'DD MMM YYYY',
                theme: 'Default Slate',
                exportFormat: 'CSV'
            };
        } catch {
            return {
                currency: 'INR',
                dateFormat: 'DD MMM YYYY',
                theme: 'Default Slate',
                exportFormat: 'CSV'
            };
        }
    });

    const handleUpdateSettings = (newSettings) => {
        setSettings(newSettings);
        localStorage.setItem(settingsKey(uid), JSON.stringify(newSettings));
    };

    const currencySymbols = { INR: '₹', USD: '$', EUR: '€', GBP: '₹' };
    const currencySymbol = currencySymbols[settings.currency] || '₹';

    const billsKey = (uid) => `cliks_finance_bills_${uid}`;
    const [bills, setBills] = useState(() => {
        try { return JSON.parse(localStorage.getItem(billsKey(uid))) || []; }
        catch { return []; }
    });
    const handleUpdateBills = (updated) => {
        setBills(updated);
        localStorage.setItem(billsKey(uid), JSON.stringify(updated));
    };

    // Wallet adjustment helpers (Local Rollbacks / Optimistic UI can be added here if needed)
    const adjustWalletBalance = (walletId, amount, isIncome) => {
        // Now handled by backend automation
        queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
    };

    const handleUpdateWalletOnEdit = (oldWalletId, oldAmount, newWalletId, newAmount, isIncome) => {
        // Now handled by backend automation
        queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
    };

    const handleUpdateWalletOnDelete = (walletId, amount, isIncome) => {
        // Now handled by backend automation
        queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
    };

    // Form states
    const [newIncome, setNewIncome] = useState(BLANK_INCOME);
    const [editingIncomeId, setEditingIncomeId] = useState(null);

    const [newAdditionalIncome, setNewAdditionalIncome] = useState(BLANK_INCOME);
    const [editingAdditionalIncomeId, setEditingAdditionalIncomeId] = useState(null);

    const [expense, setExpense] = useState(BLANK_EXPENSE);
    const [editingId, setEditingId] = useState(null);

    const [additionalExpense, setAdditionalExpense] = useState(BLANK_EXPENSE);
    const [editingAdditionalId, setEditingAdditionalId] = useState(null);

    const [saved, setSaved] = useState(false);
    const [showIncomeForm, setShowIncomeForm] = useState(false);
    const [showExpenseForm, setShowExpenseForm] = useState(false);
    const [showAddIncomeForm, setShowAddIncomeForm] = useState(false);
    const [showAddExpenseForm, setShowAddExpenseForm] = useState(false);

    // Search and Sort State
    const [incomeSearch, setIncomeSearch] = useState('');
    const [incomeSort, setIncomeSort] = useState('newest');
    const [incomeSortRef] = [useRef(null)];

    const [expenseSearch, setExpenseSearch] = useState('');
    const [expenseSort, setExpenseSort] = useState('newest');
    const [expenseSortRef] = [useRef(null)];

    const [addIncomeSearch, setAddIncomeSearch] = useState('');
    const [addIncomeSort, setAddIncomeSort] = useState('newest');
    const [addIncomeSortRef] = [useRef(null)];

    const [addExpenseSearch, setAddExpenseSearch] = useState('');
    const [addExpenseSort, setAddExpenseSort] = useState('newest');
    const [addExpenseSortRef] = [useRef(null)];

    // Filter states
    const [selectedDescription, setSelectedDescription] = useState(null);
    const [selectedIncomeRecord, setSelectedIncomeRecord] = useState(null);
    const [incomeFilters, setIncomeFilters] = useState({ name: { search: '', sort: '' }, description: { search: '', sort: '' }, amount: { search: '', sort: '' }, date: { search: '', sort: '' } });
    const [expenseFilters, setExpenseFilters] = useState({ name: { search: '', sort: '' }, description: { search: '', sort: '' }, amount: { search: '', sort: '' }, date: { search: '', sort: '' } });
    const [addIncomeFilters, setAddIncomeFilters] = useState({ name: { search: '', sort: '' }, description: { search: '', sort: '' }, amount: { search: '', sort: '' }, date: { search: '', sort: '' } });
    const [addExpenseFilters, setAddExpenseFilters] = useState({ name: { search: '', sort: '' }, description: { search: '', sort: '' }, amount: { search: '', sort: '' }, date: { search: '', sort: '' } });

    const [activeFilter, setActiveFilter] = useState({ type: null, column: null });
    const filterDropdownRef = useRef(null);



    // Filter Logic
    const filteredIncome = useMemo(() => {
        let result = [...incomeSources];
        if (incomeSearch) {
            const q = incomeSearch.toLowerCase();
            result = result.filter(i =>
                (i.name || '').toLowerCase().includes(q) ||
                (i.description || '').toLowerCase().includes(q) ||
                (i.schedule || '').toLowerCase().includes(q) ||
                (i.amount || '').toString().toLowerCase().includes(q)
            );
        }
        Object.keys(incomeFilters).forEach(key => { if (incomeFilters[key].search) result = result.filter(item => String(item[key] || '').toLowerCase().includes(incomeFilters[key].search.toLowerCase())); });
        const activeSort = Object.keys(incomeFilters).find(k => incomeFilters[k].sort);
        if (activeSort) {
            const dir = incomeFilters[activeSort].sort;
            result.sort((a, b) => {
                let vA = a[activeSort], vB = b[activeSort];
                if (activeSort === 'amount') return dir === 'asc' ? vA - vB : vB - vA;
                return dir === 'asc' ? String(vA).localeCompare(String(vB)) : String(vB).localeCompare(String(vA));
            });
        }
        return result;
    }, [incomeSources, incomeSearch, incomeFilters]);

    const filteredExpenses = useMemo(() => {
        let result = [...expenses];
        if (expenseSearch) {
            const q = expenseSearch.toLowerCase();
            result = result.filter(e =>
                (e.name || '').toLowerCase().includes(q) ||
                (e.description || '').toLowerCase().includes(q) ||
                (e.schedule || '').toLowerCase().includes(q) ||
                (e.amount || '').toString().toLowerCase().includes(q)
            );
        }
        Object.keys(expenseFilters).forEach(key => { if (expenseFilters[key].search) result = result.filter(item => String(item[key] || '').toLowerCase().includes(expenseFilters[key].search.toLowerCase())); });
        return result;
    }, [expenses, expenseSearch, expenseFilters]);

    const filteredAdditionalIncome = useMemo(() => {
        let result = [...additionalIncomeSources];
        if (addIncomeSearch) {
            const q = addIncomeSearch.toLowerCase();
            result = result.filter(i =>
                (i.name || '').toLowerCase().includes(q) ||
                (i.description || '').toLowerCase().includes(q) ||
                (i.schedule || '').toLowerCase().includes(q) ||
                (i.amount || '').toString().toLowerCase().includes(q)
            );
        }
        Object.keys(addIncomeFilters).forEach(key => { if (addIncomeFilters[key].search) result = result.filter(item => String(item[key] || '').toLowerCase().includes(addIncomeFilters[key].search.toLowerCase())); });
        return result;
    }, [additionalIncomeSources, addIncomeSearch, addIncomeFilters]);

    const filteredAdditionalExpenses = useMemo(() => {
        let result = [...additionalExpenses];
        if (addExpenseSearch) {
            const q = addExpenseSearch.toLowerCase();
            result = result.filter(e =>
                (e.name || '').toLowerCase().includes(q) ||
                (e.description || '').toLowerCase().includes(q) ||
                (e.schedule || '').toLowerCase().includes(q) ||
                (e.amount || '').toString().toLowerCase().includes(q)
            );
        }
        Object.keys(addExpenseFilters).forEach(key => { if (addExpenseFilters[key].search) result = result.filter(item => String(item[key] || '').toLowerCase().includes(addExpenseFilters[key].search.toLowerCase())); });
        return result;
    }, [additionalExpenses, addExpenseSearch, addExpenseFilters]);

    // Persist local storage only if guest
    useEffect(() => { localStorage.setItem(incomeKey(uid), JSON.stringify(incomeSources)); }, [incomeSources, uid]);
    useEffect(() => { localStorage.setItem(expensesKey(uid), JSON.stringify(expenses)); }, [expenses, uid]);
    useEffect(() => { localStorage.setItem(additionalIncomeKey(uid), JSON.stringify(additionalIncomeSources)); }, [additionalIncomeSources, uid]);
    useEffect(() => { localStorage.setItem(additionalExpensesKey(uid), JSON.stringify(additionalExpenses)); }, [additionalExpenses, uid]);

    // Auto-sync local storage items that do not have a transactionId (e.g. historical data)
    useEffect(() => {
        if (!uid || uid === 'guest') {
            setIsSynced(true);
            return;
        }

        let needsUpdate = false;

        const syncItems = async () => {
            const updatedIncome = [...incomeSources];
            for (let i = 0; i < updatedIncome.length; i++) {
                const entry = updatedIncome[i];
                if (!entry.transactionId && entry.name && entry.amount) {
                    try {
                        const data = {
                            type: 'income',
                            title: entry.name,
                            name: entry.name,
                            description: entry.description || '',
                            category: mapCategory(entry.name),
                            amount: entry.amount,
                            date: formatAPIDate(entry.date),
                            time: entry.time || '',
                            schedule: entry.schedule || 'Monthly',
                            notes: entry.schedule || 'Monthly',
                            status: 'Completed'
                        };
                        const res = await transactionsService.createTransaction(data);
                        entry.transactionId = res?.id || res?.data?.id;
                        needsUpdate = true;
                    } catch (err) { console.error('Auto-sync error:', err); }
                }
            }

            const updatedExpenses = [...expenses];
            for (let i = 0; i < updatedExpenses.length; i++) {
                const entry = updatedExpenses[i];
                if (!entry.transactionId && entry.name && entry.amount) {
                    try {
                        const data = {
                            type: 'expense',
                            title: entry.name,
                            name: entry.name,
                            description: entry.description || '',
                            category: mapCategory(entry.name),
                            amount: entry.amount,
                            date: formatAPIDate(entry.date),
                            time: entry.time || '',
                            schedule: entry.schedule || 'Monthly',
                            notes: entry.schedule || 'Monthly',
                            status: 'Completed'
                        };
                        const res = await transactionsService.createTransaction(data);
                        entry.transactionId = res?.id || res?.data?.id;
                        needsUpdate = true;
                    } catch (err) { console.error('Auto-sync error:', err); }
                }
            }

            const updatedAddIncome = [...additionalIncomeSources];
            for (let i = 0; i < updatedAddIncome.length; i++) {
                const entry = updatedAddIncome[i];
                if (!entry.transactionId && entry.name && entry.amount) {
                    try {
                        const data = {
                            type: 'income',
                            title: `[Add] ${entry.name}`,
                            name: `[Add] ${entry.name}`,
                            description: entry.description || '',
                            category: mapCategory(entry.name),
                            amount: entry.amount,
                            date: formatAPIDate(entry.date),
                            time: entry.time || '',
                            schedule: entry.schedule || 'Monthly',
                            notes: entry.schedule || 'Monthly',
                            status: 'Completed'
                        };
                        const res = await transactionsService.createTransaction(data);
                        entry.transactionId = res?.id || res?.data?.id;
                        needsUpdate = true;
                    } catch (err) { console.error('Auto-sync error:', err); }
                }
            }

            const updatedAddExpenses = [...additionalExpenses];
            for (let i = 0; i < updatedAddExpenses.length; i++) {
                const entry = updatedAddExpenses[i];
                if (!entry.transactionId && entry.name && entry.amount) {
                    try {
                        const data = {
                            type: 'expense',
                            title: `[Add] ${entry.name}`,
                            name: `[Add] ${entry.name}`,
                            description: entry.description || '',
                            category: mapCategory(entry.name),
                            amount: entry.amount,
                            date: formatAPIDate(entry.date),
                            time: entry.time || '',
                            schedule: entry.schedule || 'Monthly',
                            notes: entry.schedule || 'Monthly',
                            status: 'Completed'
                        };
                        const res = await transactionsService.createTransaction(data);
                        entry.transactionId = res?.id || res?.data?.id;
                        needsUpdate = true;
                    } catch (err) { console.error('Auto-sync error:', err); }
                }
            }

            if (needsUpdate) {
                setIncomeSources(updatedIncome);
                setExpenses(updatedExpenses);
                setAdditionalIncomeSources(updatedAddIncome);
                setAdditionalExpenses(updatedAddExpenses);
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
            }
            setIsSynced(true);
        };

        syncItems();
    }, [uid]);

    // Sync React states with query data once auto-sync is done
    useEffect(() => {
        if (!isSynced || !uid || uid === 'guest' || !Array.isArray(dbTransactions)) return;

        const mapTransactionToEntry = (tx) => {
            const isAdd = tx.title ? tx.title.startsWith('[Add] ') : false;
            let name = tx.name || tx.incomeName || tx.expenseName || tx.sourceName || tx.title || '';
            if (name.startsWith('[Add] ')) {
                name = name.slice(6);
            }
            let description = tx.description || tx.desc || '';
            // Only clear description if it's identical to the name and no explicit name property was present.
            if (description === name && !tx.name && !tx.incomeName && !tx.expenseName && !tx.sourceName) {
                description = '';
            }
            return {
                id: tx.id,
                transactionId: tx.id,
                name: name,
                description: description,
                amount: parseFloat(tx.amount) || 0,
                date: tx.date || (tx.created_at ? tx.created_at.split('T')[0] : ''),
                time: tx.time || tx.scheduledTime || (tx.created_at && tx.created_at.includes('T') ? tx.created_at.split('T')[1].slice(0, 5) : ''),
                schedule: tx.schedule || (tx.notes && !tx.notes.startsWith('wallet-') ? tx.notes : 'Monthly'),
                category: tx.category || 'Other',
                walletId: tx.notes && tx.notes.startsWith('wallet-') ? tx.notes : '',
            };
        };

        const areEntryArraysEqual = (prev, next) => {
            if (prev === next) return true;
            if (!Array.isArray(prev) || !Array.isArray(next) || prev.length !== next.length) return false;
            return JSON.stringify(prev) === JSON.stringify(next);
        };

        const syncedIncome = dbTransactions
            .filter(tx => (tx.type || '').toLowerCase() === 'income' && !(tx.title || '').startsWith('[Add] ') && !(tx.name || '').startsWith('[Add] '))
            .map(mapTransactionToEntry);

        const syncedExpenses = dbTransactions
            .filter(tx => (tx.type || '').toLowerCase() === 'expense' && !(tx.title || '').startsWith('[Add] ') && !(tx.name || '').startsWith('[Add] '))
            .map(mapTransactionToEntry);

        const syncedAddIncome = dbTransactions
            .filter(tx => (tx.type || '').toLowerCase() === 'income' && ((tx.title || '').startsWith('[Add] ') || (tx.name || '').startsWith('[Add] ')))
            .map(mapTransactionToEntry);

        const syncedAddExpenses = dbTransactions
            .filter(tx => (tx.type || '').toLowerCase() === 'expense' && ((tx.title || '').startsWith('[Add] ') || (tx.name || '').startsWith('[Add] ')))
            .map(mapTransactionToEntry);

        setIncomeSources(prev => (areEntryArraysEqual(prev, syncedIncome) ? prev : syncedIncome));
        setExpenses(prev => (areEntryArraysEqual(prev, syncedExpenses) ? prev : syncedExpenses));
        setAdditionalIncomeSources(prev => (areEntryArraysEqual(prev, syncedAddIncome) ? prev : syncedAddIncome));
        setAdditionalExpenses(prev => (areEntryArraysEqual(prev, syncedAddExpenses) ? prev : syncedAddExpenses));
    }, [dbTransactions, isSynced, uid]);

    // Derived
    const fixedSourceIncome = incomeSources.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);
    const additionalSourceIncome = additionalIncomeSources.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);
    const monthlyIncome = fixedSourceIncome + additionalSourceIncome;

    const fixedExpenses = expenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
    const dailyExpenses = additionalExpenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);

    const remaining = monthlyIncome - (fixedExpenses + dailyExpenses);

    const currentMonthExpenses = useMemo(() => {
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonthIdx = today.getMonth(); // 0-11
        const currentMonthPrefix = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;

        const allExpenses = [...expenses, ...additionalExpenses];
        const isCurrentMonthDate = (rawDate) => {
            if (!rawDate) return true;
            const normalized = normalizeEntryDate(rawDate);
            if (normalized && normalized.startsWith(currentMonthPrefix)) return true;
            const dateStr = String(rawDate).trim();
            if (dateStr.includes('-')) {
                const parts = dateStr.split('-');
                if (parts[0].length === 4) {
                    return parseInt(parts[0], 10) === currentYear && parseInt(parts[1], 10) === (currentMonthIdx + 1);
                }
                if (parts[2] && parts[2].length === 4) {
                    return parseInt(parts[2], 10) === currentYear && parseInt(parts[1], 10) === (currentMonthIdx + 1);
                }
            } else if (dateStr.includes('/')) {
                const parts = dateStr.split('/');
                if (parts[0].length === 4) {
                    return parseInt(parts[0], 10) === currentYear && parseInt(parts[1], 10) === (currentMonthIdx + 1);
                }
                if (parts[2] && parts[2].length === 4) {
                    return parseInt(parts[2], 10) === currentYear && parseInt(parts[1], 10) === (currentMonthIdx + 1);
                }
            }
            const parsedDate = new Date(dateStr);
            return !isNaN(parsedDate.getTime()) && parsedDate.getFullYear() === currentYear && parsedDate.getMonth() === currentMonthIdx;
        };

        const txMonthlyTotal = allExpenses.reduce((sum, e) => (
            isCurrentMonthDate(e.date) ? sum + (parseFloat(e.amount) || 0) : sum
        ), 0);

        if (txMonthlyTotal > 0 || !Array.isArray(bookExpenseEntries) || bookExpenseEntries.length === 0) {
            return txMonthlyTotal;
        }
        return bookExpenseEntries.reduce((sum, e) => (
            isCurrentMonthDate(e.date) ? sum + (parseFloat(e.amount) || 0) : sum
        ), 0);
    }, [expenses, additionalExpenses, bookExpenseEntries]);

    const budgetRemaining = budget - currentMonthExpenses;

    const allTransactions = useMemo(() => {
        const list = [];
        incomeSources.forEach(i => list.push({ ...i, type: 'Income' }));
        expenses.forEach(e => list.push({ ...e, type: 'Expense' }));
        additionalIncomeSources.forEach(i => list.push({ ...i, type: 'Income' }));
        additionalExpenses.forEach(e => list.push({ ...e, type: 'Expense' }));
        return list;
    }, [incomeSources, expenses, additionalIncomeSources, additionalExpenses]);

    // Handlers
    // Handlers
    const handleAddIncomeSource = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (!newIncome.name.trim() || !newIncome.amount) return;
        let entry;
        const isEdit = Boolean(editingIncomeId);
        const oldEntry = isEdit ? incomeSources.find(i => i.id === editingIncomeId) : null;
        const now = new Date();
        const defaultDate = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const defaultTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

        if (editingIncomeId) {
            entry = {
                ...oldEntry,
                ...newIncome,
                amount: parseFloat(newIncome.amount) || 0
            };
            handleUpdateWalletOnEdit(oldEntry.walletId, oldEntry.amount, entry.walletId, entry.amount, true);
            setIncomeSources(prev => prev.map(i => i.id === editingIncomeId ? entry : i));
            setEditingIncomeId(null);
        } else {
            entry = {
                ...newIncome,
                id: Date.now(),
                date: newIncome.date || defaultDate,
                time: newIncome.time || defaultTime,
                amount: parseFloat(newIncome.amount) || 0
            };
            adjustWalletBalance(entry.walletId, entry.amount, true);
            setIncomeSources(prev => [...prev, entry]);
        }
        setNewIncome(BLANK_INCOME);

        try {
            const isoDate = formatAPIDate(entry.date);
            const category = entry.category || mapCategory(entry.name);
            const data = {
                type: 'income',
                title: entry.name,
                name: entry.name,
                description: entry.description || '',
                category,
                amount: entry.amount,
                date: isoDate,
                time: entry.time || '',
                schedule: entry.schedule || 'Monthly',
                notes: entry.walletId || entry.schedule || 'Monthly',
                status: 'Completed'
            };
            const incomePayload = {
                source: entry.name,
                title: entry.name,
                name: entry.name,
                description: entry.description || entry.name,
                amount: entry.amount,
                category,
                date: isoDate,
                payment_mode: 'Bank Transfer',
                payment_method: 'Bank Transfer',
                notes: entry.description || entry.schedule || '',
                recurring: true
            };
            let txId = entry.transactionId;
            if (txId) {
                await transactionsService.updateTransaction(txId, data);
            } else {
                const res = await transactionsService.createTransaction(data);
                txId = res?.id || res?.data?.id || null;
            }
            let incId = entry.incomeId;
            if (!incId && isEdit) {
                const existing = await incomeService.getIncome();
                const matched = findMatchingBookRecord(existing, { type: 'income', title: oldEntry?.name || entry.name, amount: oldEntry?.amount ?? entry.amount, date: oldEntry?.date ? formatAPIDate(oldEntry.date) : isoDate });
                incId = matched?.id ?? null;
            }
            if (incId) {
                await incomeService.updateIncome(incId, incomePayload);
            } else {
                const incRes = await incomeService.createIncome(incomePayload);
                incId = incRes?.id || incRes?.data?.id || null;
            }
            setIncomeSources(prev => prev.map(i => i.id === entry.id ? { ...i, transactionId: txId ?? i.transactionId, incomeId: incId ?? i.incomeId } : i));
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            queryClient.invalidateQueries({ queryKey: ['income'] });
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'income', amount: entry.amount } }));
            }
        } catch (err) {
            console.error(err);
            window.alert(err?.message || 'Failed to save income source.');
        }
    };

    const handleDeleteIncomeSource = async (id) => {
        const entry = incomeSources.find(i => i.id === id);
        if (entry) {
            handleUpdateWalletOnDelete(entry.walletId, entry.amount, true);
            try {
                if (entry.transactionId) {
                    await transactionsService.deleteTransaction(entry.transactionId);
                }
                let incId = entry.incomeId;
                if (!incId) {
                    const existing = await incomeService.getIncome();
                    const matched = findMatchingBookRecord(existing, { type: 'income', title: entry.name, amount: entry.amount, date: formatAPIDate(entry.date) });
                    incId = matched?.id ?? null;
                }
                if (incId) {
                    await incomeService.deleteIncome(incId);
                }
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
                queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
                queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
                queryClient.invalidateQueries({ queryKey: ['income'] });
                queryClient.invalidateQueries({ queryKey: ['accounts'] });
                queryClient.invalidateQueries({ queryKey: ['budgets'] });
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'income', action: 'delete' } }));
                }
            } catch (err) {
                console.error(err);
                window.alert(err?.message || 'Failed to delete income source.');
            }
        }
        setIncomeSources(prev => prev.filter(i => i.id !== id));
    };

    const handleEditIncomeSource = (i) => {
        setNewIncome({
            ...BLANK_INCOME,
            ...i
        });
        setEditingIncomeId(i.id);
        setShowIncomeForm(true);
    };

    const handleSaveExpense = async (ev) => {
        ev.preventDefault();
        if (!expense.name.trim() || !expense.amount) return;
        let entry;
        const isEdit = Boolean(editingId);
        const oldEntry = isEdit ? expenses.find(e => e.id === editingId) : null;
        const now = new Date();
        const defaultDate = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const defaultTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

        if (editingId) {
            entry = {
                ...oldEntry,
                ...expense,
                amount: parseFloat(expense.amount) || 0
            };
            handleUpdateWalletOnEdit(oldEntry.walletId, oldEntry.amount, entry.walletId, entry.amount, false);
            setExpenses(prev => prev.map(e => e.id === editingId ? entry : e));
            setEditingId(null);
        } else {
            entry = {
                ...expense,
                id: Date.now(),
                date: expense.date || defaultDate,
                time: expense.time || defaultTime,
                amount: parseFloat(expense.amount) || 0
            };
            adjustWalletBalance(entry.walletId, entry.amount, false);
            setExpenses(prev => [entry, ...prev]);
        }
        setExpense(BLANK_EXPENSE);

        try {
            const isoDate = formatAPIDate(entry.date);
            const category = entry.category || mapCategory(entry.name);
            const data = {
                type: 'expense',
                title: entry.name,
                name: entry.name,
                description: entry.description || '',
                category,
                amount: entry.amount,
                date: isoDate,
                time: entry.time || '',
                schedule: entry.schedule || 'Monthly',
                notes: entry.walletId || entry.schedule || 'Monthly',
                status: 'Completed'
            };
            const expensePayload = {
                description: entry.name,
                name: entry.name,
                title: entry.name,
                amount: entry.amount,
                category,
                date: isoDate,
                payment_mode: 'Bank Transfer',
                payment_method: 'Bank Transfer',
                notes: entry.description || entry.schedule || ''
            };
            let txId = entry.transactionId;
            if (txId) {
                await transactionsService.updateTransaction(txId, data);
            } else {
                const res = await transactionsService.createTransaction(data);
                txId = res?.id || res?.data?.id || null;
            }
            let expId = entry.expenseId;
            if (!expId && isEdit) {
                const existing = await expensesService.getExpenses();
                const matched = findMatchingBookRecord(existing, { type: 'expense', title: oldEntry?.name || entry.name, amount: oldEntry?.amount ?? entry.amount, date: oldEntry?.date ? formatAPIDate(oldEntry.date) : isoDate });
                expId = matched?.id ?? null;
            }
            if (expId) {
                await expensesService.updateExpense(expId, expensePayload);
            } else {
                const expRes = await expensesService.createExpense(expensePayload);
                expId = expRes?.id || expRes?.data?.id || null;
            }
            setExpenses(prev => prev.map(e => e.id === entry.id ? { ...e, transactionId: txId ?? e.transactionId, expenseId: expId ?? e.expenseId } : e));
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            queryClient.invalidateQueries({ queryKey: ['income'] });
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'expense', amount: entry.amount } }));
            }
        } catch (err) {
            console.error(err);
            window.alert(err?.message || 'Failed to save expense.');
        }
    };

    const handleDeleteExpense = async (id) => {
        const entry = expenses.find(e => e.id === id);
        if (entry) {
            handleUpdateWalletOnDelete(entry.walletId, entry.amount, false);
            try {
                if (entry.transactionId) {
                    await transactionsService.deleteTransaction(entry.transactionId);
                }
                let expId = entry.expenseId;
                if (!expId) {
                    const existing = await expensesService.getExpenses();
                    const matched = findMatchingBookRecord(existing, { type: 'expense', title: entry.name, amount: entry.amount, date: formatAPIDate(entry.date) });
                    expId = matched?.id ?? null;
                }
                if (expId) {
                    await expensesService.deleteExpense(expId);
                }
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
                queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
                queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
                queryClient.invalidateQueries({ queryKey: ['expenses'] });
                queryClient.invalidateQueries({ queryKey: ['accounts'] });
                queryClient.invalidateQueries({ queryKey: ['budgets'] });
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'expense', action: 'delete' } }));
                }
            } catch (err) {
                console.error(err);
                window.alert(err?.message || 'Failed to delete expense.');
            }
        }
        setExpenses(prev => prev.filter(e => e.id !== id));
    };

    const handleEditExpense = (e) => {
        setExpense({
            ...BLANK_EXPENSE,
            ...e
        });
        setEditingId(e.id);
        setShowExpenseForm(true);
    };

    const handleAddAddIncomeSource = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (!newAdditionalIncome.name.trim() || !newAdditionalIncome.amount) return;
        let entry;
        const isEdit = Boolean(editingAdditionalIncomeId);
        const oldEntry = isEdit ? additionalIncomeSources.find(i => i.id === editingAdditionalIncomeId) : null;
        const now = new Date();
        const defaultDate = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const defaultTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

        if (editingAdditionalIncomeId) {
            entry = {
                ...oldEntry,
                ...newAdditionalIncome,
                amount: parseFloat(newAdditionalIncome.amount) || 0
            };
            handleUpdateWalletOnEdit(oldEntry.walletId, oldEntry.amount, entry.walletId, entry.amount, true);
            setAdditionalIncomeSources(prev => prev.map(i => i.id === editingAdditionalIncomeId ? entry : i));
            setEditingAdditionalIncomeId(null);
        } else {
            entry = {
                ...newAdditionalIncome,
                id: Date.now(),
                date: newAdditionalIncome.date || defaultDate,
                time: newAdditionalIncome.time || defaultTime,
                amount: parseFloat(newAdditionalIncome.amount) || 0
            };
            adjustWalletBalance(entry.walletId, entry.amount, true);
            setAdditionalIncomeSources(prev => [...prev, entry]);
        }
        setNewAdditionalIncome(BLANK_INCOME);

        try {
            const isoDate = formatAPIDate(entry.date);
            const category = entry.category || mapCategory(entry.name);
            const data = {
                type: 'income',
                title: `[Add] ${entry.name}`,
                name: `[Add] ${entry.name}`,
                description: entry.description || '',
                category,
                amount: entry.amount,
                date: isoDate,
                time: entry.time || '',
                schedule: entry.schedule || 'Monthly',
                notes: entry.walletId || entry.schedule || 'Monthly',
                status: 'Completed'
            };
            const incomePayload = {
                source: entry.name,
                title: entry.name,
                name: entry.name,
                description: entry.description || entry.name,
                amount: entry.amount,
                category,
                date: isoDate,
                payment_mode: 'Bank Transfer',
                payment_method: 'Bank Transfer',
                notes: entry.description || entry.schedule || '',
                recurring: false
            };
            let txId = entry.transactionId;
            if (txId) {
                await transactionsService.updateTransaction(txId, data);
            } else {
                const res = await transactionsService.createTransaction(data);
                txId = res?.id || res?.data?.id || null;
            }
            let incId = entry.incomeId;
            if (!incId && isEdit) {
                const existing = await incomeService.getIncome();
                const matched = findMatchingBookRecord(existing, { type: 'income', title: oldEntry?.name || entry.name, amount: oldEntry?.amount ?? entry.amount, date: oldEntry?.date ? formatAPIDate(oldEntry.date) : isoDate });
                incId = matched?.id ?? null;
            }
            if (incId) {
                await incomeService.updateIncome(incId, incomePayload);
            } else {
                const incRes = await incomeService.createIncome(incomePayload);
                incId = incRes?.id || incRes?.data?.id || null;
            }
            setAdditionalIncomeSources(prev => prev.map(i => i.id === entry.id ? { ...i, transactionId: txId ?? i.transactionId, incomeId: incId ?? i.incomeId } : i));
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            queryClient.invalidateQueries({ queryKey: ['income'] });
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'income', amount: entry.amount } }));
            }
        } catch (err) {
            console.error(err);
            window.alert(err?.message || 'Failed to save additional income.');
        }
    };

    const handleDeleteAddIncomeSource = async (id) => {
        const entry = additionalIncomeSources.find(i => i.id === id);
        if (entry) {
            handleUpdateWalletOnDelete(entry.walletId, entry.amount, true);
            try {
                if (entry.transactionId) {
                    await transactionsService.deleteTransaction(entry.transactionId);
                }
                let incId = entry.incomeId;
                if (!incId) {
                    const existing = await incomeService.getIncome();
                    const matched = findMatchingBookRecord(existing, { type: 'income', title: entry.name, amount: entry.amount, date: formatAPIDate(entry.date) });
                    incId = matched?.id ?? null;
                }
                if (incId) {
                    await incomeService.deleteIncome(incId);
                }
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
                queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
                queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
                queryClient.invalidateQueries({ queryKey: ['income'] });
                queryClient.invalidateQueries({ queryKey: ['accounts'] });
                queryClient.invalidateQueries({ queryKey: ['budgets'] });
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'income', action: 'delete' } }));
                }
            } catch (err) {
                console.error(err);
                window.alert(err?.message || 'Failed to delete additional income.');
            }
        }
        setAdditionalIncomeSources(prev => prev.filter(i => i.id !== id));
    };

    const handleEditAddIncomeSource = (i) => {
        setNewAdditionalIncome({
            ...BLANK_INCOME,
            ...i
        });
        setEditingAdditionalIncomeId(i.id);
        setShowAddIncomeForm(true);
    };

    const handleSaveAddExpense = async (ev) => {
        ev.preventDefault();
        if (!additionalExpense.name.trim() || !additionalExpense.amount) return;
        let entry;
        const isEdit = Boolean(editingAdditionalId);
        const oldEntry = isEdit ? additionalExpenses.find(e => e.id === editingAdditionalId) : null;
        const now = new Date();
        const defaultDate = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const defaultTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

        if (editingAdditionalId) {
            entry = {
                ...oldEntry,
                ...additionalExpense,
                amount: parseFloat(additionalExpense.amount) || 0
            };
            handleUpdateWalletOnEdit(oldEntry.walletId, oldEntry.amount, entry.walletId, entry.amount, false);
            setAdditionalExpenses(prev => prev.map(e => e.id === editingAdditionalId ? entry : e));
            setEditingAdditionalId(null);
        } else {
            entry = {
                ...additionalExpense,
                id: Date.now(),
                date: additionalExpense.date || defaultDate,
                time: additionalExpense.time || defaultTime,
                amount: parseFloat(additionalExpense.amount) || 0
            };
            adjustWalletBalance(entry.walletId, entry.amount, false);
            setAdditionalExpenses(prev => [entry, ...prev]);
        }
        setAdditionalExpense(BLANK_EXPENSE);

        try {
            const isoDate = formatAPIDate(entry.date);
            const category = entry.category || mapCategory(entry.name);
            const data = {
                type: 'expense',
                title: `[Add] ${entry.name}`,
                name: `[Add] ${entry.name}`,
                description: entry.description || '',
                category,
                amount: entry.amount,
                date: isoDate,
                time: entry.time || '',
                schedule: entry.schedule || 'Monthly',
                notes: entry.walletId || entry.schedule || 'Monthly',
                status: 'Completed'
            };
            const expensePayload = {
                description: entry.name,
                name: entry.name,
                title: entry.name,
                amount: entry.amount,
                category,
                date: isoDate,
                payment_mode: 'Bank Transfer',
                payment_method: 'Bank Transfer',
                notes: entry.description || entry.schedule || ''
            };
            let txId = entry.transactionId;
            if (txId) {
                await transactionsService.updateTransaction(txId, data);
            } else {
                const res = await transactionsService.createTransaction(data);
                txId = res?.id || res?.data?.id || null;
            }
            let expId = entry.expenseId;
            if (!expId && isEdit) {
                const existing = await expensesService.getExpenses();
                const matched = findMatchingBookRecord(existing, { type: 'expense', title: oldEntry?.name || entry.name, amount: oldEntry?.amount ?? entry.amount, date: oldEntry?.date ? formatAPIDate(oldEntry.date) : isoDate });
                expId = matched?.id ?? null;
            }
            if (expId) {
                await expensesService.updateExpense(expId, expensePayload);
            } else {
                const expRes = await expensesService.createExpense(expensePayload);
                expId = expRes?.id || expRes?.data?.id || null;
            }
            setAdditionalExpenses(prev => prev.map(e => e.id === entry.id ? { ...e, transactionId: txId ?? e.transactionId, expenseId: expId ?? e.expenseId } : e));
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            queryClient.invalidateQueries({ queryKey: ['income'] });
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'expense', amount: entry.amount } }));
            }
        } catch (err) {
            console.error(err);
            window.alert(err?.message || 'Failed to save additional expense.');
        }
    };

    const handleDeleteAddExpense = async (id) => {
        const entry = additionalExpenses.find(e => e.id === id);
        if (entry) {
            handleUpdateWalletOnDelete(entry.walletId, entry.amount, false);
            try {
                if (entry.transactionId) {
                    await transactionsService.deleteTransaction(entry.transactionId);
                }
                let expId = entry.expenseId;
                if (!expId) {
                    const existing = await expensesService.getExpenses();
                    const matched = findMatchingBookRecord(existing, { type: 'expense', title: entry.name, amount: entry.amount, date: formatAPIDate(entry.date) });
                    expId = matched?.id ?? null;
                }
                if (expId) {
                    await expensesService.deleteExpense(expId);
                }
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
                queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
                queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
                queryClient.invalidateQueries({ queryKey: ['expenses'] });
                queryClient.invalidateQueries({ queryKey: ['accounts'] });
                queryClient.invalidateQueries({ queryKey: ['budgets'] });
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'expense', action: 'delete' } }));
                }
            } catch (err) {
                console.error(err);
                window.alert(err?.message || 'Failed to delete additional expense.');
            }
        }
        setAdditionalExpenses(prev => prev.filter(e => e.id !== id));
    };

    const handleEditAddExpense = (e) => {
        setAdditionalExpense({
            ...BLANK_EXPENSE,
            ...e
        });
        setEditingAdditionalId(e.id);
        setShowAddExpenseForm(true);
    };

    const handleSaveAddDetails = async () => {
        try {
            await Promise.all(additionalIncomeSources.map(async (s) => {
                const data = {
                    type: 'Income',
                    title: `[Add] ${s.name}`,
                    name: `[Add] ${s.name}`,
                    description: s.description || '',
                    category: mapCategory(s.name),
                    amount: s.amount,
                    date: formatAPIDate(s.date),
                    time: s.time || '',
                    schedule: s.schedule || 'Monthly',
                    notes: s.schedule || 'Monthly',
                    status: 'Completed'
                };
                if (s.transactionId) await transactionsService.updateTransaction(s.transactionId, data);
                else {
                    const res = await transactionsService.createTransaction(data);
                    s.transactionId = res?.id || res?.data?.id;
                }
            }));
            setSaved(true); setTimeout(() => setSaved(false), 2000);
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['finance-dashboard-enhanced'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            queryClient.invalidateQueries({ queryKey: ['income'] });
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['budgets'] });
            const totalAdditionalAmount = additionalIncomeSources.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('transaction-added', { detail: { type: 'income', amount: totalAdditionalAmount } }));
            }
        } catch (err) { alert(err.message); }
    };

    const handleSaveToPDF = () => window.print();

    const ColumnFilterDropdown = ({ type, column, label, filterState, setFilterState }) => {
        const isActive = activeFilter.type === type && activeFilter.column === column;
        const currentFilter = filterState[column];
        const handleSort = (dir) => { setFilterState(prev => ({ ...prev, [column]: { ...prev[column], sort: dir } })); setActiveFilter({ type: null, column: null }); };
        const handleSearch = (val) => { setFilterState(prev => ({ ...prev, [column]: { ...prev[column], search: val } })); };
        const clearFilter = () => { setFilterState(prev => ({ ...prev, [column]: { search: '', sort: '' } })); setActiveFilter({ type: null, column: null }); };

        return (
            <div style={{ position: 'relative', display: 'inline-block', marginLeft: '6px' }} className="no-print">
                <button onClick={(e) => { e.stopPropagation(); setActiveFilter(isActive ? { type: null, column: null } : { type, column }); }} style={{ background: currentFilter.search || currentFilter.sort ? 'var(--accent-tint)' : 'transparent', border: 'none', borderRadius: '4px', padding: '2px', cursor: 'pointer', color: currentFilter.search || currentFilter.sort ? 'var(--primary)' : '#94A3B8' }}>
                    <ArrowUpDown size={12} />
                </button>
                {isActive && (
                    <div ref={filterDropdownRef} style={{ position: 'absolute', top: '100%', left: column === 'amount' ? 'auto' : 0, right: column === 'amount' ? 0 : 'auto', background: '#fff', border: '1px solid #E2E8F0', borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', zIndex: 1000, padding: '12px', minWidth: '200px', marginTop: '8px' }}>
                        <div style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: '8px' }}>Filter {label}</div>
                        <input type="text" placeholder={`Search ${label}...`} value={currentFilter.search} onChange={(e) => handleSearch(e.target.value)} style={{ width: '100%', padding: '6px 8px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.68rem', outline: 'none', marginBottom: '8px' }} />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <button onClick={() => handleSort('asc')} className="column-filter-option"><SortAsc size={14} /> Sort Asc</button>
                            <button onClick={() => handleSort('desc')} className="column-filter-option"><SortDesc size={14} /> Sort Desc</button>
                            <button onClick={clearFilter} style={{ marginTop: '6px', borderTop: '1px solid #F1F5F9', color: '#EF4444' }} className="column-filter-option"><X size={14} /> Clear</button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div style={{ padding: '1.359rem 1.812rem', maxWidth: 1200, margin: '0 auto', fontFamily: "'Inter', sans-serif" }}>
            <style>{`
                :root:not([data-theme='dark']) body,
                :root:not([data-theme='dark']) .app-root,
                :root:not([data-theme='dark']) .app-body,
                :root:not([data-theme='dark']) .main-content-area,
                :root:not([data-theme='dark']) .content-scrollable {
                    background-color: #ffffff !important;
                }
                .finance-premium-container { display: flex; flex-wrap: wrap; gap: 1.359rem; }
                .finance-panel-left, .finance-panel-right {
                    flex: 1 1 380px; max-width: 100%; min-width: 0;
                    border: 1px solid #E2E8F0;
                    border-radius: 16px;
                    background: #fff;
                    padding: 1rem 1.359rem 1.359rem;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.05);
                    position: relative;
                    display: flex;
                    flex-direction: column;
                    height: 380px;
                    box-sizing: border-box;
                }
                .source-box-control-row {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) auto auto;
                    align-items: center;
                    gap: 0.68rem;
                    margin-bottom: 0.85rem;
                    background: #F8FAFC;
                    padding: 0.75rem 1rem;
                    border-radius: 16px;
                    border: 1px solid #E2E8F0;
                    box-sizing: border-box;
                    width: 100%;
                    max-width: 100%;
                    min-width: 0;
                }
                .source-box-heading {
                    font-size: 0.816rem;
                    font-weight: 900;
                    color: #1E40AF;
                    margin: 0;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    min-width: 0;
                }
                .source-box-search {
                    position: relative;
                    width: 130px;
                    max-width: 100%;
                    min-width: 0;
                }
                .source-box-add-btn {
                    background: transparent;
                    border: none;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    color: #1E40AF;
                    padding: 4px;
                    border-radius: 6px;
                    flex-shrink: 0;
                }
                .source-box-add-btn:hover {
                    background: #EFF6FF;
                }
                @media (max-width: 480px) {
                    .finance-panel-left, .finance-panel-right {
                        padding: 0.906rem;
                    }
                    .source-box-control-row {
                        padding: 0.544rem 0.68rem;
                        gap: 0.453rem;
                    }
                    .source-box-heading {
                        font-size: 0.74rem;
                    }
                    .source-box-search {
                        width: 115px;
                    }
                }
                @media (max-width: 360px) {
                    .source-box-control-row {
                        gap: 0.35rem;
                        padding: 0.453rem 0.5rem;
                    }
                    .source-box-heading {
                        font-size: 0.68rem;
                        letter-spacing: -0.02em;
                    }
                    .source-box-search {
                        width: 100px;
                    }
                }
                .finance-table-wrapper {
                    border: 1px solid #E2E8F0;
                    border-radius: 10px;
                    overflow-x: auto;
                    overflow-y: auto;
                    -webkit-overflow-scrolling: touch;
                    scrollbar-width: thin;
                    -ms-overflow-style: auto;
                    flex: 1;
                    min-height: 0;
                    display: flex;
                    flex-direction: column;
                }
                .finance-table-wrapper > table {
                    flex-shrink: 0;
                }
                .finance-table-empty {
                    flex: 1;
                    min-height: 0;
                    width: 100%;
                    box-sizing: border-box;
                    position: sticky;
                    left: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    text-align: center;
                    padding: 1.359rem;
                    font-size: 0.68rem;
                    color: #94A3B8;
                }
                [data-theme='dark'] .finance-table-empty {
                    color: var(--dm-text-muted);
                }
                .finance-table-wrapper th {
                    position: sticky;
                    top: 0;
                    background: #F8FAFC;
                    z-index: 10;
                    white-space: nowrap;
                    box-shadow: inset 0 -1px 0 #E2E8F0;
                }
                .finance-table-wrapper td {
                    white-space: nowrap;
                    vertical-align: middle;
                }
                .search-filter-container { display: flex; align-items: center; gap: 0.453rem; position: absolute; right: 1.359rem; top: 1.359rem; }
                .compact-search-input { padding: 0.363rem 0.68rem 0.363rem 1.812rem; border-radius: 999px; border: 1px solid #E2E8F0; font-size: 0.68rem; outline: none; width: 140px; }
                .column-filter-option { width: 100%; padding: 6px 8px; font-size: 0.68rem; font-weight: 600; color: #475569; text-align: left; background: transparent; border: none; cursor: pointer; display: flex; align-items: center; gap: 8px; border-radius: 6px; }
                .column-filter-option:hover { background: #F0FDF4; color: var(--accent-ink); }
                @media print {
                    .no-print { display: none !important; }
                    .finance-panel-left, .finance-panel-right {
                        height: auto !important;
                        overflow: visible !important;
                    }
                    .finance-table-wrapper {
                        overflow: visible !important;
                        max-height: none !important;
                    }
                }
            `}</style>

            <div style={{ marginBottom: '1.586rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div data-tour="accounting-finance-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', marginBottom: '0.363rem' }}>
                        <div style={{ width: 40, height: 40, borderRadius: '12px', background: 'var(--primary-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><IndianRupee size={20} /></div>
                        <h1 style={{ fontSize: '1.223rem', fontWeight: 900, color: '#0F172A', margin: 0 }}>Finance</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.816rem', fontWeight: 500, margin: 0 }}>Track your income, fixed costs, and daily spending in one place.</p>
                </div>

                <div data-tour="accounting-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.906rem' }}>
                    <button data-tour="accounting-tax-deductions" onClick={() => navigate('/books/tax-deductions')} style={{ display: 'flex', alignItems: 'center', gap: '0.453rem', padding: '0.544rem 1.133rem', background: '#FEE2E2', color: '#EF4444', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.77rem', cursor: 'pointer' }}>
                        <ShieldCheck size={18} /> Tax &amp; Deductions
                    </button>
                </div>
            </div>

            <>
                {/* Primary Dashboard Summary */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.359rem', marginBottom: '1.359rem' }}>
                    {[
                        { label: 'Total Income', value: monthlyIncome, color: '#059669', bg: '#ECFDF5' },
                        { label: 'Total Expenses', value: fixedExpenses + dailyExpenses, color: '#D97706', bg: '#FFFBEB' },
                        { label: 'Monthly Savings', value: remaining, color: remaining >= 0 ? '#7C3AED' : '#EF4444', bg: remaining >= 0 ? '#F5F3FF' : '#FEF2F2' },
                        { label: 'Net Worth', value: dashboardData?.netWorth || 0, color: '#0F172A', bg: '#F8FAFC', isNetWorth: true },
                    ].map(item => (
                        <div key={item.label} style={{ background: item.bg, borderRadius: '14px', padding: '0.997rem 1.133rem', border: `1px solid ${item.color}22` }}>
                            <div style={{ fontSize: '0.652rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.272rem' }}>{item.label}</div>
                            <div style={{ fontSize: '1.269rem', fontWeight: 900, color: item.color }}>
                                {currencySymbol}{item.value.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Secondary Summary Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.359rem', marginBottom: '1.812rem' }}>
                    <div style={{ background: '#EEF2FF', borderRadius: '18px', padding: '1.133rem', border: '1px solid #4F46E522' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.906rem' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#4F46E5' }}>INVESTMENT PORTFOLIO</span>
                            <ArrowUpRight size={16} color="#4F46E5" />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                            <div>
                                <div style={{ fontSize: '1.269rem', fontWeight: 900, color: '#1E293B' }}>{currencySymbol}{(dashboardData?.investmentStats?.total || 0).toLocaleString('en-IN')}</div>
                                <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#059669' }}>+{dashboardData?.investmentStats?.returnPct?.toFixed(1)}% All-time</div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <span style={{ fontSize: '0.634rem', color: '#64748B', fontWeight: 600 }}>Monthly P/L</span>
                                <div style={{ fontSize: '0.816rem', fontWeight: 800, color: '#059669' }}>+{currencySymbol}{(dashboardData?.investmentStats?.profit / 12 || 0).toLocaleString('en-IN')}</div>
                            </div>
                        </div>
                    </div>

                    <div style={{ background: '#FEF2F2', borderRadius: '18px', padding: '1.133rem', border: '1px solid #EF444422' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.906rem' }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#B91C1C' }}>ESTIMATED TAX DUE</span>
                            <ShieldCheck size={16} color="#B91C1C" />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                            <div>
                                <div style={{ fontSize: '1.269rem', fontWeight: 900, color: '#1E293B' }}>{currencySymbol}{(dashboardData?.taxSummary?.remaining || 0).toLocaleString('en-IN')}</div>
                                <span style={{ fontSize: '0.68rem', color: '#EF4444', fontWeight: 700 }}>
                                    {(() => {
                                        const rawDue = dashboardData?.taxSummary?.dueDate || dashboardData?.taxSummary?.due_date || dashboardData?.taxSummary?.due;
                                        if (rawDue) {
                                            const d = new Date(rawDue);
                                            if (!isNaN(d.getTime())) {
                                                const day = d.getDate();
                                                const month = d.toLocaleString('en-IN', { month: 'long' });
                                                return `Due by ${month} ${day}${getOrdinal(day)}`;
                                            }
                                            return `Due by ${rawDue}`;
                                        }
                                        return 'Due by End of Financial Year';
                                    })()}
                                </span>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <span style={{ fontSize: '0.634rem', color: '#64748B', fontWeight: 600 }}>TDS Paid</span>
                                <div style={{ fontSize: '0.816rem', fontWeight: 800, color: '#059669' }}>{currencySymbol}{(dashboardData?.taxSummary?.paid || 0).toLocaleString('en-IN')}</div>
                            </div>
                        </div>
                    </div>
                </div>



                {/* BUDGET PLANNER SECTION */}
                <div data-tour="accounting-budget-planner" style={{ display: 'grid', minWidth: 0, marginBottom: '1.812rem' }}>
                    <BudgetPlanner
                        budget={budget}
                        onUpdateBudget={handleUpdateBudget}
                        currentSpent={currentMonthExpenses}
                        currencySymbol={currencySymbol}
                    />
                </div>

                {/* FINANCIAL GOALS SECTION */}
                <div data-tour="accounting-financial-goals" style={{ marginBottom: '2.719rem' }}>
                    <FinancialGoals
                        goals={executiveGoals}
                        onCreate={data => goalCreateMutation.mutate(data)}
                        onUpdate={(id, data) => goalUpdateMutation.mutate({ id, data })}
                        onDelete={id => goalDeleteMutation.mutate(id)}
                        currencySymbol={currencySymbol}
                    />
                </div>

                {/* INVESTMENT PORTFOLIO SECTION */}
                <div data-tour="accounting-investment-portfolio" style={{ marginBottom: '3.625rem' }}>
                    <InvestmentPortfolio
                        investments={dashboardData?.investmentStats?.list || []}
                        onAddInvestment={data => investmentCreateMutation.mutate(data)}
                        onDeleteInvestment={id => investmentDeleteMutation.mutate(id)}
                        currencySymbol={currencySymbol}
                    />
                </div>


                {/* SECTION: ADDITIONAL SOURCE */}
                <div style={{ marginBottom: '2.266rem', display: 'flex', alignItems: 'center', gap: '1.133rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <div data-tour="accounting-additional-source" style={{ display: 'flex', alignItems: 'center', gap: '1.133rem', width: 'fit-content' }}>
                            <div style={{ width: 54, height: 54, borderRadius: '16px', background: 'var(--primary-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: '0 8px 16px rgba(27, 107, 58, 0.2)' }}><Briefcase size={28} /></div>
                            <h2 style={{ fontSize: '1.359rem', fontWeight: 850, color: 'var(--text-main, #064E3B)', margin: 0 }}>Total Additional Source</h2>
                        </div>
                        <p style={{ color: '#475569', fontSize: '0.861rem', fontWeight: 500, margin: '0.181rem 0 0 0' }}>Manage your additional income sources and additional expenses here.</p>
                    </div>
                </div>

                <div className="finance-premium-container" style={{ marginBottom: '3.625rem' }}>
                    {/* Income panel */}
                    <div className="finance-panel-left">
                        <div className="source-box-control-row">
                            <div style={{ textAlign: 'left', minWidth: 0 }}>
                                <h3 className="source-box-heading">ADDITIONAL INCOME</h3>
                            </div>

                            <div className="source-box-search">
                                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input
                                    type="text"
                                    value={addIncomeSearch}
                                    onChange={(e) => setAddIncomeSearch(e.target.value)}
                                    placeholder="Search income..."
                                    style={{
                                        width: '100%',
                                        padding: '0.544rem 0.906rem 0.544rem 2.266rem',
                                        borderRadius: '999px',
                                        border: '1px solid #E2E8F0',
                                        fontSize: '0.77rem',
                                        outline: 'none',
                                        background: '#fff',
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </div>

                            <div style={{ textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }}>
                                <button
                                    className="source-box-add-btn"
                                    title="Add Additional Income"
                                    onClick={() => {
                                        setShowAddIncomeForm(true);
                                        setEditingAdditionalIncomeId(null);
                                        setNewAdditionalIncome(BLANK_INCOME);
                                    }}
                                >
                                    <Plus size={16} strokeWidth={3} />
                                </button>
                            </div>
                        </div>

                        {showAddIncomeForm && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}>
                                <div style={{ width: '95%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: '24px', padding: '1.812rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', position: 'relative' }}>
                                    <button onClick={() => { setShowAddIncomeForm(false); setEditingAdditionalIncomeId(null); setNewAdditionalIncome(BLANK_INCOME); }} style={{ position: 'absolute', top: '1.359rem', right: '1.359rem', background: '#F1F5F9', border: 'none', borderRadius: '50%', padding: '0.453rem', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
                                    <h2 style={{ fontSize: '1.359rem', fontWeight: 900, color: '#1E293B', marginBottom: '0.453rem' }}>{editingAdditionalIncomeId ? 'Edit Additional Income' : 'Add Additional Income'}</h2>
                                    <p style={{ color: '#64748B', fontSize: '0.793rem', marginBottom: '1.812rem', fontWeight: 500 }}>Enter the details of your additional income source below.</p>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.133rem' }}>
                                        <div>
                                            <label style={lbl}>Income Name</label>
                                            <input type="text" style={inp} placeholder="e.g. Freelance project" value={newAdditionalIncome.name} onChange={e => setNewAdditionalIncome(p => ({ ...p, name: e.target.value }))} />
                                        </div>
                                        <div>
                                            <label style={lbl}>Description</label>
                                            <input type="text" style={inp} placeholder="Optional details..." value={newAdditionalIncome.description} onChange={e => setNewAdditionalIncome(p => ({ ...p, description: e.target.value }))} />
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Date</label>
                                                <input type="date" style={inp} value={newAdditionalIncome.date} onChange={e => setNewAdditionalIncome(p => ({ ...p, date: e.target.value }))} />
                                            </div>
                                            <div>
                                                <label style={lbl}>Time</label>
                                                <input type="time" style={inp} value={newAdditionalIncome.time} onChange={e => setNewAdditionalIncome(p => ({ ...p, time: e.target.value }))} />
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Category</label>
                                                <select style={inp} value={newAdditionalIncome.category || 'Other'} onChange={e => setNewAdditionalIncome(p => ({ ...p, category: e.target.value }))}>
                                                    {['Freelance', 'Interest', 'Stocks', 'Mutual Funds', 'Cashback', 'Bonus', 'Referral Earnings', 'Other'].map(cat => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={lbl}>Associated Wallet</label>
                                                <select style={inp} value={newAdditionalIncome.walletId || ''} onChange={e => setNewAdditionalIncome(p => ({ ...p, walletId: e.target.value }))}>
                                                    <option value="">No Wallet</option>
                                                    {wallets.map(w => (
                                                        <option key={w.id} value={w.id}>{w.name} ({currencySymbol}{w.balance.toLocaleString('en-IN')})</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        <div>
                                            <label style={lbl}>Amount ({currencySymbol})</label>
                                            <input type="number" style={inp} placeholder="0.00" value={newAdditionalIncome.amount} onChange={e => setNewAdditionalIncome(p => ({ ...p, amount: e.target.value }))} />
                                        </div>
                                    </div>

                                    <button onClick={(e) => { handleAddAddIncomeSource(e); setShowAddIncomeForm(false); }} style={{ ...saveBtn, width: '100%', justifyContent: 'center', marginTop: '0.906rem', padding: '0.906rem' }}>
                                        {editingAdditionalIncomeId ? 'Update Income' : 'Save Income'}
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="finance-table-wrapper">
                            <table style={{ width: '100%', fontSize: '0.68rem', borderCollapse: 'collapse' }}>
                                <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                    <tr>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                NAME <ColumnFilterDropdown type="addIncome" column="name" label="Name" filterState={addIncomeFilters} setFilterState={setAddIncomeFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                DESCRIPTION <ColumnFilterDropdown type="addIncome" column="description" label="Description" filterState={addIncomeFilters} setFilterState={setAddIncomeFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>DATE</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>TIME</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>AMOUNT</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle', minWidth: '100px' }}>ACTION</th>
                                    </tr>
                                </thead>
                                {filteredAdditionalIncome.length > 0 && (
                                    <tbody>
                                        {filteredAdditionalIncome.map(i => (
                                            <tr
                                                key={i.id}
                                                className="accounting-income-row"
                                                style={{ borderBottom: '1px solid #F1F5F9' }}
                                                onClick={() => setSelectedIncomeRecord({ section: 'additional', record: i })}
                                            >
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 700, color: '#10B981', textAlign: 'center' }}>{i.name}</td>
                                                <AccountingDescriptionCell name={i.name} description={i.description} />
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>{formatDateDisplay(i.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>{formatTimeDisplay(i.time, i.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 800, textAlign: 'center' }}>{currencySymbol}{parseFloat(i.amount).toLocaleString('en-IN')}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: '0.363rem', justifyContent: 'center' }}>
                                                        <button onClick={(e) => { e.stopPropagation(); handleEditAddIncomeSource(i); }} style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#2563EB' }}>
                                                            <Pencil size={14} />
                                                        </button>
                                                        <button onClick={(e) => { e.stopPropagation(); handleDeleteAddIncomeSource(i.id); }} style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#EF4444' }}>
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                )}
                            </table>
                            {filteredAdditionalIncome.length === 0 && (
                                <div className="finance-table-empty">No income sources added yet</div>
                            )}
                        </div>
                    </div>
                    {/* Expense panel */}
                    <div className="finance-panel-right">
                        <div className="source-box-control-row">
                            <div style={{ textAlign: 'left', minWidth: 0 }}>
                                <h3 className="source-box-heading">ADDITIONAL EXPENSE</h3>
                            </div>

                            <div className="source-box-search">
                                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input
                                    type="text"
                                    value={addExpenseSearch}
                                    onChange={(e) => setAddExpenseSearch(e.target.value)}
                                    placeholder="Search additional expenses..."
                                    style={{
                                        width: '100%',
                                        padding: '0.544rem 0.906rem 0.544rem 2.266rem',
                                        borderRadius: '999px',
                                        border: '1px solid #E2E8F0',
                                        fontSize: '0.77rem',
                                        outline: 'none',
                                        background: '#fff',
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </div>

                            <div style={{ textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }}>
                                <button
                                    className="source-box-add-btn"
                                    title="Add Additional Expense"
                                    onClick={() => {
                                        setShowAddExpenseForm(true);
                                        setEditingAdditionalId(null);
                                        setAdditionalExpense(BLANK_EXPENSE);
                                    }}
                                >
                                    <Plus size={16} strokeWidth={3} />
                                </button>
                            </div>
                        </div>

                        {showAddExpenseForm && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}>
                                <div style={{ width: '95%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: '24px', padding: '1.812rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', position: 'relative' }}>
                                    <button onClick={() => { setShowAddExpenseForm(false); setEditingAdditionalId(null); setAdditionalExpense(BLANK_EXPENSE); }} style={{ position: 'absolute', top: '1.359rem', right: '1.359rem', background: '#F1F5F9', border: 'none', borderRadius: '50%', padding: '0.453rem', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
                                    <h2 style={{ fontSize: '1.359rem', fontWeight: 900, color: '#1E293B', marginBottom: '0.453rem' }}>{editingAdditionalId ? 'Edit Additional Expense' : 'Add Additional Expense'}</h2>
                                    <p style={{ color: '#64748B', fontSize: '0.793rem', marginBottom: '1.812rem', fontWeight: 500 }}>Enter the details of your additional expense below.</p>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.133rem' }}>
                                        <div>
                                            <label style={lbl}>Expense Name</label>
                                            <input type="text" style={inp} placeholder="e.g. Office supplies" value={additionalExpense.name} onChange={e => setAdditionalExpense(p => ({ ...p, name: e.target.value }))} />
                                        </div>
                                        <div>
                                            <label style={lbl}>Description</label>
                                            <input type="text" style={inp} placeholder="Optional details..." value={additionalExpense.description} onChange={e => setAdditionalExpense(p => ({ ...p, description: e.target.value }))} />
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Date</label>
                                                <input type="date" style={inp} value={additionalExpense.date} onChange={e => setAdditionalExpense(p => ({ ...p, date: e.target.value }))} />
                                            </div>
                                            <div>
                                                <label style={lbl}>Time</label>
                                                <input type="time" style={inp} value={additionalExpense.time} onChange={e => setAdditionalExpense(p => ({ ...p, time: e.target.value }))} />
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Category</label>
                                                <select style={inp} value={additionalExpense.category || 'Other'} onChange={e => setAdditionalExpense(p => ({ ...p, category: e.target.value }))}>
                                                    {['Emergency', 'Medical', 'Office Supplies', 'Maintenance', 'Unexpected Expenses', 'Other'].map(cat => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={lbl}>Associated Wallet</label>
                                                <select style={inp} value={additionalExpense.walletId || ''} onChange={e => setAdditionalExpense(p => ({ ...p, walletId: e.target.value }))}>
                                                    <option value="">No Wallet</option>
                                                    {wallets.map(w => (
                                                        <option key={w.id} value={w.id}>{w.name} ({currencySymbol}{w.balance.toLocaleString('en-IN')})</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        <div>
                                            <label style={lbl}>Amount ({currencySymbol})</label>
                                            <input type="number" style={inp} placeholder="0.00" value={additionalExpense.amount} onChange={e => setAdditionalExpense(p => ({ ...p, amount: e.target.value }))} />
                                        </div>
                                    </div>

                                    <button onClick={(e) => { handleSaveAddExpense(e); setShowAddExpenseForm(false); }} style={{ ...saveBtn, width: '100%', justifyContent: 'center', marginTop: '0.906rem', padding: '0.906rem' }}>
                                        {editingAdditionalId ? 'Update Expense' : 'Save Expense'}
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="finance-table-wrapper">
                            <table style={{ width: '100%', fontSize: '0.68rem', borderCollapse: 'collapse' }}>
                                <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                    <tr>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                NAME <ColumnFilterDropdown type="addExpense" column="name" label="Name" filterState={addExpenseFilters} setFilterState={setAddExpenseFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                DESCRIPTION <ColumnFilterDropdown type="addExpense" column="description" label="Description" filterState={addExpenseFilters} setFilterState={setAddExpenseFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>DATE</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>TIME</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>AMOUNT</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle', minWidth: '100px' }}>ACTION</th>
                                    </tr>
                                </thead>
                                {filteredAdditionalExpenses.length > 0 && (
                                    <tbody>
                                        {filteredAdditionalExpenses.map(e => (
                                            <tr key={e.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 700, color: '#EF4444', textAlign: 'center' }}>{e.name}</td>
                                                <AccountingDescriptionCell name={e.name} description={e.description} onOpen={setSelectedDescription} />
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>{formatDateDisplay(e.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>{formatTimeDisplay(e.time, e.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 800, textAlign: 'center' }}>{currencySymbol}{parseFloat(e.amount).toLocaleString('en-IN')}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: '0.363rem', justifyContent: 'center' }}>
                                                        <button onClick={() => handleEditAddExpense(e)} style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#2563EB' }}>
                                                            <Pencil size={14} />
                                                        </button>
                                                        <button onClick={() => handleDeleteAddExpense(e.id)} style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#EF4444' }}>
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                )}
                            </table>
                            {filteredAdditionalExpenses.length === 0 && (
                                <div className="finance-table-empty">No additional expenses added yet.</div>
                            )}
                        </div>
                    </div>
                </div>

                {/* BILLS & REMINDERS SECTION */}
                <div data-tour="accounting-bills-reminders" style={{ marginBottom: '2.266rem' }}>
                    <BillsReminders
                        bills={bills}
                        onUpdateBills={handleUpdateBills}
                        currencySymbol={currencySymbol}
                        plannedPayments={plannedPayments}
                    />
                </div>

                {/* SECTION: FIXED SOURCE */}
                <div style={{ marginBottom: '2.266rem', display: 'flex', alignItems: 'center', gap: '1.133rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <div data-tour="accounting-fixed-source" style={{ display: 'flex', alignItems: 'center', gap: '1.133rem', width: 'fit-content' }}>
                            <div style={{ width: 54, height: 54, borderRadius: '16px', background: 'var(--primary-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: '0 8px 16px rgba(27, 107, 58, 0.2)' }}><Briefcase size={28} /></div>
                            <h2 style={{ fontSize: '1.359rem', fontWeight: 850, color: 'var(--text-main, #064E3B)', margin: 0 }}>Fixed Source</h2>
                        </div>
                        <p style={{ color: '#475569', fontSize: '0.861rem', fontWeight: 500, margin: '0.181rem 0 0 0' }}>Manage your income sources and daily expenses here.</p>
                    </div>
                </div>

                <div className="finance-premium-container">
                    {/* Income panel */}
                    <div className="finance-panel-left">
                        <div className="source-box-control-row">
                            <div style={{ textAlign: 'left', minWidth: 0 }}>
                                <h3 className="source-box-heading">FIXED INCOME</h3>
                            </div>

                            <div className="source-box-search">
                                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input
                                    type="text"
                                    value={incomeSearch}
                                    onChange={(e) => setIncomeSearch(e.target.value)}
                                    placeholder="Search income..."
                                    style={{
                                        width: '100%',
                                        padding: '0.544rem 0.906rem 0.544rem 2.266rem',
                                        borderRadius: '999px',
                                        border: '1px solid #E2E8F0',
                                        fontSize: '0.77rem',
                                        outline: 'none',
                                        background: '#fff',
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </div>

                            <div style={{ textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }}>
                                <button
                                    className="source-box-add-btn"
                                    title="Add Fixed Income"
                                    onClick={() => {
                                        setShowIncomeForm(true);
                                        setEditingIncomeId(null);
                                        setNewIncome(BLANK_INCOME);
                                    }}
                                >
                                    <Plus size={16} strokeWidth={3} />
                                </button>
                            </div>
                        </div>

                        {showIncomeForm && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}>
                                <div style={{ width: '95%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: '24px', padding: '1.812rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', position: 'relative' }}>
                                    <button onClick={() => { setShowIncomeForm(false); setEditingIncomeId(null); setNewIncome(BLANK_INCOME); }} style={{ position: 'absolute', top: '1.359rem', right: '1.359rem', background: '#F1F5F9', border: 'none', borderRadius: '50%', padding: '0.453rem', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>

                                    <h2 style={{ fontSize: '1.359rem', fontWeight: 900, color: '#1E293B', marginBottom: '0.453rem' }}>{editingIncomeId ? 'Edit Income Source' : 'Add Income Source'}</h2>
                                    <p style={{ color: '#64748B', fontSize: '0.793rem', marginBottom: '1.812rem', fontWeight: 500 }}>Enter the details of your income source below.</p>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.133rem' }}>
                                        <div>
                                            <label style={lbl}>Income Name</label>
                                            <input type="text" style={inp} placeholder="e.g. Monthly Salary" value={newIncome.name} onChange={e => setNewIncome(p => ({ ...p, name: e.target.value }))} />
                                        </div>
                                        <div>
                                            <label style={lbl}>Description</label>
                                            <input type="text" style={inp} placeholder="Optional details..." value={newIncome.description} onChange={e => setNewIncome(p => ({ ...p, description: e.target.value }))} />
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Amount ({currencySymbol})</label>
                                                <input type="number" style={inp} placeholder="0.00" value={newIncome.amount} onChange={e => setNewIncome(p => ({ ...p, amount: e.target.value }))} />
                                            </div>
                                            <div>
                                                <label style={lbl}>Schedule</label>
                                                <select style={inp} value={newIncome.schedule} onChange={e => setNewIncome(p => ({ ...p, schedule: e.target.value }))}>
                                                    <option value="Daily">Daily</option>
                                                    <option value="Weekly">Weekly</option>
                                                    <option value="Monthly">Monthly</option>
                                                    <option value="Yearly">Yearly</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Category</label>
                                                <select style={inp} value={newIncome.category || 'Other'} onChange={e => setNewIncome(p => ({ ...p, category: e.target.value }))}>
                                                    {['Salary', 'Business', 'Freelance', 'Investment', 'Rental', 'Bonus', 'Scholarship', 'Other'].map(cat => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={lbl}>Associated Wallet</label>
                                                <select style={inp} value={newIncome.walletId || ''} onChange={e => setNewIncome(p => ({ ...p, walletId: e.target.value }))}>
                                                    <option value="">No Wallet</option>
                                                    {wallets.map(w => (
                                                        <option key={w.id} value={w.id}>{w.name} ({currencySymbol}{w.balance.toLocaleString('en-IN')})</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Date</label>
                                                <input type="date" style={inp} value={newIncome.date} onChange={e => setNewIncome(p => ({ ...p, date: e.target.value }))} />
                                            </div>
                                            <div>
                                                <label style={lbl}>Time</label>
                                                <input type="time" style={inp} value={newIncome.time} onChange={e => setNewIncome(p => ({ ...p, time: e.target.value }))} />
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        onClick={async (e) => {
                                            await handleAddIncomeSource(e);
                                            setShowIncomeForm(false);
                                        }}
                                        style={{ ...saveBtn, width: '100%', justifyContent: 'center', marginTop: '0.906rem', padding: '0.906rem' }}
                                    >
                                        {editingIncomeId ? 'Update Income' : 'Save Income'}
                                    </button>
                                </div>
                            </div>
                        )}
                        <div className="finance-table-wrapper">
                            <table style={{ width: '100%', fontSize: '0.68rem', borderCollapse: 'collapse' }}>
                                <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                    <tr>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                Name <ColumnFilterDropdown type="income" column="name" label="Name" filterState={incomeFilters} setFilterState={setIncomeFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                Description <ColumnFilterDropdown type="income" column="description" label="Description" filterState={incomeFilters} setFilterState={setIncomeFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                Date <ColumnFilterDropdown type="income" column="date" label="Date" filterState={incomeFilters} setFilterState={setIncomeFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>Time</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle', minWidth: '100px' }}>Schedule</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                Amount <ColumnFilterDropdown type="income" column="amount" label="Amount" filterState={incomeFilters} setFilterState={setIncomeFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle', minWidth: '100px' }}>Action</th>
                                    </tr>
                                </thead>
                                {filteredIncome.length > 0 && (
                                    <tbody>
                                        {filteredIncome.map(i => (
                                            <tr
                                                key={i.id}
                                                className="accounting-income-row"
                                                style={{ borderBottom: '1px solid #F1F5F9' }}
                                                onClick={() => setSelectedIncomeRecord({ section: 'fixed', record: i })}
                                            >
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 700, color: '#10B981', textAlign: 'center' }}>{i.name}</td>
                                                <AccountingDescriptionCell name={i.name} description={i.description} />
                                                <td style={{ padding: '0.544rem 0.68rem', color: '#1E293B', fontWeight: 500, textAlign: 'center' }}>{formatDateDisplay(i.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', color: '#1E293B', fontWeight: 500, textAlign: 'center' }}>{formatTimeDisplay(i.time, i.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', color: '#64748B', textAlign: 'center' }}>{i.schedule || 'Monthly'}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 800, color: '#10B981', textAlign: 'center' }}>{currencySymbol}{(parseFloat(i.amount) || 0).toLocaleString('en-IN')}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: '0.363rem', justifyContent: 'center' }}>
                                                        <button onClick={(e) => { e.stopPropagation(); handleEditIncomeSource(i); }} style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#2563EB' }}>
                                                            <Pencil size={14} />
                                                        </button>
                                                        <button onClick={(e) => { e.stopPropagation(); handleDeleteIncomeSource(i.id); }} style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#EF4444' }}>
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                )}
                            </table>
                            {filteredIncome.length === 0 && (
                                <div className="finance-table-empty">No income sources added yet</div>
                            )}
                        </div>
                    </div>
                    {/* Expense panel */}
                    <div className="finance-panel-right">
                        <div className="source-box-control-row">
                            <div style={{ textAlign: 'left', minWidth: 0 }}>
                                <h3 className="source-box-heading">FIXED EXPENSE</h3>
                            </div>

                            <div className="source-box-search">
                                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input
                                    type="text"
                                    value={expenseSearch}
                                    onChange={(e) => setExpenseSearch(e.target.value)}
                                    placeholder="Search expense..."
                                    style={{
                                        width: '100%',
                                        padding: '0.544rem 0.906rem 0.544rem 2.266rem',
                                        borderRadius: '999px',
                                        border: '1px solid #E2E8F0',
                                        fontSize: '0.77rem',
                                        outline: 'none',
                                        background: '#fff',
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </div>

                            <div style={{ textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }}>
                                <button
                                    className="source-box-add-btn"
                                    title="Add Expense"
                                    onClick={() => {
                                        setShowExpenseForm(true);
                                        setEditingId(null);
                                        setExpense(BLANK_EXPENSE);
                                    }}
                                >
                                    <Plus size={16} strokeWidth={3} />
                                </button>
                            </div>
                        </div>

                        {showExpenseForm && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}>
                                <div style={{ width: '95%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: '24px', padding: '1.812rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', position: 'relative' }}>
                                    <button onClick={() => { setShowExpenseForm(false); setEditingId(null); setExpense(BLANK_EXPENSE); }} style={{ position: 'absolute', top: '1.359rem', right: '1.359rem', background: '#F1F5F9', border: 'none', borderRadius: '50%', padding: '0.453rem', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
                                    <h2 style={{ fontSize: '1.359rem', fontWeight: 900, color: '#1E293B', marginBottom: '0.453rem' }}>{editingId ? 'Edit Expense Source' : 'Add Expense Source'}</h2>
                                    <p style={{ color: '#64748B', fontSize: '0.793rem', marginBottom: '1.812rem', fontWeight: 500 }}>Enter the details of your expense source below.</p>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.133rem' }}>
                                        <div>
                                            <label style={lbl}>Expense Name</label>
                                            <input type="text" style={inp} placeholder="e.g. Rent" value={expense.name} onChange={e => setExpense(p => ({ ...p, name: e.target.value }))} />
                                        </div>
                                        <div>
                                            <label style={lbl}>Description</label>
                                            <input type="text" style={inp} placeholder="Optional details..." value={expense.description} onChange={e => setExpense(p => ({ ...p, description: e.target.value }))} />
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Amount ({currencySymbol})</label>
                                                <input type="number" style={inp} placeholder="0.00" value={expense.amount} onChange={e => setExpense(p => ({ ...p, amount: e.target.value }))} />
                                            </div>
                                            <div>
                                                <label style={lbl}>Schedule</label>
                                                <select style={inp} value={expense.schedule} onChange={e => setExpense(p => ({ ...p, schedule: e.target.value }))}>
                                                    <option value="Daily">Daily</option>
                                                    <option value="Weekly">Weekly</option>
                                                    <option value="Monthly">Monthly</option>
                                                    <option value="Yearly">Yearly</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Category</label>
                                                <select style={inp} value={expense.category || 'Other'} onChange={e => setExpense(p => ({ ...p, category: e.target.value }))}>
                                                    {['Food', 'Travel', 'Shopping', 'Rent', 'Education', 'Medical', 'Entertainment', 'Fuel', 'Bills', 'Other'].map(cat => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={lbl}>Associated Wallet</label>
                                                <select style={inp} value={expense.walletId || ''} onChange={e => setExpense(p => ({ ...p, walletId: e.target.value }))}>
                                                    <option value="">No Wallet</option>
                                                    {wallets.map(w => (
                                                        <option key={w.id} value={w.id}>{w.name} ({currencySymbol}{w.balance.toLocaleString('en-IN')})</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.906rem' }}>
                                            <div>
                                                <label style={lbl}>Date</label>
                                                <input type="date" style={inp} value={expense.date} onChange={e => setExpense(p => ({ ...p, date: e.target.value }))} />
                                            </div>
                                            <div>
                                                <label style={lbl}>Time</label>
                                                <input type="time" style={inp} value={expense.time} onChange={e => setExpense(p => ({ ...p, time: e.target.value }))} />
                                            </div>
                                        </div>
                                    </div>

                                    <button onClick={async (e) => { await handleSaveExpense(e); setShowExpenseForm(false); }} style={{ ...saveBtn, width: '100%', justifyContent: 'center', marginTop: '0.906rem', padding: '0.906rem' }}>
                                        {editingId ? 'Update Expense' : 'Save Expense'}
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="finance-table-wrapper">
                            <table style={{ width: '100%', fontSize: '0.68rem', borderCollapse: 'collapse' }}>
                                <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                    <tr>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                NAME <ColumnFilterDropdown type="expense" column="name" label="Name" filterState={expenseFilters} setFilterState={setExpenseFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                DESCRIPTION <ColumnFilterDropdown type="expense" column="description" label="Description" filterState={expenseFilters} setFilterState={setExpenseFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                DATE <ColumnFilterDropdown type="expense" column="date" label="Date" filterState={expenseFilters} setFilterState={setExpenseFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>TIME</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle', minWidth: '100px' }}>SCHEDULE</th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                                AMOUNT <ColumnFilterDropdown type="expense" column="amount" label="Amount" filterState={expenseFilters} setFilterState={setExpenseFilters} />
                                            </div>
                                        </th>
                                        <th style={{ padding: '0.725rem 0.68rem', textAlign: 'center', color: '#1E40AF', fontWeight: 900, whiteSpace: 'nowrap', verticalAlign: 'middle', minWidth: '100px' }}>ACTION</th>
                                    </tr>
                                </thead>
                                {filteredExpenses.length > 0 && (
                                    <tbody>
                                        {filteredExpenses.map(e => (
                                            <tr key={e.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 700, color: '#EF4444', textAlign: 'center' }}>{e.name}</td>
                                                <AccountingDescriptionCell name={e.name} description={e.description} onOpen={setSelectedDescription} />
                                                <td style={{ padding: '0.544rem 0.68rem', color: '#1E293B', fontWeight: 500, textAlign: 'center' }}>{formatDateDisplay(e.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', color: '#1E293B', fontWeight: 500, textAlign: 'center' }}>{formatTimeDisplay(e.time, e.date)}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', color: '#64748B', textAlign: 'center' }}>{e.schedule || 'Monthly'}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', fontWeight: 800, color: '#EF4444', textAlign: 'center' }}>{currencySymbol}{(parseFloat(e.amount) || 0).toLocaleString('en-IN')}</td>
                                                <td style={{ padding: '0.544rem 0.68rem', textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: '0.363rem', justifyContent: 'center' }}>
                                                        <button onClick={() => handleEditExpense(e)} style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#2563EB' }}>
                                                            <Pencil size={14} />
                                                        </button>
                                                        <button onClick={() => handleDeleteExpense(e.id)} style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '6px', padding: '4px', cursor: 'pointer', color: '#EF4444' }}>
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                )}
                            </table>
                            {filteredExpenses.length === 0 && (
                                <div className="finance-table-empty">No expenses added yet</div>
                            )}
                        </div>
                    </div>
                </div>

                {selectedDescription && (
                    <AccountingDescriptionDialog {...selectedDescription} onClose={() => setSelectedDescription(null)} />
                )}

                {selectedIncomeRecord && (
                    <IncomeDetailsDialog
                        record={selectedIncomeRecord.record}
                        dateLabel={formatDateDisplay(selectedIncomeRecord.record.date)}
                        timeLabel={formatTimeDisplay(selectedIncomeRecord.record.time, selectedIncomeRecord.record.date)}
                        amountLabel={`${currencySymbol}${(parseFloat(selectedIncomeRecord.record.amount) || 0).toLocaleString('en-IN')}`}
                        onEdit={selectedIncomeRecord.section === 'additional' ? handleEditAddIncomeSource : handleEditIncomeSource}
                        onDelete={selectedIncomeRecord.section === 'additional' ? handleDeleteAddIncomeSource : handleDeleteIncomeSource}
                        onClose={() => setSelectedIncomeRecord(null)}
                    />
                )}

                {/* INCOME MANAGERS SECTION */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2.266rem', marginBottom: '3.625rem' }}>
                    {dashboardData?.primaryIncomeSource === 'Salaried Employee' && (
                        <SalaryManager
                            records={salaryRecords}
                            onAddRecord={data => salaryMutation.mutate(data)}
                            wallets={wallets}
                            currencySymbol={currencySymbol}
                        />
                    )}
                    {dashboardData?.primaryIncomeSource === 'Rental Income' && (
                        <PropertyManager
                            properties={properties}
                            onAddProperty={data => propertyMutation.mutate(data)}
                            onRecordRent={(id, amount) => rentMutation.mutate({ id, amount })}
                            wallets={wallets}
                            currencySymbol={currencySymbol}
                        />
                    )}
                    {dashboardData?.primaryIncomeSource === 'Pension Income' && (
                        <PensionManager
                            records={pensionRecords}
                            onAddPension={data => pensionMutation.mutate(data)}
                            wallets={wallets}
                            currencySymbol={currencySymbol}
                        />
                    )}
                </div>


            </>
        </div>
    );
};

export default Accounting;
