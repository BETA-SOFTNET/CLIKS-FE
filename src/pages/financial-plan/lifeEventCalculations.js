export const LIFE_EVENT_CATEGORIES = [
    'Marriage',
    'Childbirth',
    'Education',
    'House Purchase',
    'Vehicle Purchase',
    'Retirement',
    'Medical Planning',
    'Travel',
    'Other Events',
];

export const LIFE_EVENT_STATUSES = [
    'Not Started',
    'In Progress',
    'Fully Funded',
    'Overdue',
    'Completed',
];

export function safeNum(value, fallback = 0) {
    if (value === '' || value === null || value === undefined) return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
}

export function formatInr(value) {
    const n = safeNum(value, 0);
    return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function startOfDay(date) {
    const d = new Date(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function calculateRemainingMonths(targetDate, now = new Date()) {
    if (!targetDate) return 0;
    const target = new Date(targetDate);
    if (Number.isNaN(target.getTime())) return 0;

    const todayStart = startOfDay(now);
    const targetStart = startOfDay(target);
    if (targetStart <= todayStart) return 0;

    const yearDiff = targetStart.getFullYear() - todayStart.getFullYear();
    const monthDiff = targetStart.getMonth() - todayStart.getMonth();
    const dayDiff = targetStart.getDate() - todayStart.getDate();

    let months = yearDiff * 12 + monthDiff;
    if (dayDiff > 0) {
        months += dayDiff / 30;
    }
    return Math.max(1, Math.ceil(months));
}

export function formatTimeRemaining(targetDate, now = new Date()) {
    if (!targetDate) return 'No target date';
    const target = new Date(targetDate);
    if (Number.isNaN(target.getTime())) return 'Invalid date';

    const todayStart = startOfDay(now);
    const targetStart = startOfDay(target);
    const diffDays = Math.round((targetStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
        const absDays = Math.abs(diffDays);
        return `${absDays} ${absDays === 1 ? 'day' : 'days'} overdue`;
    }
    if (diffDays === 0) return 'Due today';

    const months = Math.floor(diffDays / 30);
    const remDays = diffDays % 30;
    if (months <= 0) return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} left`;
    if (remDays === 0) return `${months} ${months === 1 ? 'month' : 'months'} left`;
    return `${months}m ${remDays}d left`;
}

export function calculateLifeEventMetrics({
    estimatedBudget = 0,
    alreadySaved = 0,
    contributions = [],
    budgetItems = [],
    linkedExpenses = [],
    targetDate,
    isCompleted = false,
    now = new Date(),
}) {
    const budget = Math.max(0, safeNum(estimatedBudget));
    const initialSaved = Math.max(0, safeNum(alreadySaved));
    const contributionsTotal = Array.isArray(contributions)
        ? contributions.reduce((sum, c) => sum + Math.max(0, safeNum(c?.amount)), 0)
        : 0;

    const totalSaved = initialSaved + contributionsTotal;
    const remainingAmount = Math.max(0, budget - totalSaved);
    const savingsProgress = budget > 0 ? Math.min(100, Math.max(0, (totalSaved / budget) * 100)) : 0;

    const remainingMonths = calculateRemainingMonths(targetDate, now);
    const parsedTarget = targetDate ? new Date(targetDate) : null;
    const hasValidTarget = Boolean(parsedTarget && !Number.isNaN(parsedTarget.getTime()));
    const isPastTarget = hasValidTarget && startOfDay(parsedTarget) < startOfDay(now);
    const isOverdue = !isCompleted && isPastTarget && remainingAmount > 0;

    const requiredMonthlySavings =
        remainingAmount <= 0 || isCompleted || isOverdue || remainingMonths <= 0
            ? 0
            : remainingAmount / remainingMonths;

    const plannedAllocatedBudget = Array.isArray(budgetItems)
        ? budgetItems.reduce((sum, item) => sum + Math.max(0, safeNum(item?.plannedAmount ?? item?.planned_amount)), 0)
        : 0;

    const itemsActualSpent = Array.isArray(budgetItems)
        ? budgetItems.reduce((sum, item) => sum + Math.max(0, safeNum(item?.actualSpent ?? item?.actual_spent)), 0)
        : 0;

    const extraLinkedExpenses = Array.isArray(linkedExpenses)
        ? linkedExpenses.reduce((sum, exp) => sum + Math.max(0, safeNum(exp?.amount ?? exp?.expense_amount)), 0)
        : 0;

    const actualExpenses = itemsActualSpent + extraLinkedExpenses;
    const fundingRemaining = Math.max(0, remainingAmount - actualExpenses);
    const readiness = budget ? 100 * (1 - fundingRemaining / budget) : 0;
    const remainingEventBudget = budget - actualExpenses;
    const isBudgetExceeded = budget > 0 && plannedAllocatedBudget > budget;

    let status = 'Not Started';
    if (isCompleted) {
        status = 'Completed';
    } else if (isOverdue) {
        status = 'Overdue';
    } else if (budget > 0 && totalSaved >= budget) {
        status = 'Fully Funded';
    } else if (totalSaved > 0 || actualExpenses > 0) {
        status = 'In Progress';
    }

    return {
        estimatedBudget: budget,
        initialSaved,
        contributionsTotal,
        totalSaved,
        remainingAmount,
        savingsProgress,
        remainingMonths,
        requiredMonthlySavings,
        plannedAllocatedBudget,
        actualExpenses,
        fundingRemaining,
        readiness,
        remainingEventBudget,
        isBudgetExceeded,
        isOverdue,
        status,
        timeRemainingLabel: isCompleted ? 'Completed' : formatTimeRemaining(targetDate, now),
    };
}

export function computeLifeEventsSummary(events = []) {
    return events.reduce(
        (acc, ev) => {
            const m = ev.metrics || calculateLifeEventMetrics(ev);
            if (m.status !== 'Completed') {
                acc.upcomingEvents += 1;
            }
            acc.totalPlannedBudget += m.estimatedBudget;
            acc.totalSaved += m.totalSaved;
            acc.totalPaid += m.actualExpenses;
            if (m.status === 'Completed') acc.completed += 1;
            acc.remainingAmount += m.fundingRemaining ?? m.remainingAmount;
            return acc;
        },
        {
            upcomingEvents: 0,
            totalPlannedBudget: 0,
            totalSaved: 0,
            totalPaid: 0,
            completed: 0,
            remainingAmount: 0,
        }
    );
}
