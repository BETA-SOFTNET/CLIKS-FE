import { useState } from 'react';
import { useCurrency } from '../../context';
import { today } from './localPlan';

export default function LocalProgress({ plan, totals, record, busy, error }) {
    const { formatCurrency } = useCurrency();
    const [type, setType] = useState('savings');
    const [date, setDate] = useState(today);
    const [amount, setAmount] = useState('');
    const [notes, setNotes] = useState('');
    const [fromSavings, setFromSavings] = useState(false);
    const payment = type === 'payment';
    async function submit(e) {
        e.preventDefault();
        if (await record({ type, amount, date, notes, fromSavings })) {
            setAmount('');
            setNotes('');
        }
    }
    return <section className="plan-history">
        {record && <>
            <h3>Update Progress</h3>
            <p>Available savings {formatCurrency(totals.available)} · Total paid {formatCurrency(totals.paid)}</p>
            <form onSubmit={submit}>
                <fieldset className="edu-grid" disabled={busy}>
                    <label>Entry Type<select value={type} onChange={e => setType(e.target.value)}>
                        <option value="savings">Add Savings</option><option value="payment">Record Payment</option>
                    </select></label>
                    <label>Amount<input required type="number" step=".01" min=".01" value={amount} onChange={e => setAmount(e.target.value)}/></label>
                    <label>Date<input required type="date" value={date} max={today()} onChange={e => setDate(e.target.value)}/></label>
                    <label>Notes (optional)<input value={notes} onChange={e => setNotes(e.target.value)}/></label>
                    {payment && <label>Paid From<select value={fromSavings ? 'savings' : 'other'} onChange={e => setFromSavings(e.target.value === 'savings')}>
                        <option value="other">Other personal funds</option><option value="savings">Plan savings</option>
                    </select></label>}
                </fieldset>
                {payment && <p>Enter new personal payments only. Exclude amounts covered by scholarships, insurance or loans.</p>}
                {error && <p role="alert">{error}</p>}
                <button className="save-plan" disabled={busy}>{payment ? 'Record Payment' : 'Add Savings'}</button>
            </form>
        </>}
        {['savings', 'payment'].map(kind => {
            const entries = plan.history.filter(item => item.type === kind).reverse().sort((a,b) => b.date.localeCompare(a.date));
            return <div key={kind}>
                <h3>{kind === 'payment' ? 'Payment History' : 'Savings History'}</h3>
                <p>Opening balance {formatCurrency(kind === 'payment' ? totals.openingPaid : plan.draft[plan.draft.category].savings || 0)}</p>
                {!entries.length && <p>No entries yet.</p>}
                <ul>{entries.map(entry => <li key={entry.id}>
                    <span>{entry.notes}<small>{entry.date} · {entry.type === 'savings' ? 'Savings' : entry.fromSavings ? 'Payment from savings' : 'Payment'}</small></span>
                    <b>{formatCurrency(entry.amount)}</b>
                </li>)}</ul>
            </div>;
        })}
    </section>;
}
