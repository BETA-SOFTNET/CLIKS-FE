import { paymentInfo } from './planRecords';
import { useState } from 'react';
import { useCurrency } from '../../context';

function today() {
    const date = new Date();
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function PlanProgress({ event, addSavings, addPayment }) {
    const { formatCurrency } = useCurrency();
    const [mode, setMode] = useState('savings');
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(today);
    const [note, setNote] = useState('');
    const [useSavings, setUseSavings] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const savings = mode === 'savings';
    const { metrics } = event;
    const id = event.id ?? event._id;
    const rows = [
        ...(event.contributions || []).map(c => ({
            date: c.date, label: c.notes || c.source || 'Contribution', type: 'Savings', amount: c.amount,
        })),
        ...(event.budgetItems || event.budget_items || []).map(item => {
            const payment = paymentInfo(item);
            return { ...payment, type: payment.fromSavings ? 'Payment from savings' : 'Payment' };
        }),
        ...event.linkedExpenses.map(item => ({
            date: item.paid_at || item.date || item.expense_date || item.updated_at,
            label: item.name || item.title || item.expense_name, type: 'Payment', amount: item.amount ?? item.expense_amount,
        })),
    ].filter(row => Number(row.amount) > 0).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    async function submit(e) {
        e.preventDefault();
        if (pending) return;
        const value = Number(amount);
        setError('');
        if (!Number.isSafeInteger(Math.round(value * 100)) || value <= 0 || !date || date > today()) {
            setError('Enter a positive amount and a date no later than today.');
            return;
        }
        if (!savings && useSavings && value > metrics.totalSaved) {
            setError('This payment exceeds the available savings.');
            return;
        }
        setPending(true);
        try {
            if (savings) {
                await addSavings(id, { amount: value, date, source: 'Personal savings', notes: note.trim() });
            } else {
                // Budget items have a name but no separate payment date or funding source.
                await addPayment(id, {
                    name: (useSavings ? 'From savings' : 'Payment') + ' [' + date + '] ' + (note.trim() || 'Expense'),
                    plannedAmount: value, actualSpent: value, paymentStatus: 'Paid',
                });
            }
            setAmount('');
            setNote('');
        } catch (err) {
            setError(err.message || 'Unable to record progress.');
        } finally {
            setPending(false);
        }
    }

    return (
        <div className="plan-history">
            <h3>Update Progress</h3>
            <p>Available savings <b>{formatCurrency(metrics.totalSaved)}</b> · Total paid <b>{formatCurrency(metrics.actualExpenses)}</b></p>
            <form onSubmit={submit}>
                <fieldset disabled={pending} className="edu-grid">
                    <label>Entry Type
                        <select value={mode} onChange={e => { setMode(e.target.value); setError(''); }}>
                            <option value="savings">Add Savings</option>
                            <option value="payment">Record Expense Payment</option>
                        </select>
                    </label>
                    <label>Amount<input type="number" min=".01" step=".01" required placeholder="Enter amount" value={amount} onChange={e => setAmount(e.target.value)} /></label>
                    <label>Date<input type="date" max={today()} required value={date} onChange={e => setDate(e.target.value)} /></label>
                    <label>Description<input placeholder={savings ? 'Savings source' : 'Expense name'} value={note} onChange={e => setNote(e.target.value)} /></label>
                    {!savings && <label>Paid From
                        <select value={useSavings ? 'plan' : 'personal'} onChange={e => setUseSavings(e.target.value === 'plan')}>
                            <option value="personal">Other personal funds</option>
                            <option value="plan">Plan savings</option>
                        </select>
                    </label>}
                </fieldset>
                {!savings && <p>Record only new personal payments. Exclude payments already tracked by linked expenses, schedules, insurance, scholarships or loans.</p>}
                {error && <p role="alert">{error}</p>}
                <button className="plan-update" disabled={pending}>{pending ? 'Updating...' : savings ? 'Add Savings' : 'Record Expense Payment'}</button>
            </form>
            <h3>Savings and Payment History</h3>
            {metrics.initialSaved > 0 && <p>Opening savings: {formatCurrency(metrics.initialSaved)}</p>}
            {event.openingPaid > 0 && <p>Opening payments: {formatCurrency(event.openingPaid)}</p>}
            {!rows.length && <p>No further savings or payments recorded.</p>}
            <ul>{rows.map((row, i) => <li key={i}>
                <span>{row.label}<small>{row.type} · {row.date?.slice(0, 10) || 'Date unavailable'}</small></span>
                <b>{formatCurrency(row.amount)}</b>
            </li>)}</ul>
        </div>
    );
}
