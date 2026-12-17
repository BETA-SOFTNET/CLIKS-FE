import PlanCategory from './PlanCategory';
import { planTotals } from './localPlan';
import { useState } from 'react';
import { Baby, BookOpen, Gift, Hammer, Laptop, PartyPopper, PawPrint, Truck, Users, HandHeart, Briefcase, Cake, Car, GraduationCap, Heart, HeartPulse, Home, Plane, Plus, RotateCcw, Shield, Sparkles, Trash2 } from 'lucide-react';
import { useCurrency } from '../../context';
import { categories, generic, retirementFields, suggestTemplate } from './planCalculations';
import EducationPlanner from './EducationPlanner';
import FundingChart from './FundingChart';
import './education.css';

const icons = { Education: GraduationCap, Wedding: Heart, Travel: Plane, Healthcare: HeartPulse, Home, Vehicle: Car,
    'Home Renovation': Hammer, Relocation: Truck, Childcare: Baby, 'Pet Care': PawPrint, Festival: PartyPopper,
    'Gadget Purchase': Laptop, 'Business Startup': Briefcase, 'Career Development': BookOpen, 'Family Support': Users,
    'Charity & Donations': HandHeart, Retirement: Gift, 'Birthday / Celebration': Cake, Emergency: Shield, Other: Sparkles };

function CustomFields({ values, patch, field, errors }) {
    const [pending, setPending] = useState(null);
    const fields = values.fields || [];
    function generate(template) {
        patch({
            fields: template.fields.map((f, i) => ({ ...f, id: 'custom-' + i })),
            template: template.name,
            ...Object.fromEntries(fields.map(f => [f.id, ''])),
        });
        setPending(null);
    }
    function requestFields() {
        const template = suggestTemplate(values.customName);
        if (fields.length) setPending(template);
        else generate(template);
    }
    return (
        <section className="custom-fields">
            <h3>Custom Planner</h3>
            {field('customName', 'Custom Planner Name', 'e.g. Pet Care Planner')}
            <button type="button" disabled={!values.customName?.trim()} onClick={requestFields}>Generate Fields</button>
            {pending && <div role="alert" className="plan-confirm">
                <p>Replace all current fields and amounts with the {pending.name} template?</p>
                <button type="button" onClick={() => generate(pending)}>Replace Fields</button>
                <button type="button" onClick={() => setPending(null)}>Keep Fields</button>
            </div>}
            {values.template && <p>{values.template === generic.name ? 'No matching template. Rename these expenses or add your own.' : values.template + ' expense fields'}</p>}
            {fields.map(({ id, label, type }, i) => (
                <div className="plan-custom" key={id}>
                    <div>
                        <label htmlFor={id + '-name'}>Field Name {i + 1}</label>
                        <input id={id + '-name'} value={label} placeholder="Expense name" aria-invalid={Boolean(errors[id + 'name'])}
                            onChange={e => patch({ fields: fields.map(f => f.id === id ? { ...f, label: e.target.value } : f) })} />
                        {errors[id + 'name'] && <small>{errors[id + 'name']}</small>}
                    </div>
                    {field(id, 'Amount ' + (i + 1), undefined, undefined, type)}
                    <button type="button" aria-label={'Remove Field ' + (i + 1)}
                        onClick={() => patch({ fields: fields.filter(f => f.id !== id), [id]: '' })}><Trash2 size={16} /></button>
                </div>
            ))}
            <button type="button" onClick={() => patch({ fields: [...fields, {
                id: 'custom-' + (Math.max(-1, ...fields.map(f => Number(f.id.slice(7)))) + 1),
                label: '', type: 'money', rule: 'expense',
            }] })}><Plus size={15} /> Add Custom Field</button>
        </section>
    );
}

export function PlanSummary({ category, result }) {
    const { formatCurrency } = useCurrency();
    const { cost, estimate, errors } = result;
    const education = category === 'Education';
    const retirement = category === 'Retirement';
    const percent = amount => (cost ? Math.min(100, Math.max(0, amount / cost * 100)) : 0).toFixed(1) + '%';
    const cards = [
        ['Total Planned Budget', cost],
        ...(education ? [['Total Education Cost', cost], ['Scholarship Benefit', result.scholarship], ['Net Education Cost', result.net]] : []),
        ...(category === 'Healthcare' ? [['Insurance Coverage', result.scholarship]] : []),
        ...(result.extras || []),
        ...(result.loan ? [['Loan Funding', result.loan]] : []),
        ['Amount Already Paid', result.paid],
        [retirement ? 'Projected Savings at Retirement' : 'Existing Savings', result.savings],
        ['Remaining Funding Required', result.remaining, 'edu-needed'],
        ['Funding Readiness', percent(cost - result.remaining)],
        ['Personal Payment Progress', percent(result.paid)],
        ...(result.excess ? [['Excess Funding', result.excess]] : []),
        ...(estimate ? [['Estimated Loan EMI', estimate.emi], ['Total Loan Interest', estimate.interest], ['Total Loan Repayment Amount', estimate.repayment]] : []),
    ];
    return (
        <div>
            <section>
                <h3>Calculation Summary</h3>
                {cost === undefined ? <p>{result.awaitingAssumptions ? 'Enter your retirement assumptions to see an estimate.' : errors.total || 'Complete the highlighted fields to see your summary.'}</p> :
                    <div className="edu-grid" aria-live="polite">
                        {cards.map(([label, value, style]) => (
                            <div className={'edu-stat ' + (style || '')} key={label}>
                                {label}<strong>{typeof value === 'string' ? value : formatCurrency(value)}</strong>
                            </div>
                        ))}
                    </div>}
            </section>
            <section>
                <h3>Financial Breakdown</h3>
                <FundingChart result={result} formatCurrency={formatCurrency} category={category} />
                {result.excess > 0 && <p>Allocations are capped at the budget in the order shown. Excess funding is excluded.</p>}
            </section>
        </div>
    );
}

export default function PlanBuilder({ draft, setDraft, onSave, editing, saving, saveError }) {
    const { currency } = useCurrency();
    const { category } = draft;
    const values = { ...draft[category], ...draft.common };
    const config = categories[category];
    const Icon = icons[category];
    const summary = planTotals(draft, editing?.history);
    const { errors } = summary;
    const patch = data => setDraft({ ...draft, [category]: { ...draft[category], ...data } });
    const update = key => event => {
        if (['name', 'date', 'status', 'notes'].includes(key)) {
            setDraft({ ...draft, common: { ...draft.common, [key]: event.target.value } });
        } else patch({ [key]: event.target.value });
    };
    const amount = currency.symbol + ' 0.00';
    const education = category === 'Education';
    const retirement = category === 'Retirement';
    const purchase = category === 'Home' || category === 'Vehicle';
    const savingsLabel = retirement ? 'Existing Retirement Savings' : category === 'Emergency' ? 'Existing Emergency Savings' : 'Existing Savings';

    function field(key, label, placeholder = amount, hint, type = 'money') {
        const text = ['course', 'name', 'detail', 'customName'].includes(key);
        const integer = ['age', 'life', 'retire', 'periods', 'years', 'moratorium', 'coverage', 'travellers'].includes(key);
        return (
            <div key={key}>
                <label htmlFor={'plan-' + key}>{label}</label>
                <input id={'plan-' + key} type={type === 'date' ? 'date' : 'text'}
                    inputMode={text ? 'text' : integer ? 'numeric' : 'decimal'}
                    placeholder={placeholder} value={values[key] ?? ''} onChange={update(key)}
                    aria-invalid={Boolean(errors[key])} aria-describedby={hint || errors[key] ? key + '-help' : undefined} />
                {(hint || errors[key]) && <small id={key + '-help'}>{errors[key] || hint}</small>}
            </div>
        );
    }
    function select(key, label, options) {
        return <label>{label}<select value={values[key] || options[0]} onChange={update(key)}>
            {options.map(option => <option key={option}>{option}</option>)}
        </select></label>;
    }
    return (
        <div className="education-planner plan-builder">
            <header>
                <h2><Icon size={24} /> {editing ? 'Edit Plan' : 'Add Plan'}</h2>
                <div className="plan-actions">
                    <button type="button" disabled={saving} onClick={() => setDraft({ category, resetId: (draft.resetId || 0) + 1 })}><RotateCcw size={15} /> Reset</button>
                    <button type="button" disabled={saving} onClick={() => setDraft(null)}>Cancel</button>
                    <button className="save-plan" type="button" disabled={saving} onClick={onSave}>{saving ? 'Saving...' : editing ? 'Update Plan' : 'Save Plan'}</button>
                </div>
            </header>
            {saveError && <p className="plan-error" role="alert">{saveError}</p>}
            {editing && <p>Enter starting balances only. The summary includes recorded savings and payments.</p>}
            <fieldset disabled={saving} className="edu-layout">
                <div>
                    <section>
                        <h3>Plan Details</h3>
                        <div className="edu-grid">
                            {field('name', 'Plan Name', 'Name your plan')}
                            <PlanCategory value={category} onChange={next => setDraft({ ...draft, category: next })} />
                            {field('date', config.date || 'Target Date', '', 'Optional target date', 'date')}
                            {select('status', 'Status', ['Upcoming', 'In Progress', 'Completed'])}
                            <label className="edu-interest">Notes (optional)
                                <textarea rows={2} placeholder="Add details about your plan" value={values.notes || ''} onChange={update('notes')} />
                            </label>
                        </div>
                    </section>
                    {education ? <EducationPlanner {...{ values, field, update, amount }} /> :
                        category === 'Other' ? <CustomFields key={draft.resetId} {...{ values, patch, field, errors }} /> :
                            <section>
                                <h3>{category} {retirement ? 'Estimates' : 'Expenses'}</h3>
                                {category === 'Travel' && <p>Use one basis for every expense. Per-person costs are multiplied by the number of travellers once.</p>}
                                {retirement && <p>Estimates assume annual inflation and investment returns, monthly withdrawals starting at retirement and a fixed monthly pension. Savings grow until retirement. The funding gap is measured at retirement.</p>}
                                <div className="edu-grid">
                                    {config.text && field('detail', config.text, 'Enter ' + config.text.toLowerCase())}
                                    {category === 'Vehicle' && select('type', 'Vehicle Type', ['Car', 'Bike', 'Other'])}
                                    {category === 'Travel' && <>
                                        {field('travellers', 'Number of Travellers', 'Traveller count')}
                                        <label>Expense Basis<select value={values.basis || 'total'} onChange={update('basis')}>
                                            <option value="total">Total trip costs</option><option value="person">Per person</option>
                                        </select></label>
                                    </>}
                                    {config.expenses?.map(label => field(label, label + (category === 'Travel' ? values.basis === 'person' ? ' per person' : ' (trip total)' : '')))}
                                    {purchase && field('down', 'Down Payment', amount, 'Enter only the personal down payment already made. It is part of the purchase price.')}
                                    {retirement && Object.entries(retirementFields).map(([key, label]) => field(key, label, label.includes('Age') || key === 'life' ? 'Years' : label.includes('%') ? 'Annual rate' : amount))}
                                    {category === 'Emergency' && <>
                                        {field('essential', 'Monthly Essential Expenses')}
                                        {field('coverage', 'Required Emergency Fund Coverage (Months)', 'Whole months')}
                                    </>}
                                </div>
                            </section>}
                    <section>
                        <h3>Payments &amp; Funding</h3>
                        <div className="edu-grid">
                            {education && field('scholarship', 'Total Scholarship Amount')}
                            {category === 'Healthcare' && field('insurance', 'Insurance Coverage Amount')}
                            {(education || purchase) && field('loan', (education ? 'Total ' : '') + category + ' Loan Amount')}
                            {field('paid', 'Amount Already Paid', amount, purchase ? 'Other personal payments only. Exclude the down payment and loan.' : 'Personal funds only. Exclude payments covered by financial support or loans.')}
                            {field('savings', savingsLabel, amount, 'Available, unspent savings only.')}
                        </div>
                    </section>
                    {(education || purchase) && Number(values.loan) > 0 && !errors.loan && <section>
                        <h3>{category} Loan Details</h3>
                        <div className="edu-grid">
                            {field('rate', 'Loan Interest Rate (% per annum)', 'Annual rate, including zero')}
                            {field('years', 'Loan Repayment Tenure (Years)', 'Whole years')}
                            {education && <>
                                {field('moratorium', 'Moratorium Period (Months)', 'Optional')}
                                <label className="edu-interest">Interest Payment During Moratorium
                                    <select value={values.interest || 'paid'} onChange={update('interest')}>
                                        <option value="paid">Interest Paid During Moratorium</option>
                                        <option value="capitalize">Interest Added to Loan Principal</option>
                                    </select>
                                </label>
                            </>}
                        </div>
                        <p>Estimates assume full disbursement upfront and monthly reducing-balance repayments. {education && 'Total interest includes simple interest during the moratorium.'}</p>
                    </section>}
                </div>
                <PlanSummary category={category} result={summary} />
            </fieldset>
        </div>
    );
}
