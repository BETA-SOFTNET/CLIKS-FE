import { normalizeEntryDate } from './bookEntry';

export function localDateKey(now = new Date()) {
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
}

export function getWalletDeadline(value, today, targetMet) {
    const date = normalizeEntryDate(value);
    const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;
    if (!Number.isFinite(days)) return { date: '', label: '' };
    if (targetMet) return { date, label: 'Target Met' };
    if (days < 0) return { date, label: 'Overdue' };
    if (days === 0) return { date, label: 'Due Today' };
    return { date, label: `${days} ${days === 1 ? 'day' : 'days'} remaining` };
}
