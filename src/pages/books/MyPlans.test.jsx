import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CurrencyProvider } from '../../context/CurrencyContext';
import { AuthContext } from '../../context/auth-context';
import { myPlansStorage } from '../../services/myPlansStorage';
import { planTotals } from '../financial-plan/localPlan';
import MyPlans from './MyPlans';

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});
const scope = '["u","a"]';
const sample = { category: 'Education', common: {name:'Degree'}, Education: {
    tuition:'500', periods:'2', scholarship:'100', loan:'200', rate:'0', years:'1', savings:'150', paid:'50',
} };
const click = name => fireEvent.click(screen.getByRole('button', {name}));
const change = (label,value) => fireEvent.change(screen.getByLabelText(label), {target:{value}});
function page(client = new QueryClient(), account = 'a') {
    return <QueryClientProvider client={client}><AuthContext.Provider value={{user:{id:'u', account_id:account}}}>
        <CurrencyProvider><MyPlans/></CurrencyProvider></AuthContext.Provider></QueryClientProvider>;
}

it('commits balances, rejects stale writes and isolates both owner and account', async () => {
    const db = myPlansStorage(scope);
    const original = await db.create(sample);
    const entry = { type:'payment', date:'2025-01-01', fromSavings:true, amount:'100.25', notes:'Fees' };
    const next = await db.record(original, entry);
    expect(planTotals(next.draft, next.history)).toMatchObject({available:49.75, paid:150.25, remaining:500, funding:50});
    await expect(db.remove(original)).rejects.toThrow(/changed/);
    await expect(db.record(next, entry)).rejects.toThrow(/available/);
    await expect(db.edit(next, {...sample,Education:{...sample.Education,savings:'10'}})).rejects.toThrow(/available/);
    await expect(db.record(next, {...entry,amount:'0.001'})).rejects.toThrow();
    expect(await myPlansStorage(scope).list()).toEqual([next]);
    expect(await myPlansStorage('["v","a"]').list()).toEqual([]);
    expect(await myPlansStorage('["u","b"]').list()).toEqual([]);
});

it('persists expenses, edits, history and total changes across remounts without network calls', async () => {
    const network = vi.spyOn(globalThis,'fetch');
    const first = render(page());
    await screen.findByText(/No plans yet/);
    for (const [label, icon] of [
        ['Total Plans', 'clipboard'], ['Total Planned Budget', 'wallet'], ['Total Saved', 'piggy-bank'],
        ['Total Amount Paid', 'credit-card'], ['Completed Plans', 'circle-check-big'], ['Remaining Funding Required', 'target'],
    ]) {
        expect(screen.getByText(label).querySelector('svg')).toHaveClass('lucide-' + icon);
    }
    expect(screen.getAllByText('₹0')).toHaveLength(4);
    click('Add Plan');
    change('Plan Name','Degree');
    change('Total Semesters','2');
    change('Tuition Fee per Semester','500');
    click('Save Plan');
    await screen.findByText('Degree');
    click('Edit');
    change('Plan Name','Master');
    click('Update Plan');
    await screen.findByText('Master');
    click('Update Progress');
    change('Amount','500');
    change('Notes (optional)','Deposit');
    click('Add Savings');
    await screen.findByText('Deposit');
    change('Entry Type','payment');
    change('Paid From','savings');
    change('Amount','200');
    change('Notes (optional)','Books');
    click('Record Payment');
    await screen.findByText('Books');
    first.unmount();
    render(page());
    await screen.findByText('Master');
    expect(screen.getByText('Total Saved').nextElementSibling).toHaveTextContent('₹300');
    expect(screen.getByText('Total Amount Paid').nextElementSibling).toHaveTextContent('₹200');
    click('View Details');
    expect(screen.getByText('Deposit')).toBeInTheDocument();
    expect(screen.getByText('Books')).toBeInTheDocument();
    click('Back to My Plans');
    vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    click('Delete');
    expect(screen.getByText('Master')).toBeInTheDocument();
    click('Delete');
    await screen.findByText(/No plans yet/);
    expect(await myPlansStorage(scope).list()).toEqual([]);
    expect(network).not.toHaveBeenCalled();
});

it('combines all filters and clears drafts on account change', async () => {
    const db = myPlansStorage(scope);
    await db.create(sample);
    await db.create({category:'Other', common:{name:'Weekend',status:'Completed'},Other:{
        customName:'Concert', fields:[{id:'custom-0',label:'Tickets',rule:'expense'}], 'custom-0':'100',
    }});
    const client = new QueryClient();
    const view = render(page(client));
    await screen.findByText('Degree');
    change('Search Plans','concert');
    change('Status Filter','Completed');
    click('Category Filter');
    expect(screen.getByRole('listbox').children).toHaveLength(21);
    fireEvent.click(screen.getByRole('option',{name:'Education'}));
    expect(screen.getByText(/No plans match/)).toBeInTheDocument();
    click('Category Filter');
    fireEvent.click(screen.getByRole('option',{name:'Other'}));
    expect(screen.getByText('Weekend')).toBeInTheDocument();
    click('Edit');
    expect(screen.getByLabelText('Field Name 1')).toHaveValue('Tickets');
    view.rerender(page(client,'b'));
    expect(screen.queryByLabelText('Plan Name')).toBeNull();
    await screen.findByText(/No plans yet/);
});

it('distinguishes unavailable storage from a verified empty account and supports retry', async () => {
    vi.stubGlobal('indexedDB', undefined);
    render(page());
    expect(await screen.findByRole('alert')).toHaveTextContent('unverified');
    expect(screen.queryByText('₹0')).toBeNull();
    vi.stubGlobal('indexedDB', new IDBFactory());
    click('Retry');
    await waitFor(() => expect(screen.getByText(/No plans yet/)).toBeInTheDocument());
});
