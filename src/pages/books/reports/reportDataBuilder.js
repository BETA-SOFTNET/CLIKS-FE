import { formatFinancialCurrency } from '../../../lib/formatCurrency';
import { isTransferRecord } from '../../../lib/financialActivity';
import { normalizeEntryDate } from '../../../lib/bookEntry';
export { isTransferRecord };
import {
    calculateTaxFromState,
    getAssessmentYearLabel,
    parseTaxRecordToFormState,
} from '../../../lib/indianTaxCalculator';

export const safeNum = (val) => {
    if (val === null || val === undefined || val === '') return 0;
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
};

export const formatCurrency = (val, currencySymbol) =>
    formatFinancialCurrency(safeNum(val), currencySymbol, { maximumFractionDigits: 2 });

export const formatDateDisplay = (raw) => {
    if (!raw) return 'Not set';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return 'Not set';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const toDateKey = (raw) => {
    return normalizeEntryDate(raw);
};

export function filterByDateRange(items = [], fromDate = '', toDate = '', dateAccessor = (r) => r.date || r.created_at) {
    if (!fromDate && !toDate) return items;
    return items.filter((item) => {
        const key = toDateKey(dateAccessor(item));
        if (!key) return false;
        if (fromDate && key < fromDate) return false;
        if (toDate && key > toDate) return false;
        return true;
    });
}

function getMonthLabel(rawDate) {
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return 'Unknown';
    return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function getMonthSortKey(rawDate) {
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return '0000-00';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function computeTopSummary(incomes = [], expenses = []) {
    const validIncomes = (Array.isArray(incomes) ? incomes : []).filter((r) => !isTransferRecord(r));
    const validExpenses = (Array.isArray(expenses) ? expenses : []).filter((r) => !isTransferRecord(r));

    const totalIncome = validIncomes.reduce((sum, r) => sum + safeNum(r.amount ?? r.income_amount), 0);
    const totalExpenses = validExpenses.reduce((sum, r) => sum + safeNum(r.amount ?? r.expense_amount), 0);
    const netSavings = totalIncome - totalExpenses;

    return { totalIncome, totalExpenses, netSavings };
}

function computeRenewalStatus(renewal) {
    const rawDate = renewal?.expiry_date || renewal?.renewal_date || renewal?.next_renewal_date || renewal?.due_date;
    if (!rawDate) return renewal?.status || 'Active';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return renewal?.status || 'Active';
    const now = new Date();
    const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return 'Expired';
    if (diffDays <= 30) return 'Expiring Soon';
    return 'Active';
}

export function buildReportOutput({
    reportId,
    datasets = {},
    filters = {},
    currencySymbol = '₹',
}) {
    const {
        incomes = [],
        expenses = [],
        accounts = [],
        budgets = [],
        savings = [],
        goals = [],
        investments = [],
        properties = [],
        debts = [],
        peopleTransactions = [],
        taxRecords = [],
        transactions = [],
        splits = [],
        purchases = [],
        loyaltyWallet = {},
        loyaltyMerchants = [],
        loyaltyStats = {},
        renewals = [],
        plannedPayments = [],
        globalBudget = 0,
    } = datasets;

    const { fromDate = '', toDate = '', financialYear = '', extraValue = 'all' } = filters;

    const fmt = (v) => formatCurrency(v, currencySymbol);

    switch (reportId) {
        // 1. Income Statement
        case 'income-statement': {
            let list = filterByDateRange(
                incomes.filter((r) => !isTransferRecord(r)),
                fromDate,
                toDate,
                (r) => r.date || r.income_date || r.created_at,
            );
            const sources = [...new Set(list.map((r) => r.source || r.title || r.category || 'Other'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((r) => (r.source || r.title || r.category || 'Other') === extraValue);
            }
            const total = list.reduce((s, r) => s + safeNum(r.amount), 0);

            const monthlyMap = {};
            list.forEach((r) => {
                const dt = r.date || r.income_date || r.created_at;
                const k = getMonthSortKey(dt);
                if (!monthlyMap[k]) monthlyMap[k] = { label: getMonthLabel(dt), value: 0 };
                monthlyMap[k].value += safeNum(r.amount);
            });

            return {
                columns: [
                    { key: 'date', label: 'Date' },
                    { key: 'source', label: 'Source' },
                    { key: 'category', label: 'Category' },
                    { key: 'paymentMethod', label: 'Payment Method' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                ],
                rows: list.map((r) => ({
                    date: formatDateDisplay(r.date || r.income_date || r.created_at),
                    source: r.source || r.title || r.name || '—',
                    category: r.category || r.category_name || 'Income',
                    paymentMethod: r.payment_mode || r.payment_method || 'Bank/Cash',
                    amountDisplay: fmt(r.amount),
                    _amount: safeNum(r.amount),
                })),
                summaryItems: [
                    { label: 'Total Records', value: String(list.length) },
                    { label: 'Total Income', value: fmt(total) },
                ],
                filterOptions: sources,
                chartData: Object.keys(monthlyMap).sort().map((k) => monthlyMap[k]),
                chartValueLabel: 'Income',
            };
        }

        // 2. Expense Statement
        case 'expense-statement': {
            let list = filterByDateRange(
                expenses.filter((r) => !isTransferRecord(r)),
                fromDate,
                toDate,
                (r) => r.date || r.expense_date || r.created_at,
            );
            const categories = [...new Set(list.map((r) => r.category || r.category_name || 'General'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((r) => (r.category || r.category_name || 'General') === extraValue);
            }
            const total = list.reduce((s, r) => s + safeNum(r.amount ?? r.expense_amount), 0);

            const monthlyMap = {};
            list.forEach((r) => {
                const dt = r.date || r.expense_date || r.created_at;
                const k = getMonthSortKey(dt);
                if (!monthlyMap[k]) monthlyMap[k] = { label: getMonthLabel(dt), value: 0 };
                monthlyMap[k].value += safeNum(r.amount ?? r.expense_amount);
            });

            return {
                columns: [
                    { key: 'date', label: 'Date' },
                    { key: 'source', label: 'Description / Payee' },
                    { key: 'category', label: 'Category' },
                    { key: 'paymentMethod', label: 'Payment Method' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                ],
                rows: list.map((r) => ({
                    date: formatDateDisplay(r.date || r.expense_date || r.created_at),
                    source: r.title || r.subcategory || r.payee_name || r.name || '—',
                    category: r.category || r.category_name || 'General',
                    paymentMethod: r.payment_mode || r.payment_method || 'Bank/Cash',
                    amountDisplay: fmt(r.amount ?? r.expense_amount),
                    _amount: safeNum(r.amount ?? r.expense_amount),
                })),
                summaryItems: [
                    { label: 'Total Records', value: String(list.length) },
                    { label: 'Total Expenses', value: fmt(total) },
                ],
                filterOptions: categories,
                chartData: Object.keys(monthlyMap).sort().map((k) => monthlyMap[k]),
                chartValueLabel: 'Expenses',
            };
        }

        // 3. Income vs Expense
        case 'income-vs-expense': {
            const inc = filterByDateRange(incomes.filter((r) => !isTransferRecord(r)), fromDate, toDate, (r) => r.date || r.income_date || r.created_at);
            const exp = filterByDateRange(expenses.filter((r) => !isTransferRecord(r)), fromDate, toDate, (r) => r.date || r.expense_date || r.created_at);
            const map = {};
            inc.forEach((r) => {
                const dt = r.date || r.income_date || r.created_at;
                const k = getMonthSortKey(dt);
                if (!map[k]) map[k] = { label: getMonthLabel(dt), income: 0, expense: 0 };
                map[k].income += safeNum(r.amount);
            });
            exp.forEach((r) => {
                const dt = r.date || r.expense_date || r.created_at;
                const k = getMonthSortKey(dt);
                if (!map[k]) map[k] = { label: getMonthLabel(dt), income: 0, expense: 0 };
                map[k].expense += safeNum(r.amount ?? r.expense_amount);
            });

            const rows = Object.keys(map).sort().map((k) => {
                const m = map[k];
                const net = m.income - m.expense;
                return {
                    period: m.label,
                    incomeDisplay: fmt(m.income),
                    expenseDisplay: fmt(m.expense),
                    savingsDisplay: fmt(net),
                    _income: m.income,
                    _expense: m.expense,
                    _savings: net,
                };
            });

            const totalInc = rows.reduce((s, r) => s + r._income, 0);
            const totalExp = rows.reduce((s, r) => s + r._expense, 0);
            const net = totalInc - totalExp;

            return {
                columns: [
                    { key: 'period', label: 'Period' },
                    { key: 'incomeDisplay', label: 'Income', align: 'right' },
                    { key: 'expenseDisplay', label: 'Expenses', align: 'right' },
                    { key: 'savingsDisplay', label: 'Remaining Savings', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Income', value: fmt(totalInc) },
                    { label: 'Total Expenses', value: fmt(totalExp) },
                    { label: 'Net Savings', value: fmt(net) },
                ],
                filterOptions: [],
                chartData: rows.map((r) => ({ label: r.period, value: r._income, secondaryValue: r._expense })),
                chartValueLabel: 'Income',
                chartSecondaryLabel: 'Expenses',
            };
        }

        // 4. Category-wise Expenses
        case 'category-expenses': {
            let list = filterByDateRange(expenses.filter((r) => !isTransferRecord(r)), fromDate, toDate, (r) => r.date || r.expense_date || r.created_at);
            const allCats = [...new Set(list.map((r) => r.category || r.category_name || 'General'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((r) => (r.category || r.category_name || 'General') === extraValue);
            }
            const catMap = {};
            list.forEach((r) => {
                const cat = r.category || r.category_name || 'General';
                if (!catMap[cat]) catMap[cat] = { category: cat, count: 0, total: 0 };
                catMap[cat].count += 1;
                catMap[cat].total += safeNum(r.amount ?? r.expense_amount);
            });
            const grandTotal = Object.values(catMap).reduce((s, c) => s + c.total, 0);
            const rows = Object.values(catMap)
                .sort((a, b) => b.total - a.total)
                .map((c) => ({
                    category: c.category,
                    count: String(c.count),
                    share: grandTotal > 0 ? `${((c.total / grandTotal) * 100).toFixed(1)}%` : '0.0%',
                    totalDisplay: fmt(c.total),
                    _total: c.total,
                }));

            return {
                columns: [
                    { key: 'category', label: 'Category' },
                    { key: 'count', label: 'Entries', align: 'right' },
                    { key: 'share', label: 'Share', align: 'right' },
                    { key: 'totalDisplay', label: 'Total Spent', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Categories', value: String(rows.length) },
                    { label: 'Total Expenses', value: fmt(grandTotal) },
                ],
                filterOptions: allCats,
                chartData: rows.map((r) => ({ label: r.category, value: r._total })),
                chartValueLabel: 'Expenses',
            };
        }

        // 5. Income Source Analysis
        case 'income-source-analysis': {
            let list = filterByDateRange(incomes.filter((r) => !isTransferRecord(r)), fromDate, toDate, (r) => r.date || r.income_date || r.created_at);
            const allSources = [...new Set(list.map((r) => r.source || r.title || r.category || 'Other'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((r) => (r.source || r.title || r.category || 'Other') === extraValue);
            }
            const srcMap = {};
            list.forEach((r) => {
                const src = r.source || r.title || r.category || 'Other';
                if (!srcMap[src]) srcMap[src] = { source: src, count: 0, total: 0 };
                srcMap[src].count += 1;
                srcMap[src].total += safeNum(r.amount);
            });
            const grandTotal = Object.values(srcMap).reduce((s, c) => s + c.total, 0);
            const rows = Object.values(srcMap)
                .sort((a, b) => b.total - a.total)
                .map((c) => ({
                    source: c.source,
                    count: String(c.count),
                    share: grandTotal > 0 ? `${((c.total / grandTotal) * 100).toFixed(1)}%` : '0.0%',
                    totalDisplay: fmt(c.total),
                    _total: c.total,
                }));

            return {
                columns: [
                    { key: 'source', label: 'Income Source' },
                    { key: 'count', label: 'Entries', align: 'right' },
                    { key: 'share', label: 'Share', align: 'right' },
                    { key: 'totalDisplay', label: 'Total Income', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Sources', value: String(rows.length) },
                    { label: 'Total Income', value: fmt(grandTotal) },
                ],
                filterOptions: allSources,
                chartData: rows.map((r) => ({ label: r.source, value: r._total })),
                chartValueLabel: 'Income',
            };
        }

        // 6. Account Balance Report
        case 'account-balance': {
            let list = Array.isArray(accounts) ? accounts : [];
            const accNames = [...new Set(list.map((a) => a.name || a.account_name || 'Account'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((a) => (a.name || a.account_name || 'Account') === extraValue);
            }
            const totalBal = list.reduce((s, a) => s + safeNum(a.balance), 0);
            const rows = list.map((a) => ({
                name: a.name || a.account_name || 'Account',
                type: a.type || a.account_type || 'Bank / Wallet',
                balanceDisplay: fmt(a.balance),
                _balance: safeNum(a.balance),
            }));

            return {
                columns: [
                    { key: 'name', label: 'Account Name' },
                    { key: 'type', label: 'Account Type' },
                    { key: 'balanceDisplay', label: 'Balance', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Accounts', value: String(rows.length) },
                    { label: 'Total Available Balance', value: fmt(totalBal) },
                ],
                filterOptions: accNames,
                chartData: rows.map((r) => ({ label: r.name, value: Math.max(0, r._balance) })),
                chartValueLabel: 'Balance',
            };
        }

        // 7. Budget vs Actual
        case 'budget-vs-actual': {
            const expList = filterByDateRange(expenses.filter((r) => !isTransferRecord(r)), fromDate, toDate, (r) => r.date || r.expense_date || r.created_at);
            const spentByCat = {};
            expList.forEach((r) => {
                const cat = r.category || r.category_name || 'General';
                spentByCat[cat] = (spentByCat[cat] || 0) + safeNum(r.amount ?? r.expense_amount);
            });

            let budgetList = Array.isArray(budgets) ? [...budgets] : [];
            if (budgetList.length === 0 && safeNum(globalBudget) > 0) {
                const totalSpent = Object.values(spentByCat).reduce((s, v) => s + v, 0);
                budgetList = [{ category: 'Overall Monthly Budget', amount: safeNum(globalBudget), _spentOverride: totalSpent }];
            }

            const allCats = [...new Set(budgetList.map((b) => b.category || b.name || 'General'))];
            if (extraValue && extraValue !== 'all') {
                budgetList = budgetList.filter((b) => (b.category || b.name || 'General') === extraValue);
            }

            const rows = budgetList.map((b) => {
                const cat = b.category || b.name || 'General';
                const allocated = safeNum(b.amount ?? b.limit ?? b.budget_amount);
                const actual = b._spentOverride !== undefined ? b._spentOverride : (spentByCat[cat] || 0);
                const remaining = allocated - actual;
                const util = allocated > 0 ? `${((actual / allocated) * 100).toFixed(1)}%` : '0.0%';
                return {
                    category: cat,
                    allocatedDisplay: fmt(allocated),
                    actualDisplay: fmt(actual),
                    remainingDisplay: fmt(remaining),
                    util,
                    _allocated: allocated,
                    _actual: actual,
                };
            });

            const totalAlloc = rows.reduce((s, r) => s + r._allocated, 0);
            const totalActual = rows.reduce((s, r) => s + r._actual, 0);

            return {
                columns: [
                    { key: 'category', label: 'Category' },
                    { key: 'allocatedDisplay', label: 'Allocated Budget', align: 'right' },
                    { key: 'actualDisplay', label: 'Actual Expenses', align: 'right' },
                    { key: 'remainingDisplay', label: 'Remaining', align: 'right' },
                    { key: 'util', label: 'Utilization', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Allocated', value: fmt(totalAlloc) },
                    { label: 'Total Actual Spent', value: fmt(totalActual) },
                    { label: 'Remaining Budget', value: fmt(totalAlloc - totalActual) },
                ],
                filterOptions: allCats,
                chartData: rows.map((r) => ({ label: r.category, value: r._allocated, secondaryValue: r._actual })),
                chartValueLabel: 'Allocated',
                chartSecondaryLabel: 'Actual',
            };
        }

        // 8. Savings Report
        case 'savings-report': {
            const inc = filterByDateRange(incomes.filter((r) => !isTransferRecord(r)), fromDate, toDate, (r) => r.date || r.income_date || r.created_at);
            const exp = filterByDateRange(expenses.filter((r) => !isTransferRecord(r)), fromDate, toDate, (r) => r.date || r.expense_date || r.created_at);
            const map = {};
            inc.forEach((r) => {
                const dt = r.date || r.income_date || r.created_at;
                const k = getMonthSortKey(dt);
                if (!map[k]) map[k] = { label: getMonthLabel(dt), income: 0, expense: 0 };
                map[k].income += safeNum(r.amount);
            });
            exp.forEach((r) => {
                const dt = r.date || r.expense_date || r.created_at;
                const k = getMonthSortKey(dt);
                if (!map[k]) map[k] = { label: getMonthLabel(dt), income: 0, expense: 0 };
                map[k].expense += safeNum(r.amount ?? r.expense_amount);
            });

            const rows = Object.keys(map).sort().map((k) => {
                const m = map[k];
                const net = m.income - m.expense;
                const rate = m.income > 0 ? `${((net / m.income) * 100).toFixed(1)}%` : '0.0%';
                return {
                    period: m.label,
                    incomeDisplay: fmt(m.income),
                    expenseDisplay: fmt(m.expense),
                    netSavingsDisplay: fmt(net),
                    savingsRate: rate,
                    _net: net,
                    _income: m.income,
                    _expense: m.expense,
                };
            });

            const totalInc = rows.reduce((s, r) => s + r._income, 0);
            const totalExp = rows.reduce((s, r) => s + r._expense, 0);
            const totalNet = totalInc - totalExp;
            const totalSavedBuckets = (Array.isArray(savings) ? savings : []).reduce((s, item) => s + safeNum(item.current_amount ?? item.amount), 0);

            return {
                columns: [
                    { key: 'period', label: 'Period' },
                    { key: 'incomeDisplay', label: 'Income', align: 'right' },
                    { key: 'expenseDisplay', label: 'Expenses', align: 'right' },
                    { key: 'netSavingsDisplay', label: 'Net Savings', align: 'right' },
                    { key: 'savingsRate', label: 'Savings Rate', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Net Savings (Period)', value: fmt(totalNet) },
                    { label: 'Dedicated Savings Accounts', value: fmt(totalSavedBuckets) },
                ],
                filterOptions: [],
                chartData: rows.map((r) => ({ label: r.period, value: r._net })),
                chartValueLabel: 'Net Savings',
            };
        }

        // 9. Financial Goals Report
        case 'financial-goals': {
            let list = Array.isArray(goals) ? goals : [];
            const mapped = list.map((g) => {
                const target = safeNum(g.target_amount ?? g.goal_amount);
                const saved = safeNum(g.current_amount ?? g.saved_amount);
                const remaining = Math.max(0, target - saved);
                const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
                const status = pct >= 100 ? 'Completed' : (saved > 0 ? 'In Progress' : 'Not Started');
                return {
                    title: g.title || g.name || 'Financial Goal',
                    targetDisplay: fmt(target),
                    savedDisplay: fmt(saved),
                    remainingDisplay: fmt(remaining),
                    progress: `${pct.toFixed(1)}%`,
                    status,
                    _target: target,
                    _saved: saved,
                };
            });
            const statuses = [...new Set(mapped.map((m) => m.status))];
            const filtered = extraValue && extraValue !== 'all' ? mapped.filter((m) => m.status === extraValue) : mapped;

            const totalTarget = filtered.reduce((s, r) => s + r._target, 0);
            const totalSaved = filtered.reduce((s, r) => s + r._saved, 0);

            return {
                columns: [
                    { key: 'title', label: 'Goal' },
                    { key: 'targetDisplay', label: 'Goal Amount', align: 'right' },
                    { key: 'savedDisplay', label: 'Saved', align: 'right' },
                    { key: 'remainingDisplay', label: 'Remaining', align: 'right' },
                    { key: 'progress', label: 'Progress', align: 'right' },
                    { key: 'status', label: 'Status' },
                ],
                rows: filtered,
                summaryItems: [
                    { label: 'Total Target', value: fmt(totalTarget) },
                    { label: 'Total Saved', value: fmt(totalSaved) },
                    { label: 'Total Remaining', value: fmt(Math.max(0, totalTarget - totalSaved)) },
                ],
                filterOptions: statuses,
                chartData: filtered.map((r) => ({ label: r.title, value: r._saved, secondaryValue: r._target })),
                chartValueLabel: 'Saved',
                chartSecondaryLabel: 'Target',
            };
        }

        // 10. Net Worth Report (numeric only — avoids backend string concatenation bug)
        case 'net-worth': {
            const totalAccounts = (Array.isArray(accounts) ? accounts : []).reduce((s, a) => s + safeNum(a.balance), 0);
            const totalInvestments = (Array.isArray(investments) ? investments : []).reduce((s, i) => s + safeNum(i.current_value ?? i.amount_invested), 0);
            const totalProperties = (Array.isArray(properties) ? properties : []).reduce((s, p) => s + safeNum(p.security_deposit ?? p.current_value), 0);
            const totalReceivables = (Array.isArray(peopleTransactions) ? peopleTransactions : [])
                .filter((t) => String(t.type).toLowerCase() === 'lent' && String(t.status || '').toLowerCase() !== 'settled')
                .reduce((s, t) => s + safeNum(t.amount), 0);

            const totalDebts = (Array.isArray(debts) ? debts : []).reduce(
                (s, d) => s + Math.max(0, safeNum(d.amount) - safeNum(d.amount_paid)),
                0,
            );
            const totalPayables = (Array.isArray(peopleTransactions) ? peopleTransactions : [])
                .filter((t) => String(t.type).toLowerCase() === 'borrowed' && String(t.status || '').toLowerCase() !== 'settled')
                .reduce((s, t) => s + safeNum(t.amount), 0);

            const totalAssets = totalAccounts + totalInvestments + totalProperties + totalReceivables;
            const totalLiabilities = totalDebts + totalPayables;
            const netWorth = totalAssets - totalLiabilities;

            const hasSourceRecords = [accounts, investments, properties, debts, peopleTransactions]
                .some(source => Array.isArray(source) && source.length > 0);
            const rows = hasSourceRecords ? [
                { component: 'Bank & Cash Accounts', category: 'Asset', amountDisplay: fmt(totalAccounts), _val: totalAccounts },
                { component: 'Investments (Current Value)', category: 'Asset', amountDisplay: fmt(totalInvestments), _val: totalInvestments },
                { component: 'Property Deposits / Assets', category: 'Asset', amountDisplay: fmt(totalProperties), _val: totalProperties },
                { component: 'Receivables (Lent)', category: 'Asset', amountDisplay: fmt(totalReceivables), _val: totalReceivables },
                { component: 'Loans & Debts Outstanding', category: 'Liability', amountDisplay: fmt(totalDebts), _val: totalDebts },
                { component: 'Payables (Borrowed)', category: 'Liability', amountDisplay: fmt(totalPayables), _val: totalPayables },
            ] : [];

            return {
                columns: [
                    { key: 'component', label: 'Component' },
                    { key: 'category', label: 'Classification' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Assets', value: fmt(totalAssets) },
                    { label: 'Total Liabilities', value: fmt(totalLiabilities) },
                    { label: 'Calculated Net Worth', value: fmt(netWorth) },
                ],
                filterOptions: [],
                chartData: [
                    { label: 'Total Assets', value: Math.max(0, totalAssets) },
                    { label: 'Total Liabilities', value: Math.max(0, totalLiabilities) },
                    { label: 'Net Worth', value: Math.max(0, netWorth) },
                ],
                chartValueLabel: 'Amount',
            };
        }

        // 11. Investment Portfolio
        case 'investment-portfolio': {
            let list = Array.isArray(investments) ? investments : [];
            const types = [...new Set(list.map((i) => i.type || i.category || 'Other'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((i) => (i.type || i.category || 'Other') === extraValue);
            }
            const rows = list.map((i) => {
                const invested = safeNum(i.amount_invested ?? i.invested_amount);
                const current = safeNum(i.current_value);
                return {
                    name: i.name || i.title || 'Holding',
                    type: i.type || i.category || 'Asset',
                    investedDisplay: fmt(invested),
                    currentDisplay: fmt(current),
                    gainDisplay: fmt(current - invested),
                    _current: current,
                    _invested: invested,
                };
            });
            const totalInvested = rows.reduce((s, r) => s + r._invested, 0);
            const totalCurrent = rows.reduce((s, r) => s + r._current, 0);

            return {
                columns: [
                    { key: 'name', label: 'Holding' },
                    { key: 'type', label: 'Type' },
                    { key: 'investedDisplay', label: 'Invested', align: 'right' },
                    { key: 'currentDisplay', label: 'Current Value', align: 'right' },
                    { key: 'gainDisplay', label: 'Gain / Loss', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Invested', value: fmt(totalInvested) },
                    { label: 'Current Portfolio Value', value: fmt(totalCurrent) },
                ],
                filterOptions: types,
                chartData: rows.map((r) => ({ label: r.name, value: r._current })),
                chartValueLabel: 'Current Value',
            };
        }

        // 12. Investment Performance
        case 'investment-performance': {
            let list = Array.isArray(investments) ? investments : [];
            const types = [...new Set(list.map((i) => i.type || i.category || 'Other'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((i) => (i.type || i.category || 'Other') === extraValue);
            }
            const rows = list.map((i) => {
                const invested = safeNum(i.amount_invested ?? i.invested_amount);
                const current = safeNum(i.current_value);
                const pnl = current - invested;
                const returnPct = invested > 0 ? (pnl / invested) * 100 : 0;
                return {
                    name: i.name || i.title || 'Holding',
                    investedDisplay: fmt(invested),
                    currentDisplay: fmt(current),
                    pnlDisplay: fmt(pnl),
                    returnPct: `${returnPct >= 0 ? '+' : ''}${returnPct.toFixed(2)}%`,
                    _pnl: pnl,
                    _invested: invested,
                    _current: current,
                };
            });
            const totalInvested = rows.reduce((s, r) => s + r._invested, 0);
            const totalCurrent = rows.reduce((s, r) => s + r._current, 0);
            const totalPnl = totalCurrent - totalInvested;
            const totalPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

            return {
                columns: [
                    { key: 'name', label: 'Holding' },
                    { key: 'investedDisplay', label: 'Invested', align: 'right' },
                    { key: 'currentDisplay', label: 'Current Value', align: 'right' },
                    { key: 'pnlDisplay', label: 'Profit / Loss', align: 'right' },
                    { key: 'returnPct', label: 'Return %', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Profit / Loss', value: fmt(totalPnl) },
                    { label: 'Overall Return', value: `${totalPct >= 0 ? '+' : ''}${totalPct.toFixed(2)}%` },
                ],
                notice: rows.length > 0 ? 'Historical time-series snapshots are not provided by the backend; showing current holding performance.' : '',
                filterOptions: types,
                chartData: rows.map((r) => ({ label: r.name, value: r._invested, secondaryValue: r._current })),
                chartValueLabel: 'Invested',
                chartSecondaryLabel: 'Current Value',
            };
        }

        // 13. Tax & Deductions Report
        case 'tax-deductions-summary': {
            let list = Array.isArray(taxRecords) ? taxRecords : [];
            if (financialYear && financialYear !== 'all') {
                list = list.filter((r) => r.tax_year === financialYear);
            }
            const rows = list
                .map((rec) => {
                    const state = parseTaxRecordToFormState(rec);
                    if (extraValue && extraValue !== 'all' && state.regime !== extraValue) return null;
                    const calc = calculateTaxFromState({ taxYear: rec.tax_year, state });
                    const eligibleDed = calc.exemptionBreakdown.totalExemptions + calc.deductionBreakdown.totalDeductions;
                    return {
                        fy: `FY ${rec.tax_year} (${getAssessmentYearLabel(rec.tax_year)})`,
                        regime: state.regime === 'old' ? 'Old Regime' : 'New Regime',
                        grossDisplay: fmt(calc.incomeBreakdown.totalGrossIncome),
                        deductionsDisplay: fmt(eligibleDed),
                        taxableDisplay: fmt(calc.totalTaxableIncome),
                        taxDisplay: fmt(calc.totalTaxLiability),
                        _tax: calc.totalTaxLiability,
                        _taxable: calc.totalTaxableIncome,
                    };
                })
                .filter(Boolean);

            const totalTax = rows.reduce((s, r) => s + r._tax, 0);

            return {
                columns: [
                    { key: 'fy', label: 'Financial Year' },
                    { key: 'regime', label: 'Regime' },
                    { key: 'grossDisplay', label: 'Gross Income', align: 'right' },
                    { key: 'deductionsDisplay', label: 'Eligible Deductions', align: 'right' },
                    { key: 'taxableDisplay', label: 'Taxable Income', align: 'right' },
                    { key: 'taxDisplay', label: 'Estimated Tax', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Tax Years', value: String(rows.length) },
                    { label: 'Total Estimated Tax', value: fmt(totalTax) },
                ],
                filterOptions: ['new', 'old'],
                chartData: rows.map((r) => ({ label: r.fy, value: r._taxable, secondaryValue: r._tax })),
                chartValueLabel: 'Taxable Income',
                chartSecondaryLabel: 'Estimated Tax',
            };
        }

        // 14. TDS & Tax Payment Report
        case 'tds-tax-payments': {
            let list = Array.isArray(taxRecords) ? taxRecords : [];
            if (financialYear && financialYear !== 'all') {
                list = list.filter((r) => r.tax_year === financialYear);
            }
            const rows = list.map((rec) => {
                const state = parseTaxRecordToFormState(rec);
                const calc = calculateTaxFromState({ taxYear: rec.tax_year, state });
                return {
                    fy: `FY ${rec.tax_year}`,
                    tdsDisplay: fmt(calc.paymentBreakdown.tds),
                    advanceDisplay: fmt(calc.paymentBreakdown.advanceTax),
                    selfDisplay: fmt(calc.paymentBreakdown.selfAssessmentTax),
                    totalPaidDisplay: fmt(calc.paymentBreakdown.totalTaxPaid),
                    dueDisplay: fmt(calc.remainingTaxPayable),
                    refundDisplay: fmt(calc.potentialRefund),
                    _paid: calc.paymentBreakdown.totalTaxPaid,
                    _due: calc.remainingTaxPayable,
                };
            });

            const totalPaid = rows.reduce((s, r) => s + r._paid, 0);
            const totalDue = rows.reduce((s, r) => s + r._due, 0);

            return {
                columns: [
                    { key: 'fy', label: 'Financial Year' },
                    { key: 'tdsDisplay', label: 'TDS', align: 'right' },
                    { key: 'advanceDisplay', label: 'Advance Tax', align: 'right' },
                    { key: 'selfDisplay', label: 'Self-Assessment', align: 'right' },
                    { key: 'totalPaidDisplay', label: 'Total Paid', align: 'right' },
                    { key: 'dueDisplay', label: 'Due Amount', align: 'right' },
                    { key: 'refundDisplay', label: 'Potential Refund', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Tax Paid', value: fmt(totalPaid) },
                    { label: 'Total Due Amount', value: fmt(totalDue) },
                ],
                filterOptions: [],
                chartData: rows.map((r) => ({ label: r.fy, value: r._paid, secondaryValue: r._due })),
                chartValueLabel: 'Total Paid',
                chartSecondaryLabel: 'Due Amount',
            };
        }

        // 15. Transaction Statement
        case 'transaction-statement': {
            let list = filterByDateRange(
                Array.isArray(transactions) ? transactions : [],
                fromDate,
                toDate,
                (r) => r.date || r.created_at,
            );
            const cats = [...new Set(list.map((t) => t.category || 'Other'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((t) => (t.category || 'Other') === extraValue);
            }
            const totalAmt = list.reduce((s, t) => s + safeNum(t.amount), 0);
            const monthlyMap = {};
            list.forEach((t) => {
                const dt = t.date || t.created_at;
                const k = getMonthSortKey(dt);
                if (!monthlyMap[k]) monthlyMap[k] = { label: getMonthLabel(dt), value: 0 };
                monthlyMap[k].value += safeNum(t.amount);
            });

            return {
                columns: [
                    { key: 'date', label: 'Date' },
                    { key: 'title', label: 'Description' },
                    { key: 'type', label: 'Type' },
                    { key: 'category', label: 'Category' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                ],
                rows: list.map((t) => ({
                    date: formatDateDisplay(t.date || t.created_at),
                    title: t.title || t.name || 'Transaction',
                    type: t.type || 'Entry',
                    category: t.category || 'Other',
                    amountDisplay: fmt(t.amount),
                })),
                summaryItems: [
                    { label: 'Total Transactions', value: String(list.length) },
                    { label: 'Total Volume', value: fmt(totalAmt) },
                ],
                filterOptions: cats,
                chartData: Object.keys(monthlyMap).sort().map((k) => monthlyMap[k]),
                chartValueLabel: 'Volume',
            };
        }

        // 16. Receivables Report
        case 'receivables-report': {
            let list = filterByDateRange(
                (Array.isArray(peopleTransactions) ? peopleTransactions : []).filter((t) => String(t.type).toLowerCase() === 'lent'),
                fromDate,
                toDate,
                (r) => r.date || r.created_at,
            );
            const mapped = list.map((t) => {
                const amt = safeNum(t.amount);
                const settled = String(t.status || '').toLowerCase() === 'settled';
                const received = settled ? amt : safeNum(t.amount_paid);
                const outstanding = Math.max(0, amt - received);
                const status = outstanding <= 0 ? 'Settled' : 'Pending';
                return {
                    person: t.person_name || t.name || t.contact_name || 'Contact',
                    date: formatDateDisplay(t.date || t.created_at),
                    totalDisplay: fmt(amt),
                    receivedDisplay: fmt(received),
                    outstandingDisplay: fmt(outstanding),
                    status,
                    _outstanding: outstanding,
                };
            });
            const statuses = [...new Set(mapped.map((m) => m.status))];
            const filtered = extraValue && extraValue !== 'all' ? mapped.filter((m) => m.status === extraValue) : mapped;
            const totalOut = filtered.reduce((s, r) => s + r._outstanding, 0);

            return {
                columns: [
                    { key: 'date', label: 'Date' },
                    { key: 'person', label: 'Person' },
                    { key: 'totalDisplay', label: 'To Receive', align: 'right' },
                    { key: 'receivedDisplay', label: 'Received', align: 'right' },
                    { key: 'outstandingDisplay', label: 'Outstanding', align: 'right' },
                    { key: 'status', label: 'Status' },
                ],
                rows: filtered,
                summaryItems: [
                    { label: 'Total Records', value: String(filtered.length) },
                    { label: 'Total Outstanding', value: fmt(totalOut) },
                ],
                filterOptions: statuses,
                chartData: filtered.map((r) => ({ label: r.person, value: r._outstanding })),
                chartValueLabel: 'Outstanding',
            };
        }

        // 17. Payables Report
        case 'payables-report': {
            const borrowed = filterByDateRange(
                (Array.isArray(peopleTransactions) ? peopleTransactions : []).filter((t) => String(t.type).toLowerCase() === 'borrowed'),
                fromDate,
                toDate,
                (r) => r.date || r.created_at,
            ).map((t) => {
                const amt = safeNum(t.amount);
                const settled = String(t.status || '').toLowerCase() === 'settled';
                const paid = settled ? amt : safeNum(t.amount_paid);
                const outstanding = Math.max(0, amt - paid);
                return {
                    party: t.person_name || t.name || t.contact_name || 'Contact',
                    kind: 'Personal Borrowed',
                    totalDisplay: fmt(amt),
                    paidDisplay: fmt(paid),
                    outstandingDisplay: fmt(outstanding),
                    status: outstanding <= 0 ? 'Settled' : 'Pending',
                    _outstanding: outstanding,
                };
            });

            const debtRows = (Array.isArray(debts) ? debts : []).map((d) => {
                const amt = safeNum(d.amount);
                const paid = safeNum(d.amount_paid);
                const outstanding = Math.max(0, amt - paid);
                return {
                    party: d.name || d.lender || d.title || 'Loan / Debt',
                    kind: 'Debt / Loan',
                    totalDisplay: fmt(amt),
                    paidDisplay: fmt(paid),
                    outstandingDisplay: fmt(outstanding),
                    status: outstanding <= 0 ? 'Settled' : 'Pending',
                    _outstanding: outstanding,
                };
            });

            const combined = [...borrowed, ...debtRows];
            const statuses = [...new Set(combined.map((m) => m.status))];
            const filtered = extraValue && extraValue !== 'all' ? combined.filter((m) => m.status === extraValue) : combined;
            const totalOut = filtered.reduce((s, r) => s + r._outstanding, 0);

            return {
                columns: [
                    { key: 'party', label: 'Lender / Counterparty' },
                    { key: 'kind', label: 'Type' },
                    { key: 'totalDisplay', label: 'Total Payable', align: 'right' },
                    { key: 'paidDisplay', label: 'Paid', align: 'right' },
                    { key: 'outstandingDisplay', label: 'Outstanding', align: 'right' },
                    { key: 'status', label: 'Status' },
                ],
                rows: filtered,
                summaryItems: [
                    { label: 'Total Obligations', value: String(filtered.length) },
                    { label: 'Total Outstanding Payables', value: fmt(totalOut) },
                ],
                filterOptions: statuses,
                chartData: filtered.map((r) => ({ label: r.party, value: r._outstanding })),
                chartValueLabel: 'Outstanding',
            };
        }

        // 18. Personal Lending Statement
        case 'personal-lending-statement': {
            let list = filterByDateRange(
                Array.isArray(peopleTransactions) ? peopleTransactions : [],
                fromDate,
                toDate,
                (r) => r.date || r.created_at,
            );
            const mapped = list.map((t) => ({
                date: formatDateDisplay(t.date || t.created_at),
                person: t.person_name || t.name || t.contact_name || 'Contact',
                type: String(t.type || '').toLowerCase() === 'lent' ? 'Lent' : 'Borrowed',
                amountDisplay: fmt(t.amount),
                status: String(t.status || '').toLowerCase() === 'settled' ? 'Settled' : 'Open',
                _amount: safeNum(t.amount),
            }));
            const statuses = [...new Set(mapped.map((m) => m.status))];
            const filtered = extraValue && extraValue !== 'all' ? mapped.filter((m) => m.status === extraValue) : mapped;

            const totalLent = filtered.filter((r) => r.type === 'Lent').reduce((s, r) => s + r._amount, 0);
            const totalBorrowed = filtered.filter((r) => r.type === 'Borrowed').reduce((s, r) => s + r._amount, 0);

            return {
                columns: [
                    { key: 'date', label: 'Date' },
                    { key: 'person', label: 'Person' },
                    { key: 'type', label: 'Direction' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                    { key: 'status', label: 'Status' },
                ],
                rows: filtered,
                summaryItems: [
                    { label: 'Total Lent', value: fmt(totalLent) },
                    { label: 'Total Borrowed', value: fmt(totalBorrowed) },
                    { label: 'Net Position', value: fmt(totalLent - totalBorrowed) },
                ],
                filterOptions: statuses,
                chartData: [
                    { label: 'Lent', value: totalLent },
                    { label: 'Borrowed', value: totalBorrowed },
                ],
                chartValueLabel: 'Amount',
            };
        }

        // 19. Split & Collect Report
        case 'split-collect-report': {
            let list = filterByDateRange(
                Array.isArray(splits) ? splits : [],
                fromDate,
                toDate,
                (r) => r.date || r.created_at,
            );
            const mapped = list.map((sp) => {
                const total = safeNum(sp.total_amount ?? sp.amount);
                const collected = safeNum(sp.collected_amount ?? sp.settled_amount ?? 0);
                const pending = Math.max(0, total - collected);
                const status = pending <= 0 ? 'Settled' : 'Pending';
                return {
                    title: sp.title || sp.name || 'Shared Expense',
                    date: formatDateDisplay(sp.date || sp.created_at),
                    totalDisplay: fmt(total),
                    collectedDisplay: fmt(collected),
                    pendingDisplay: fmt(pending),
                    status,
                    _total: total,
                    _collected: collected,
                    _pending: pending,
                };
            });
            const statuses = [...new Set(mapped.map((m) => m.status))];
            const filtered = extraValue && extraValue !== 'all' ? mapped.filter((m) => m.status === extraValue) : mapped;

            const totalShared = filtered.reduce((s, r) => s + r._total, 0);
            const totalPending = filtered.reduce((s, r) => s + r._pending, 0);

            return {
                columns: [
                    { key: 'date', label: 'Date' },
                    { key: 'title', label: 'Group / Expense' },
                    { key: 'totalDisplay', label: 'Total Shared', align: 'right' },
                    { key: 'collectedDisplay', label: 'Collected', align: 'right' },
                    { key: 'pendingDisplay', label: 'Pending', align: 'right' },
                    { key: 'status', label: 'Status' },
                ],
                rows: filtered,
                summaryItems: [
                    { label: 'Total Shared', value: fmt(totalShared) },
                    { label: 'Pending Settlements', value: fmt(totalPending) },
                ],
                filterOptions: statuses,
                chartData: filtered.map((r) => ({ label: r.title, value: r._collected, secondaryValue: r._pending })),
                chartValueLabel: 'Collected',
                chartSecondaryLabel: 'Pending',
            };
        }

        // 20. Purchase History
        case 'purchase-history': {
            let list = filterByDateRange(
                Array.isArray(purchases) ? purchases : [],
                fromDate,
                toDate,
                (r) => r.date || r.invoice_date || r.purchase_date || r.created_at,
            );
            const merchants = [...new Set(list.map((p) => p.merchant_name || p.shop_name || p.supplier_name || 'Store'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((p) => (p.merchant_name || p.shop_name || p.supplier_name || 'Store') === extraValue);
            }
            const totalSpent = list.reduce((s, p) => s + safeNum(p.total_amount ?? p.grand_total ?? p.amount), 0);

            const monthlyMap = {};
            list.forEach((p) => {
                const dt = p.date || p.invoice_date || p.purchase_date || p.created_at;
                const k = getMonthSortKey(dt);
                if (!monthlyMap[k]) monthlyMap[k] = { label: getMonthLabel(dt), value: 0 };
                monthlyMap[k].value += safeNum(p.total_amount ?? p.grand_total ?? p.amount);
            });

            return {
                columns: [
                    { key: 'date', label: 'Date' },
                    { key: 'merchant', label: 'Store / Merchant' },
                    { key: 'invoiceNo', label: 'Invoice #' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                ],
                rows: list.map((p) => ({
                    date: formatDateDisplay(p.date || p.invoice_date || p.purchase_date || p.created_at),
                    merchant: p.merchant_name || p.shop_name || p.supplier_name || 'Store',
                    invoiceNo: p.invoice_number || p.purchase_number || (p.id ? `INV-${p.id}` : '—'),
                    amountDisplay: fmt(p.total_amount ?? p.grand_total ?? p.amount),
                })),
                summaryItems: [
                    { label: 'Total Purchases', value: String(list.length) },
                    { label: 'Total Purchase Amount', value: fmt(totalSpent) },
                ],
                filterOptions: merchants,
                chartData: Object.keys(monthlyMap).sort().map((k) => monthlyMap[k]),
                chartValueLabel: 'Purchases',
            };
        }

        // 21. Loyalty Points Report
        case 'loyalty-points': {
            const merchants = Array.isArray(loyaltyMerchants) ? loyaltyMerchants : [];
            let rows = merchants.map((m) => {
                const earned = safeNum(m.points_earned ?? m.total_earned ?? m.points_balance ?? m.points);
                const redeemed = safeNum(m.points_redeemed ?? m.redeemed_points ?? 0);
                const available = safeNum(m.points_balance ?? m.available_points ?? Math.max(0, earned - redeemed));
                return {
                    merchant: m.merchant_name || m.shop_name || m.name || 'Merchant',
                    earned: String(earned),
                    redeemed: String(redeemed),
                    available: String(available),
                    _earned: earned,
                    _redeemed: redeemed,
                    _available: available,
                };
            });

            const totalEarned = rows.length > 0
                ? rows.reduce((s, r) => s + r._earned, 0)
                : safeNum(loyaltyWallet?.total_earned ?? loyaltyStats?.earned);
            const totalRedeemed = rows.length > 0
                ? rows.reduce((s, r) => s + r._redeemed, 0)
                : safeNum(loyaltyWallet?.total_redeemed ?? loyaltyStats?.redeemed);
            const totalAvailable = rows.length > 0
                ? rows.reduce((s, r) => s + r._available, 0)
                : safeNum(loyaltyWallet?.points_balance ?? loyaltyWallet?.balance ?? loyaltyStats?.available ?? Math.max(0, totalEarned - totalRedeemed));

            if (rows.length === 0 && (totalEarned > 0 || totalRedeemed > 0 || totalAvailable > 0)) {
                rows = [{
                    merchant: 'Loyalty Wallet',
                    earned: String(totalEarned),
                    redeemed: String(totalRedeemed),
                    available: String(totalAvailable),
                    _earned: totalEarned,
                    _redeemed: totalRedeemed,
                    _available: totalAvailable,
                }];
            }

            return {
                columns: [
                    { key: 'merchant', label: 'Merchant / Wallet' },
                    { key: 'earned', label: 'Earned Points', align: 'right' },
                    { key: 'redeemed', label: 'Redeemed Points', align: 'right' },
                    { key: 'available', label: 'Available Points', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Total Earned', value: `${totalEarned.toLocaleString('en-IN')} pts` },
                    { label: 'Total Redeemed', value: `${totalRedeemed.toLocaleString('en-IN')} pts` },
                    { label: 'Available Balance', value: `${totalAvailable.toLocaleString('en-IN')} pts` },
                ],
                filterOptions: [],
                chartData: rows.map((r) => ({ label: r.merchant, value: r._available, secondaryValue: r._redeemed })),
                chartValueLabel: 'Available',
                chartSecondaryLabel: 'Redeemed',
            };
        }

        // 22. Renewal Status Report
        case 'renewal-status': {
            let list = filterByDateRange(
                Array.isArray(renewals) ? renewals : [],
                fromDate,
                toDate,
                (r) => r.expiry_date || r.renewal_date || r.next_renewal_date || r.created_at,
            );
            const mapped = list.map((r) => {
                const status = computeRenewalStatus(r);
                const amt = safeNum(r.amount ?? r.cost ?? r.renewal_amount);
                return {
                    name: r.name || r.title || r.service_name || 'Renewal',
                    category: r.category || r.type || 'Subscription',
                    expiryDate: formatDateDisplay(r.expiry_date || r.renewal_date || r.next_renewal_date),
                    status,
                    amountDisplay: fmt(amt),
                    _amount: amt,
                };
            });
            const statuses = [...new Set(mapped.map((m) => m.status))];
            const filtered = extraValue && extraValue !== 'all' ? mapped.filter((m) => m.status === extraValue) : mapped;
            const activeCount = filtered.filter((r) => r.status === 'Active').length;
            const expiringCount = filtered.filter((r) => r.status === 'Expiring Soon').length;
            const expiredCount = filtered.filter((r) => r.status === 'Expired').length;

            return {
                columns: [
                    { key: 'name', label: 'Renewal Name' },
                    { key: 'category', label: 'Category' },
                    { key: 'expiryDate', label: 'Expiry Date' },
                    { key: 'status', label: 'Status' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                ],
                rows: filtered,
                summaryItems: [
                    { label: 'Active', value: String(activeCount) },
                    { label: 'Expiring Soon', value: String(expiringCount) },
                    { label: 'Expired', value: String(expiredCount) },
                ],
                filterOptions: statuses,
                chartData: [
                    { label: 'Active', value: activeCount },
                    { label: 'Expiring Soon', value: expiringCount },
                    { label: 'Expired', value: expiredCount },
                ],
                chartValueLabel: 'Count',
            };
        }

        // 23. Upcoming Renewal Costs
        case 'upcoming-renewal-costs': {
            let list = filterByDateRange(
                Array.isArray(renewals) ? renewals : [],
                fromDate,
                toDate,
                (r) => r.expiry_date || r.renewal_date || r.next_renewal_date || r.created_at,
            ).filter((r) => computeRenewalStatus(r) !== 'Expired');

            const cats = [...new Set(list.map((r) => r.category || r.type || 'Subscription'))];
            if (extraValue && extraValue !== 'all') {
                list = list.filter((r) => (r.category || r.type || 'Subscription') === extraValue);
            }
            const rows = list.map((r) => {
                const amt = safeNum(r.amount ?? r.cost ?? r.renewal_amount);
                return {
                    name: r.name || r.title || r.service_name || 'Renewal',
                    renewalDate: formatDateDisplay(r.expiry_date || r.renewal_date || r.next_renewal_date),
                    cycle: r.billing_cycle || r.frequency || 'Annual',
                    costDisplay: fmt(amt),
                    _cost: amt,
                };
            });
            const totalCost = rows.reduce((s, r) => s + r._cost, 0);

            return {
                columns: [
                    { key: 'name', label: 'Renewal' },
                    { key: 'renewalDate', label: 'Renewal Date' },
                    { key: 'cycle', label: 'Billing Cycle' },
                    { key: 'costDisplay', label: 'Expected Cost', align: 'right' },
                ],
                rows,
                summaryItems: [
                    { label: 'Upcoming Renewals', value: String(rows.length) },
                    { label: 'Expected Renewal Cost', value: fmt(totalCost) },
                ],
                filterOptions: cats,
                chartData: rows.map((r) => ({ label: r.name, value: r._cost })),
                chartValueLabel: 'Expected Cost',
            };
        }

        // 24. Bills & Scheduled Payments
        case 'bills-scheduled-payments': {
            let list = filterByDateRange(
                Array.isArray(plannedPayments) ? plannedPayments : [],
                fromDate,
                toDate,
                (r) => r.due_date || r.payment_date || r.date || r.created_at,
            );
            const nowKey = new Date().toISOString().slice(0, 10);
            const mapped = list.map((p) => {
                const rawStatus = String(p.status || '').toLowerCase();
                const dueKey = toDateKey(p.due_date || p.payment_date || p.date);
                let status = 'Upcoming';
                if (rawStatus === 'paid' || rawStatus === 'completed') status = 'Completed';
                else if (dueKey && dueKey < nowKey) status = 'Overdue';
                const amt = safeNum(p.amount);
                return {
                    title: p.title || p.name || p.description || 'Scheduled Payment',
                    dueDate: formatDateDisplay(p.due_date || p.payment_date || p.date),
                    category: p.category || 'Bill',
                    status,
                    amountDisplay: fmt(amt),
                    _amount: amt,
                };
            });
            const statuses = [...new Set(mapped.map((m) => m.status))];
            const filtered = extraValue && extraValue !== 'all' ? mapped.filter((m) => m.status === extraValue) : mapped;
            const overdueAmt = filtered.filter((r) => r.status === 'Overdue').reduce((s, r) => s + r._amount, 0);
            const upcomingAmt = filtered.filter((r) => r.status === 'Upcoming').reduce((s, r) => s + r._amount, 0);
            const completedAmt = filtered.filter((r) => r.status === 'Completed').reduce((s, r) => s + r._amount, 0);

            return {
                columns: [
                    { key: 'title', label: 'Bill / Payment' },
                    { key: 'dueDate', label: 'Due Date' },
                    { key: 'category', label: 'Category' },
                    { key: 'status', label: 'Status' },
                    { key: 'amountDisplay', label: 'Amount', align: 'right' },
                ],
                rows: filtered,
                summaryItems: [
                    { label: 'Upcoming', value: fmt(upcomingAmt) },
                    { label: 'Completed', value: fmt(completedAmt) },
                    { label: 'Overdue', value: fmt(overdueAmt) },
                ],
                filterOptions: statuses,
                chartData: [
                    { label: 'Upcoming', value: upcomingAmt },
                    { label: 'Completed', value: completedAmt },
                    { label: 'Overdue', value: overdueAmt },
                ],
                chartValueLabel: 'Amount',
            };
        }

        default:
            return {
                columns: [],
                rows: [],
                summaryItems: [],
                filterOptions: [],
                chartData: [],
                chartValueLabel: 'Amount',
            };
    }
}
