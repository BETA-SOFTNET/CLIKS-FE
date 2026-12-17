import { calculatePlan, categories } from './planCalculations';
import { calculateLifeEventMetrics, LIFE_EVENT_CATEGORIES, safeNum } from './lifeEventCalculations';
import { confirmApiResponse } from '../../lib/apiResponse';

// The event service persists free-text notes. Only new detailed plans use this format.
// Plain event notes are never interpreted as a draft or rewritten on read.
const prefix = 'CLIKS My Plans v1\n';

export function planPayload(draft) {
    const { category, common = {} } = draft;
    const values = draft[category] || {};
    const result = calculatePlan(category, values);
    if (!common.name?.trim()) throw new Error('Enter a plan name.');
    if (category === 'Other' && !values.customName?.trim()) throw new Error('Enter a custom planner name.');
    if (Object.keys(result.errors).length || result.cost == null) throw new Error('Complete the required fields and correct any invalid values.');
    if (result.cost <= 0) throw new Error('Enter a positive planned budget.');
    const status = common.status || 'Upcoming';
    return {
        name: common.name.trim(), category,
        isCustomCategory: !LIFE_EVENT_CATEGORIES.includes(category),
        targetDate: common.date || null,
        estimatedBudget: result.cost,
        alreadySaved: Number(values.savings || 0),
        isCompleted: status === 'Completed',
        notes: prefix + JSON.stringify({ category, status, notes: common.notes || '', values }),
    };
}

export function readPlan(event) {
    if (typeof event.notes !== 'string' || !event.notes.startsWith('CLIKS My Plans v')) return null;
    if (!event.notes.startsWith(prefix)) throw new Error('Unsupported plan version.');
    const { category, status, notes, values } = JSON.parse(event.notes.slice(prefix.length));
    if (!Object.hasOwn(categories, category) || !values || typeof values !== 'object' ||
        typeof notes !== 'string' || !['Upcoming', 'In Progress', 'Completed'].includes(status)) {
        throw new Error('Unsupported plan details.');
    }
    return {
        category,
        common: {
            name: event.name || event.event_name,
            date: (event.targetDate || event.target_date || '').slice(0, 10),
            status,
            notes,
        },
        [category]: values,
    };
}

export async function loadPlanList(service, signal) {
    const data = confirmApiResponse(await service.getLifeEvents());
    const rows = data?.events ?? data?.data?.events ?? data?.data ?? data;
    if (!Array.isArray(rows)) throw new Error('The server did not return a plan list.');
    // Some deployments omit notes and nested history from list responses.
    return Promise.all(rows.map(async row => {
        const id = row.id ?? row._id;
        if (id == null) return { ...row, incomplete: true };
        if (Object.hasOwn(row, 'notes') && Array.isArray(row.contributions) &&
            Array.isArray(row.budgetItems ?? row.budget_items)) return row;
        try {
            signal?.throwIfAborted();
            const response = confirmApiResponse(await service.getLifeEventById(id));
            const detail = response?.event ?? response?.data?.event ?? response?.data ?? response;
            if (String(detail?.id ?? detail?._id) !== String(id)) throw new Error();
            return { ...row, ...detail };
        } catch {
            signal?.throwIfAborted();
            return { ...row, incomplete: true };
        }
    }));
}

export function paymentHistory(event, expenses, plannedPayments) {
    const id = event.id ?? event._id;
    const linked = entry => id != null && String(entry.life_event_id ?? entry.lifeEventId) === String(id);
    const recorded = expenses.filter(linked);
    const scheduled = plannedPayments.filter(p => linked(p) && ['PAID', 'COMPLETED'].includes(String(p.status).toUpperCase()) &&
        !recorded.some(exp =>
            (p.id != null && String(exp.planned_payment_id ?? exp.plannedPaymentId ?? exp.payment_id) === String(p.id)) ||
            (exp.id != null && String(p.expense_id ?? p.expenseId) === String(exp.id))));
    return [...recorded, ...scheduled];
}

// The budget item API has no dedicated fields for payment date or source.
// Keep these human-readable even in clients that only display the item name.
export function paymentInfo(item) {
    const match = /^(From savings|Payment) \[(\d{4}-\d{2}-\d{2})\] (.+)$/u.exec(item.name || '');
    return {
        amount: Math.max(0, safeNum(item.actualSpent ?? item.actual_spent)),
        fromSavings: match?.[1] === 'From savings',
        date: match?.[2] || item.created_at || item.createdAt,
        prefix: match ? match[1] + ' [' + match[2] + '] ' : '',
        label: match?.[3] || item.name,
    };
}

export function planRecord(event, expenses = [], plannedPayments = []) {
    const linkedExpenses = paymentHistory(event, expenses, plannedPayments);
    const items = event.budgetItems ?? event.budget_items;
    const fromSavings = (Array.isArray(items) ? items : []).reduce((sum, item) => {
        const payment = paymentInfo(item);
        return sum + (payment.fromSavings ? payment.amount : 0);
    }, 0);
    const metrics = calculateLifeEventMetrics({
        estimatedBudget: event.estimatedBudget ?? event.estimated_budget,
        alreadySaved: event.alreadySaved ?? event.already_saved,
        contributions: event.contributions || [],
        budgetItems: event.budgetItems || event.budget_items || [],
        linkedExpenses,
        targetDate: event.targetDate ?? event.target_date,
        isCompleted: Boolean(event.isCompleted ?? event.is_completed),
    });
    metrics.totalSaved = Math.max(0, Number((metrics.totalSaved - fromSavings).toFixed(2)));
    metrics.savingsProgress = metrics.estimatedBudget ? Math.min(100, metrics.totalSaved / metrics.estimatedBudget * 100) : 0;
    metrics.fundingRemaining = Math.max(0, metrics.estimatedBudget - metrics.totalSaved - metrics.actualExpenses);
    metrics.readiness = metrics.estimatedBudget ? 100 * (1 - metrics.fundingRemaining / metrics.estimatedBudget) : 0;
    event = { ...event, linkedExpenses, fromSavings, recordedPaid: metrics.actualExpenses };
    if (event.incomplete) return { ...event, metrics, notes: '', unreadable: true };
    try {
        const draft = readPlan(event);
        if (!draft) return { ...event, metrics };
        const { category, common } = draft;
        const values = draft[category];
        const result = calculatePlan(category, {
            ...values,
            savings: metrics.totalSaved.toFixed(2),
            paid: (Number(values.paid || 0) + metrics.actualExpenses).toFixed(2),
        });
        if (result.cost == null || Object.keys(result.errors).length) throw new Error('Invalid stored values.');
        const status = common.status === 'Upcoming' && (metrics.actualExpenses || metrics.contributionsTotal) ? 'In Progress' : common.status;
        return {
            ...event, category, notes: common.notes, draft, result, openingPaid: result.paid - metrics.actualExpenses,
            metrics: {
                ...metrics, status, timeRemainingLabel: status === 'Completed' ? 'Completed' : metrics.timeRemainingLabel, actualExpenses: result.paid, estimatedBudget: result.cost,
                fundingRemaining: result.remaining, remainingEventBudget: result.cost - result.paid,
                readiness: result.cost ? 100 * (1 - result.remaining / result.cost) : 0,
            },
        };
    } catch {
        return { ...event, notes: '', metrics, unreadable: true };
    }
}

export async function saveDetailedPlan(service, draft, existing) {
    const payload = planPayload(draft);
    const id = existing?.id ?? existing?._id;
    if (existing && id == null) throw new Error('Cannot edit a plan without a record ID.');
    if (existing && payload.alreadySaved + existing.metrics.contributionsTotal < existing.fromSavings) {
        throw new Error('Starting savings and contributions must cover expenses already paid from savings.');
    }
    const response = confirmApiResponse(await (existing
        ? service.updateLifeEvent(id, payload)
        : service.createLifeEvent(payload)));
    const created = response?.event ?? response?.data?.event ?? response?.data ?? response;
    const key = id ?? created?.id ?? created?._id;
    try {
        if (key == null) throw new Error();
        const data = confirmApiResponse(await service.getLifeEventById(key));
        const saved = data?.event ?? data?.data?.event ?? data?.data ?? data;
        if (saved?.notes !== payload.notes || saved.category !== payload.category || String(saved.id ?? saved._id) !== String(key) ||
            (saved.name ?? saved.event_name) !== payload.name ||
            Number(saved.estimatedBudget ?? saved.estimated_budget) !== payload.estimatedBudget ||
            Number(saved.alreadySaved ?? saved.already_saved ?? 0) !== payload.alreadySaved ||
            (saved.targetDate ?? saved.target_date ?? '').slice(0, 10) !== (payload.targetDate || '')) throw new Error();
        return saved;
    } catch {
        const error = new Error('The server received the request but the complete plan could not be verified. Check saved plans before trying again.');
        error.unverifiedCreate = !existing;
        throw error;
    }
}
