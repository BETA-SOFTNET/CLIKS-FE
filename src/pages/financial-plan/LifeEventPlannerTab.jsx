import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Calendar, Pencil, Trash2, Clipboard, Wallet, PiggyBank, CreditCard, CheckCircle, Target } from 'lucide-react';
import { useCurrency } from '../../context';
import { myPlansStorage } from '../../services/myPlansStorage';
import PlanBuilder, { PlanSummary } from './PlanBuilder';
import PlanCategory from './PlanCategory';
import SavedPlanFields from './SavedPlanFields';
import LocalProgress from './LocalProgress';
import { planTotals } from './localPlan';
import './myPlans.css';

function categoryName(draft) {
    return draft.category === 'Other' ? 'Other · ' + draft.Other.customName : draft.category;
}

function Stats({ items }) {
    const { formatCurrency } = useCurrency();
    return <dl className="mp-stats">{items.map(([label, value, count, Icon, color, background]) =>
        <div key={label}>
            <dt>{label}{Icon && <span aria-hidden="true" style={{ color, background }}><Icon size={24}/></span>}</dt>
            <dd>{count ? value : formatCurrency(value)}</dd>
        </div>)}</dl>;
}

function Card({ plan, totals, open, remove, busy, detail }) {
    const { common } = plan.draft;
    return <article className="mp-panel">
        <div className="mp-row"><span>{categoryName(plan.draft)}</span><strong>{totals.status}</strong></div>
        <h3>{common.name}</h3>
        <p className="mp-date"><Calendar size={14}/>Target Date · {common.date || 'Not set'}</p>
        <Stats items={[['Total Planned Budget', totals.cost], ['Available Savings', totals.available],
            ['Amount Already Paid', totals.paid], ['Remaining Funding Required', totals.remaining]]}/>
        {[['Funding Readiness', totals.funding], ['Payment Progress', totals.payment]].map(([label, value]) =>
            <div key={label} className="mp-meter"><div className="mp-row">{label}<b>{Number(value.toFixed(2))}%</b></div>
                <progress aria-label={label} max="100" value={value}/></div>)}
        <div className="mp-actions">
            {!detail && <button disabled={busy} onClick={() => open('details', plan)}>View Details</button>}
            <button disabled={busy} onClick={() => open('edit', plan)} aria-label="Edit" title={detail ? undefined : 'Edit plan'}>
                {detail ? 'Edit' : <Pencil size={15} aria-hidden="true"/>}
            </button>
            <button disabled={busy} className="mp-delete" onClick={() => remove(plan)} aria-label="Delete" title={detail ? undefined : 'Delete plan'}>
                {detail ? 'Delete' : <Trash2 size={15} aria-hidden="true"/>}
            </button>
            {detail !== 'progress' && <button disabled={busy} className="save-plan" onClick={() => open('progress', plan)}>Update Progress</button>}
        </div>
    </article>;
}

export default function PlansDashboard({ scope }) {
    const storage = useMemo(() => myPlansStorage(scope), [scope]);
    const client = useQueryClient();
    const queryKey = ['my-plans-local', scope];
    const query = useQuery({ queryKey, queryFn: storage.list, retry: false, networkMode: 'always', gcTime: 0,
        refetchOnWindowFocus: false });
    const [draft, setDraft] = useState(null);
    const [view, setView] = useState('');
    const [selected, setSelected] = useState(null);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('All Categories');
    const [status, setStatus] = useState('All Statuses');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const rows = useMemo(() => (query.data || []).map(plan => ({ plan, totals: planTotals(plan.draft, plan.history) })), [query.data]);
    const current = rows.find(row => row.plan.id === selected);
    function open(next = '', plan) {
        setError('');
        setSelected(plan?.id);
        setView(next);
        setDraft(next === 'edit' ? plan.draft : next === 'add' ? { category: 'Education' } : null);
    }
    async function commit(operation, stay = false, removedId) {
        if (busy) return false;
        setBusy(true);
        setError('');
        try {
            const row = await operation();
            client.setQueryData(queryKey, old => {
                const remaining = old.filter(item => item.id !== (row?.id ?? removedId));
                return row ? [row, ...remaining] : remaining;
            });
            if (!stay) open();
            return true;
        } catch (err) {
            setError(err instanceof DOMException ? 'Could not save changes on this device. Check browser storage permissions and free space.' : err.message || 'Could not save changes.');
            return false;
        } finally { setBusy(false); }
    }
    function remove(plan) {
        if (!window.confirm('Delete “' + plan.draft.common.name + '” and all its progress on this device?')) return;
        commit(() => storage.remove(plan), false, plan.id);
    }
    const actions = { open, remove, busy };
    const sum = key => rows.reduce((total, row) => total + Math.round(row.totals[key] * 100), 0) / 100;
    const filtered = rows.filter(({ plan: { draft }, totals }) =>
        (category === 'All Categories' || category === draft.category) &&
        (status === 'All Statuses' || status === totals.status) &&
        (draft.common.name + ' ' + categoryName(draft)).toLowerCase().includes(search.trim().toLowerCase()));
    if (query.isPending) return <p role="status">Loading plans from this device…</p>;
    if (query.isError) return <div role="alert" className="mp-panel">Could not load plans from this device. Totals are unverified. Check browser storage access.
        <button onClick={() => query.refetch()}>Retry</button></div>;
    if (draft) return <PlanBuilder draft={draft} setDraft={value => value ? setDraft(value) : open()}
        editing={current?.plan} saving={busy} saveError={error}
        onSave={() => commit(() => current ? storage.edit(current.plan, draft) : storage.create(draft))}/>;
    if (current) return <div className="education-planner plan-builder mp-root">
        <header><h2>{view === 'progress' ? 'Update Progress' : 'Plan Details'}</h2>
            <button disabled={busy} onClick={() => open()}>Back to My Plans</button></header>
        {error && view !== 'progress' && <p role="alert" className="plan-error">{error}</p>}
        <div className="edu-layout"><div>
            <Card {...current} {...actions} detail={view}/>
            <LocalProgress {...current} busy={busy} error={error}
                record={view === 'progress' ? entry => commit(() => storage.record(current.plan, entry), true) : null}/>
            <SavedPlanFields draft={current.plan.draft}/>
            {current.plan.draft.common.notes && <section><h3>Notes</h3><p>{current.plan.draft.common.notes}</p></section>}
        </div><PlanSummary category={current.plan.draft.category} result={current.totals}/></div>
    </div>;
    return <div className="education-planner plan-builder mp-root">
        <header><div><h2>My Plans</h2><p>Create, manage, and track your financial plans in one place.</p>
            <small>Plans are currently stored on this device.</small></div>
            <button className="save-plan" disabled={busy} onClick={() => open('add')}><Plus size={16}/> Add Plan</button></header>
        {error && <p className="plan-error" role="alert">{error}</p>}
        <Stats items={[
            ['Total Plans', rows.length, true, Clipboard, '#1B6B3A', '#DCF2E4'],
            ['Total Planned Budget', sum('cost'), false, Wallet, '#2563EB', '#DBEAFE'],
            ['Total Saved', sum('available'), false, PiggyBank, '#10B981', '#D1FAE5'],
            ['Total Amount Paid', sum('paid'), false, CreditCard, '#EF4444', '#FEE2E2'],
            ['Completed Plans', rows.filter(r => r.totals.status === 'Completed').length, true, CheckCircle, '#1B6B3A', '#DCF2E4'],
            ['Remaining Funding Required', sum('remaining'), false, Target, '#F59E0B', '#FEF3C7'],
        ]}/>
        <div className="mp-filters">
            <div><Search size={16}/><input type="search" aria-label="Search Plans" placeholder="Search Plans" value={search} onChange={e => setSearch(e.target.value)}/></div>
            <PlanCategory filter value={category} onChange={setCategory}/>
            <select aria-label="Status Filter" value={status} onChange={e => setStatus(e.target.value)}>
                {['All Statuses', 'Upcoming', 'In Progress', 'Completed'].map(name => <option key={name}>{name}</option>)}
            </select>
        </div>
        <div className="mp-cards">{filtered.map(row => <Card {...row} {...actions} key={row.plan.id}/>)}</div>
        {!filtered.length && <div className="mp-panel">{rows.length ? 'No plans match your filters.' : 'No plans yet. Select Add Plan to get started.'}</div>}
    </div>;
}
