export const RENEWAL_CATEGORIES = [
    'Driving Licence',
    'Passport',
    'Vehicle Insurance',
    'Health Insurance',
    'Life Insurance',
    'Vehicle Registration',
    'Software Subscription',
    'Membership',
    'Domain and Hosting',
    'Other Documents',
];

export const REMINDER_OPTIONS = [7, 15, 30, 60, 90];

export const RENEWAL_FREQUENCIES = [
    'One-time',
    'Monthly',
    'Quarterly',
    'Half-Yearly',
    'Yearly',
    'Every 2 Years',
    'Every 5 Years',
    'Every 10 Years',
];

const MS_PER_DAY = 86_400_000;

/**
 * Parse YYYY-MM-DD (or ISO string) into a local-midnight Date object so
 * remaining-day math never shifts across UTC offsets.
 */
export function parseLocalDate(dateInput) {
    if (!dateInput) return null;
    if (dateInput instanceof Date) {
        if (Number.isNaN(dateInput.getTime())) return null;
        return new Date(dateInput.getFullYear(), dateInput.getMonth(), dateInput.getDate());
    }
    const raw = String(dateInput).trim();
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
        const year = Number(isoMatch[1]);
        const month = Number(isoMatch[2]) - 1;
        const day = Number(isoMatch[3]);
        const dt = new Date(year, month, day);
        if (dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === day) {
            return dt;
        }
        return null;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function toIsoDateString(dateInput) {
    const dt = parseLocalDate(dateInput);
    if (!dt) return '';
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function formatRenewalDisplayDate(dateInput) {
    const dt = parseLocalDate(dateInput);
    if (!dt) return '—';
    return dt.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

export function calculateRemainingDays(expiryDate, referenceDate = new Date()) {
    const expiry = parseLocalDate(expiryDate);
    const today = parseLocalDate(referenceDate);
    if (!expiry || !today) return null;
    return Math.round((expiry.getTime() - today.getTime()) / MS_PER_DAY);
}

/**
 * Dynamically compute renewal status from current date and user reminder threshold:
 * - Expired: remainingDays < 0
 * - Expiring Soon: 0 <= remainingDays <= reminderDays
 * - Active: remainingDays > reminderDays
 */
export function calculateRenewalStatus(expiryDate, reminderDays = 30, referenceDate = new Date()) {
    const remainingDays = calculateRemainingDays(expiryDate, referenceDate);
    if (remainingDays === null) return 'Active';
    const threshold = Math.max(0, Number(reminderDays) || 30);
    if (remainingDays < 0) return 'Expired';
    if (remainingDays <= threshold) return 'Expiring Soon';
    return 'Active';
}

export function formatRemainingDaysLabel(remainingDays) {
    if (remainingDays === null || remainingDays === undefined) return 'No expiry date';
    if (remainingDays === 0) return 'Expires today';
    if (remainingDays === 1) return '1 day left';
    if (remainingDays > 1) return `${remainingDays} days left`;
    const overdue = Math.abs(remainingDays);
    return overdue === 1 ? 'Expired 1 day ago' : `Expired ${overdue} days ago`;
}

/**
 * Compute suggested next expiry date for "Mark as Renewed" based on recurring frequency.
 */
export function getNextExpiryDateSuggestion(currentExpiryDate, frequency = 'Yearly', referenceDate = new Date()) {
    const base = parseLocalDate(currentExpiryDate);
    const today = parseLocalDate(referenceDate) || new Date();
    const anchor = base && base >= today ? base : today;
    const next = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());

    switch (frequency) {
        case 'Monthly':
            next.setMonth(next.getMonth() + 1);
            break;
        case 'Quarterly':
            next.setMonth(next.getMonth() + 3);
            break;
        case 'Half-Yearly':
            next.setMonth(next.getMonth() + 6);
            break;
        case 'Every 2 Years':
            next.setFullYear(next.getFullYear() + 2);
            break;
        case 'Every 5 Years':
            next.setFullYear(next.getFullYear() + 5);
            break;
        case 'Every 10 Years':
            next.setFullYear(next.getFullYear() + 10);
            break;
        case 'Yearly':
        case 'One-time':
        default:
            next.setFullYear(next.getFullYear() + 1);
            break;
    }

    return toIsoDateString(next);
}

/**
 * Enrich a stored renewal item with live dynamic status & remaining days.
 */
export function enrichRenewal(renewal, referenceDate = new Date()) {
    const remainingDays = calculateRemainingDays(renewal.expiryDate, referenceDate);
    const status = calculateRenewalStatus(renewal.expiryDate, renewal.reminderDays, referenceDate);
    return {
        ...renewal,
        reminderDays: Number(renewal.reminderDays) || 30,
        renewalCost: Number(renewal.renewalCost) || 0,
        remainingDays,
        status,
        remainingLabel: formatRemainingDaysLabel(remainingDays),
    };
}

/**
 * Build deterministic alert key to prevent duplicate reminders for the same
 * renewal status + expiry cycle.
 */
export function getRenewalAlertKey(renewal) {
    return `${renewal.id}:${renewal.status}:${toIsoDateString(renewal.expiryDate)}`;
}

export function buildActiveRenewalAlerts(renewals = [], dismissedKeys = [], referenceDate = new Date()) {
    const dismissedSet = new Set(Array.isArray(dismissedKeys) ? dismissedKeys : []);
    const seenKeys = new Set();
    const alerts = [];

    for (const raw of renewals) {
        const item = enrichRenewal(raw, referenceDate);
        if (item.status !== 'Expired' && item.status !== 'Expiring Soon') continue;
        const alertKey = getRenewalAlertKey(item);
        if (dismissedSet.has(alertKey) || seenKeys.has(alertKey)) continue;
        seenKeys.add(alertKey);
        alerts.push({
            alertKey,
            renewalId: item.id,
            title: item.title,
            category: item.category,
            expiryDate: item.expiryDate,
            remainingDays: item.remainingDays,
            remainingLabel: item.remainingLabel,
            status: item.status,
            renewalCost: item.renewalCost,
        });
    }

    return alerts.sort((a, b) => (a.remainingDays ?? 9999) - (b.remainingDays ?? 9999));
}
