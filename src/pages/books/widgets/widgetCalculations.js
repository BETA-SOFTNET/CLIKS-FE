import { parseEntryAmount } from '../../../lib/bookEntry';
import { isTransferRecord, safeNum } from '../reports/reportDataBuilder';

export function toLocalDateKey(raw) {
    if (!raw) return '';
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.trim())) {
        return raw.trim().slice(0, 10);
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function getPeriodBounds(period = 'month', now = new Date()) {
    const end = toLocalDateKey(now);
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period === '7d') {
        d.setDate(d.getDate() - 6);
        return { start: toLocalDateKey(d), end };
    }
    if (period === '30d') {
        d.setDate(d.getDate() - 29);
        return { start: toLocalDateKey(d), end };
    }
    if (period === '90d' || period === '3m') {
        d.setDate(d.getDate() - 89);
        return { start: toLocalDateKey(d), end };
    }
    if (period === 'year') {
        return { start: `${now.getFullYear()}-01-01`, end };
    }
    if (period === 'all') {
        return { start: '', end: '' };
    }
    // default 'month'
    return { start: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`, end };
}

export function filterRecordsByPeriod(records = [], period = 'month', now = new Date()) {
    const valid = (Array.isArray(records) ? records : []).filter((r) => !isTransferRecord(r));
    if (period === 'all') return valid;
    const { start, end } = getPeriodBounds(period, now);
    return valid.filter((r) => {
        const key = toLocalDateKey(r.date || r.expense_date || r.income_date || r.created_at);
        if (!key) return false;
        if (start && key < start) return false;
        if (end && key > end) return false;
        return true;
    });
}

// 1. Financial Overview
export function calcFinancialOverview({ accounts = [], incomes = [], expenses = [], period = 'month', now = new Date() }) {
    const availableBalance = (Array.isArray(accounts) ? accounts : []).reduce((s, a) => s + safeNum(a.balance), 0);
    const incList = filterRecordsByPeriod(incomes, period, now);
    const expList = filterRecordsByPeriod(expenses, period, now);
    const totalIncome = incList.reduce((s, r) => s + safeNum(r.amount ?? r.income_amount), 0);
    const totalExpenses = expList.reduce((s, r) => s + safeNum(r.amount ?? r.expense_amount), 0);
    const netSavings = totalIncome - totalExpenses;

    const incomePct = totalIncome > 0 ? 100 : 0;
    const expensePct = totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : (totalExpenses > 0 ? 100 : 0);
    const savingsPct = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

    return {
        availableBalance,
        totalIncome,
        totalExpenses,
        netSavings,
        incomePct,
        expensePct,
        savingsPct,
    };
}

// 2. Balance Trend
export function calcBalanceTrend({ accounts = [], incomes = [], expenses = [], period = '30d', now = new Date() }) {
    const currentBalance = (Array.isArray(accounts) ? accounts : []).reduce((s, a) => s + safeNum(a.balance), 0);
    const validInc = (Array.isArray(incomes) ? incomes : []).filter((r) => !isTransferRecord(r));
    const validExp = (Array.isArray(expenses) ? expenses : []).filter((r) => !isTransferRecord(r));

    const netByDate = {};
    let hasAnyTx = false;
    validInc.forEach((r) => {
        const k = toLocalDateKey(r.date || r.income_date || r.created_at);
        if (!k) return;
        hasAnyTx = true;
        netByDate[k] = (netByDate[k] || 0) + safeNum(r.amount ?? r.income_amount);
    });
    validExp.forEach((r) => {
        const k = toLocalDateKey(r.date || r.expense_date || r.created_at);
        if (!k) return;
        hasAnyTx = true;
        netByDate[k] = (netByDate[k] || 0) - safeNum(r.amount ?? r.expense_amount);
    });

    if (!hasAnyTx) {
        return {
            currentBalance,
            previousBalance: null,
            percentageChange: null,
            series: [],
            hasHistory: false,
        };
    }

    const { start, end } = getPeriodBounds(period, now);
    const allDates = Object.keys(netByDate).sort();
    const effectiveStart = start || allDates[0];
    const effectiveEnd = end || toLocalDateKey(now);

    // Reconstruct backwards from currentBalance through effectiveEnd down to effectiveStart
    let running = currentBalance;
    const afterEndNet = allDates
        .filter((d) => d > effectiveEnd)
        .reduce((s, d) => s + netByDate[d], 0);
    running -= afterEndNet;

    const periodDates = allDates.filter((d) => d >= effectiveStart && d <= effectiveEnd);
    const seriesDesc = [];
    for (let i = periodDates.length - 1; i >= 0; i -= 1) {
        const d = periodDates[i];
        seriesDesc.push({ date: d, balance: running });
        running -= netByDate[d];
    }

    const previousBalance = running;
    const series = seriesDesc.reverse();
    const percentageChange = previousBalance !== 0
        ? ((currentBalance - previousBalance) / Math.abs(previousBalance)) * 100
        : null;

    return {
        currentBalance,
        previousBalance,
        percentageChange,
        series,
        hasHistory: series.length > 0,
    };
}

// 3. Expenses Structure
export function calcExpensesStructure({ expenses = [], period = 'month', now = new Date() }) {
    const list = filterRecordsByPeriod(expenses, period, now);
    const map = {};
    list.forEach((r) => {
        const cat = r.category || r.category_name || 'General';
        map[cat] = (map[cat] || 0) + safeNum(r.amount ?? r.expense_amount);
    });
    const totalExpenses = Object.values(map).reduce((s, v) => s + v, 0);
    const items = Object.entries(map)
        .map(([category, amount]) => ({
            category,
            amount,
            percentage: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

    return { totalExpenses, items };
}

// 4. Cash Flow Trend
export function calcCashFlowTrend({ incomes = [], expenses = [], interval = 'monthly' }) {
    const validInc = (Array.isArray(incomes) ? incomes : []).filter((r) => !isTransferRecord(r));
    const validExp = (Array.isArray(expenses) ? expenses : []).filter((r) => !isTransferRecord(r));

    const toBucket = (rawDate) => {
        const key = toLocalDateKey(rawDate);
        if (!key) return null;
        if (interval === 'daily') return key;
        if (interval === 'weekly') {
            const d = new Date(key);
            const day = d.getDay();
            const diff = d.getDate() - day + (day === 0 ? -6 : 1);
            const monday = new Date(d.setDate(diff));
            return toLocalDateKey(monday);
        }
        return key.slice(0, 7); // YYYY-MM
    };

    const buckets = {};
    validInc.forEach((r) => {
        const b = toBucket(r.date || r.income_date || r.created_at);
        if (!b) return;
        if (!buckets[b]) buckets[b] = { key: b, income: 0, expense: 0 };
        buckets[b].income += safeNum(r.amount ?? r.income_amount);
    });
    validExp.forEach((r) => {
        const b = toBucket(r.date || r.expense_date || r.created_at);
        if (!b) return;
        if (!buckets[b]) buckets[b] = { key: b, income: 0, expense: 0 };
        buckets[b].expense += safeNum(r.amount ?? r.expense_amount);
    });

    return Object.keys(buckets)
        .sort()
        .slice(-12)
        .map((k) => ({
            label: k,
            income: buckets[k].income,
            expense: buckets[k].expense,
            netCashFlow: buckets[k].income - buckets[k].expense,
        }));
}

// 5. Expense Category Trend
export function calcExpenseCategoryTrend({ expenses = [], period = 'all', now = new Date() }) {
    const list = filterRecordsByPeriod(expenses, period, now);
    const categoriesSet = new Set();
    const buckets = {};

    list.forEach((r) => {
        const key = toLocalDateKey(r.date || r.expense_date || r.created_at);
        if (!key) return;
        const monthKey = key.slice(0, 7);
        const cat = r.category || r.category_name || 'General';
        categoriesSet.add(cat);
        if (!buckets[monthKey]) buckets[monthKey] = { label: monthKey, total: 0, categories: {} };
        const amt = safeNum(r.amount ?? r.expense_amount);
        buckets[monthKey].total += amt;
        buckets[monthKey].categories[cat] = (buckets[monthKey].categories[cat] || 0) + amt;
    });

    return {
        categories: [...categoriesSet],
        series: Object.keys(buckets).sort().slice(-12).map((k) => buckets[k]),
    };
}

// 6. Nature of Spending
function normalizeSpendingNature(value) {
    if (typeof value !== 'string') return undefined;
    const key = value.trim().toLowerCase();
    return ['Must', 'Need', 'Want', 'Unclassified'].find(nature => nature.toLowerCase() === key);
}

export function calcNatureOfSpending({ expenses = [], natureMap = {}, period = 'month', now = new Date() }) {
    const list = filterRecordsByPeriod(expenses, period, now);
    const totals = { Must: 0, Need: 0, Want: 0, Unclassified: 0 };
    const seenIds = new Set();
    const items = [];

    list.forEach((r, idx) => {
        const recordId = r.id ?? r.expense_id ?? r.expenseId ?? r._id;
        const hasId = recordId != null && recordId !== '';
        const id = hasId ? String(recordId) : `anonymous-${idx}`;
        if (hasId && seenIds.has(id)) return;
        if (hasId) seenIds.add(id);

        const apiNature = [r.nature_of_spending, r.spending_nature, r.nature, r.classification]
            .map(normalizeSpendingNature).find(Boolean);
        const mappingKey = hasId ? id : `${r.title || r.name || 'exp'}-${r.date || idx}`;
        const nature = apiNature ?? normalizeSpendingNature(natureMap[mappingKey]) ?? 'Unclassified';
        const amount = parseEntryAmount(r.amount, r.expense_amount, r.expenseAmount);
        if (amount !== null) totals[nature] += amount;
        items.push({
            id,
            editable: hasId && !apiNature,
            title: r.title || r.subcategory || r.payee_name || r.name || 'Expense',
            category: r.category || r.category_name || 'General',
            date: toLocalDateKey(r.date || r.expense_date || r.created_at),
            amount,
            nature,
        });
    });

    const grandTotal = totals.Must + totals.Need + totals.Want + totals.Unclassified;
    const percentages = Object.fromEntries(Object.entries(totals).map(([nature, total]) => [
        nature, grandTotal !== 0 ? (total / grandTotal) * 100 : 0,
    ]));
    return { totals, percentages, grandTotal, items };
}

// 7. Last Records
export function calcLastRecords({ incomes = [], expenses = [], limit = 8 }) {
    const inc = (Array.isArray(incomes) ? incomes : [])
        .filter((r) => !isTransferRecord(r))
        .map((r, idx) => ({
            id: `inc-${r.id ?? idx}`,
            type: 'income',
            source: r.source || r.title || r.name || 'Income',
            category: r.category || r.category_name || 'Income',
            paymentMethod: r.payment_mode || r.payment_method || 'Bank/Cash',
            amount: safeNum(r.amount ?? r.income_amount),
            rawDate: r.date || r.income_date || r.created_at || '',
        }));

    const exp = (Array.isArray(expenses) ? expenses : [])
        .filter((r) => !isTransferRecord(r))
        .map((r, idx) => ({
            id: `exp-${r.id ?? idx}`,
            type: 'expense',
            source: r.title || r.subcategory || r.payee_name || r.name || 'Expense',
            category: r.category || r.category_name || 'Expense',
            paymentMethod: r.payment_mode || r.payment_method || 'Bank/Cash',
            amount: safeNum(r.amount ?? r.expense_amount),
            rawDate: r.date || r.expense_date || r.created_at || '',
        }));

    return [...inc, ...exp]
        .sort((a, b) => new Date(b.rawDate || 0).getTime() - new Date(a.rawDate || 0).getTime())
        .slice(0, limit);
}

// 8. Daily Spending Allowance
export function calcDailySpendingAllowance({ expenses = [], globalBudget = 0, budgets = [], now = new Date() }) {
    const budgetSum = (Array.isArray(budgets) ? budgets : []).reduce((s, b) => s + safeNum(b.amount ?? b.limit ?? b.budget_amount), 0);
    const monthlyBudget = safeNum(globalBudget) > 0 ? safeNum(globalBudget) : budgetSum;

    const monthExpenses = filterRecordsByPeriod(expenses, 'month', now)
        .reduce((s, r) => s + safeNum(r.amount ?? r.expense_amount), 0);

    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);

    if (monthlyBudget <= 0) {
        return {
            hasBudget: false,
            monthlyBudget: 0,
            totalExpenses: monthExpenses,
            remainingBudget: 0,
            remainingDays,
            dailyAllowance: 0,
            exceededAmount: 0,
        };
    }

    const rawRemaining = monthlyBudget - monthExpenses;
    const isExceeded = rawRemaining < 0;
    const remainingBudget = Math.max(0, rawRemaining);
    const exceededAmount = isExceeded ? Math.abs(rawRemaining) : 0;
    const dailyAllowance = isExceeded ? 0 : remainingBudget / remainingDays;

    return {
        hasBudget: true,
        monthlyBudget,
        totalExpenses: monthExpenses,
        remainingBudget,
        remainingDays,
        dailyAllowance,
        exceededAmount,
    };
}

// 10. No-Spend Streak
export function calcNoSpendStreak({ expenses = [], now = new Date() }) {
    const valid = (Array.isArray(expenses) ? expenses : []).filter((r) => !isTransferRecord(r));
    const todayKey = toLocalDateKey(now);

    const expenseDates = new Set();
    let earliestKey = '';
    valid.forEach((r) => {
        const k = toLocalDateKey(r.date || r.expense_date || r.created_at);
        if (!k || k > todayKey) return; // do not count future dates
        expenseDates.add(k);
        if (!earliestKey || k < earliestKey) earliestKey = k;
    });

    if (!earliestKey) {
        return {
            hasHistory: false,
            currentStreak: 0,
            longestStreak: 0,
            monthlyNoSpendDays: 0,
            weeklyDays: [],
        };
    }

    // Iterate from earliestKey to todayKey
    const start = new Date(`${earliestKey}T00:00:00`);
    const end = new Date(`${todayKey}T00:00:00`);
    let currentStreak = 0;
    let longestStreak = 0;
    let running = 0;
    let monthlyNoSpendDays = 0;
    const currentMonthPrefix = todayKey.slice(0, 7);

    for (let cur = new Date(start); cur <= end; cur.setDate(cur.getDate() + 1)) {
        const k = toLocalDateKey(cur);
        if (!expenseDates.has(k)) {
            running += 1;
            if (running > longestStreak) longestStreak = running;
            if (k.startsWith(currentMonthPrefix)) monthlyNoSpendDays += 1;
        } else {
            running = 0;
        }
    }
    currentStreak = running;

    const weeklyDays = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
        const d = new Date(end);
        d.setDate(d.getDate() - offset);
        const k = toLocalDateKey(d);
        const beforeHistory = k < earliestKey;
        weeklyDays.push({
            date: k,
            label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
            noSpend: !beforeHistory && !expenseDates.has(k),
            beforeHistory,
        });
    }

    return {
        hasHistory: true,
        currentStreak,
        longestStreak,
        monthlyNoSpendDays,
        weeklyDays,
    };
}

// 11. Upcoming Financial Commitments
export function calcUpcomingCommitments({
    plannedPayments = [],
    reminders = [],
    renewals = [],
    debts = [],
    daysFilter = 30,
    now = new Date(),
}) {
    const todayKey = toLocalDateKey(now);
    const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + safeNum(daysFilter || 30));
    const endKey = toLocalDateKey(endDate);

    const closedStatuses = new Set(['paid', 'completed', 'cancelled', 'settled']);
    const rawItems = [];

    (Array.isArray(plannedPayments) ? plannedPayments : []).forEach((p) => {
        const status = String(p.status || 'upcoming').toLowerCase();
        if (closedStatuses.has(status)) return;
        rawItems.push({
            name: p.title || p.name || p.description || 'Scheduled Payment',
            category: p.category || 'Scheduled Payment',
            dueDate: toLocalDateKey(p.due_date || p.payment_date || p.date),
            amount: safeNum(p.amount),
            status: p.status || 'Upcoming',
            route: '/books/accounting',
        });
    });

    (Array.isArray(reminders) ? reminders : []).forEach((rem) => {
        const status = String(rem.status || 'pending').toLowerCase();
        if (closedStatuses.has(status)) return;
        rawItems.push({
            name: rem.title || rem.memo_label || rem.target_contact || 'Bill Reminder',
            category: 'Bill Reminder',
            dueDate: toLocalDateKey(rem.due_date || rem.maturity_date || rem.date),
            amount: safeNum(rem.amount ?? rem.claim_cap),
            status: rem.status || 'Pending',
            route: '/payments/people/reminders',
        });
    });

    (Array.isArray(renewals) ? renewals : []).forEach((ren) => {
        const status = String(ren.status || 'active').toLowerCase();
        if (closedStatuses.has(status)) return;
        rawItems.push({
            name: ren.name || ren.title || ren.service_name || 'Renewal',
            category: ren.category || 'Renewal',
            dueDate: toLocalDateKey(ren.expiry_date || ren.renewal_date || ren.next_renewal_date),
            amount: safeNum(ren.amount ?? ren.cost ?? ren.renewal_amount),
            status: 'Due',
            route: '/books/renewals',
        });
    });

    (Array.isArray(debts) ? debts : []).forEach((d) => {
        const outstanding = Math.max(0, safeNum(d.amount) - safeNum(d.amount_paid));
        const dueKey = toLocalDateKey(d.due_date || d.next_due_date);
        if (outstanding <= 0 || !dueKey) return;
        rawItems.push({
            name: d.name || d.lender || d.title || 'Loan / EMI',
            category: 'Loan / EMI',
            dueDate: dueKey,
            amount: outstanding,
            status: 'Due',
            route: '/books/accounting',
        });
    });

    const seen = new Set();
    const filtered = rawItems
        .filter((item) => item.dueDate && item.dueDate <= endKey)
        .map((item) => ({
            ...item,
            isOverdue: item.dueDate < todayKey,
        }))
        .filter((item) => {
            const dedupKey = `${item.name.toLowerCase().trim()}|${item.dueDate}|${item.amount}`;
            if (seen.has(dedupKey)) return false;
            seen.add(dedupKey);
            return true;
        })
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const totalUpcoming = filtered.reduce((s, item) => s + item.amount, 0);
    return { items: filtered, totalUpcoming };
}

// 12. Spending Calendar
export function calcSpendingCalendar({ expenses = [], year, month, now = new Date() }) {
    const valid = (Array.isArray(expenses) ? expenses : []).filter((r) => !isTransferRecord(r));
    const todayKey = toLocalDateKey(now);

    let earliestKey = '';
    const byDay = {};
    valid.forEach((r) => {
        const k = toLocalDateKey(r.date || r.expense_date || r.created_at);
        if (!k) return;
        if (!earliestKey || k < earliestKey) earliestKey = k;
        if (!byDay[k]) byDay[k] = { total: 0, records: [] };
        const amt = safeNum(r.amount ?? r.expense_amount);
        byDay[k].total += amt;
        byDay[k].records.push({
            title: r.title || r.subcategory || r.payee_name || r.name || 'Expense',
            category: r.category || r.category_name || 'General',
            amount: amt,
        });
    });

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();
    const days = [];
    let totalMonthlySpending = 0;
    let highestSpendingDay = null;
    let noSpendDays = 0;

    for (let d = 1; d <= daysInMonth; d += 1) {
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isFuture = dateKey > todayKey;
        const isBeforeHistory = !earliestKey || dateKey < earliestKey;
        const entry = byDay[dateKey] || { total: 0, records: [] };

        if (!isFuture) {
            totalMonthlySpending += entry.total;
            if (entry.total > 0 && (!highestSpendingDay || entry.total > highestSpendingDay.total)) {
                highestSpendingDay = { date: dateKey, total: entry.total };
            }
            if (!isBeforeHistory && entry.total === 0) {
                noSpendDays += 1;
            }
        }

        days.push({
            day: d,
            dateKey,
            total: entry.total,
            records: entry.records,
            isFuture,
            isUnavailable: isFuture || isBeforeHistory,
        });
    }

    const maxDaySpend = Math.max(1, ...days.map((d) => d.total));
    return {
        firstWeekday,
        days,
        maxDaySpend,
        totalMonthlySpending,
        highestSpendingDay,
        noSpendDays,
    };
}

// 13. Savings Rate
export function calcSavingsRate({ incomes = [], expenses = [], period = 'month', now = new Date() }) {
    const incList = filterRecordsByPeriod(incomes, period, now);
    const expList = filterRecordsByPeriod(expenses, period, now);
    const totalIncome = incList.reduce((s, r) => s + safeNum(r.amount ?? r.income_amount), 0);
    const totalExpenses = expList.reduce((s, r) => s + safeNum(r.amount ?? r.expense_amount), 0);
    const netSavings = totalIncome - totalExpenses;
    const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : null;

    return { totalIncome, totalExpenses, netSavings, savingsRate };
}
