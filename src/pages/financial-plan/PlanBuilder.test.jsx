import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { CurrencyProvider } from '../../context/CurrencyContext';
import PlanBuilder from './PlanBuilder';
import { calculatePlan, categories, generic, suggestTemplate } from './planCalculations';

it.each([
    ['Wedding', { 'Venue Cost': 400, 'Catering Cost': 50 }, 450],
    ['Travel', { travellers: 3, basis: 'person', 'Food Expenses': 50 }, 150],
    ['Travel', { travellers: 3, basis: 'total', 'Food Expenses': 50 }, 50],
    ['Birthday / Celebration', { 'Gift Expenses': 100, 'Decoration Cost': 80 }, 180],
    ['Emergency', { essential: 200, coverage: 6 }, 1200],
])('sums %s costs and accounts for savings once', (category, values, budget) => {
    const result = calculatePlan(category, { ...values, savings: 10, paid: 15 });
    expect(result.cost).toBe(budget);
    expect(result.remaining).toBe(budget - 25);
    expect(result.breakdown.reduce((a, b) => a + b)).toBe(budget);
});

it('applies insurance once and excludes excess from chart allocations', () => {
    const result = calculatePlan('Healthcare', { 'Hospital Charges': 800, 'Medicine Expenses': 200, insurance: 750, paid: 150, savings: 300 });
    expect(result).toMatchObject({ cost: 1000, net: 250, remaining: 0, excess: 200, breakdown: [750, 0, 150, 100, 0] });
});

it.each([['Home', 'Property Cost'], ['Vehicle', 'Vehicle Price']])('finances %s without adding the deposit to cost', (category, key) => {
    const values = { [key]: 15000, 'Registration Charges': 500, down: 2000, paid: 200, loan: 12000, years: 1, rate: 12 };
    const result = calculatePlan(category, values);
    expect(result).toMatchObject({ cost: 15500, net: 15500, paid: 2200, remaining: 1300 });
    expect(result.estimate.emi).toBeCloseTo(1066.19, 2);
    expect(calculatePlan(category, { ...values, rate: 0 }).estimate).toEqual({ emi: 1000, interest: 0, repayment: 12000 });
});

it('discounts only expenses above pension and grows retirement savings', () => {
    const values = { age: 59, retire: 60, life: 61, living: 1000, inflation: 0, growth: 0, pension: 200, savings: 1000 };
    expect(calculatePlan('Retirement', values)).toMatchObject({ cost: 9600, remaining: 8600 });
    expect(calculatePlan('Retirement', { ...values, growth: 10, inflation: 10 })).toMatchObject({ savings: 1100 });
    expect(calculatePlan('Retirement', { ...values, pension: 2000 }).cost).toBe(0);
    expect(calculatePlan('Retirement', { ...values, life: 59 }).errors.life).toBeTruthy();
    expect(calculatePlan('Retirement', { ...values, growth: 100000, age: 10 }).errors.total).toBeTruthy();
});

it.each([
    ['Wedding', { 'Venue Cost': '-2' }], ['Emergency', { essential: 45, coverage: 0 }],
    ['Vehicle', { 'Vehicle Price': 1000, loan: 'NaN' }], ['Travel', { travellers: 1.5 }],
    ['Healthcare', { insurance: 'Infinity' }], ['Home', { down: 20, 'Property Cost': 10 }],
])('rejects invalid %s amounts', (category, values) => {
    expect(calculatePlan(category, values).cost).toBeUndefined();
});

it.each([
    ['PUPPY Care', 'Pet Care'], ['Start-up Fund', 'Business Startup'], ['Home improvement', 'Home Renovation'],
    ['Diwali plans', 'Festival'], ['Moving house', 'Relocation'], ['New Laptop', 'Gadget Purchase'],
    ['Watercolour class', generic.name],
])('matches %s', (name, template) => expect(suggestTemplate(name).name).toBe(template));

function Preview() {
    const [draft, setDraft] = useState({ category: 'Other' });
    return <CurrencyProvider><PlanBuilder draft={draft} setDraft={setDraft} /></CurrencyProvider>;
}
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));

it('preserves values on rename, confirms replacement and supports editable, unique custom expenses', () => {
    render(<Preview />);
    change('Custom Planner Name', 'Pet Care');
    click('Generate Fields');
    expect(screen.getByDisplayValue('Vaccination Cost')).toBeInTheDocument();
    change('Amount 1', '100');
    change('Custom Planner Name', 'Unknown');
    click('Generate Fields');
    click('Keep Fields');
    expect(screen.getByLabelText('Amount 1')).toHaveValue('100');
    click('Generate Fields');
    click('Replace Fields');
    expect(screen.getByLabelText('Amount 1')).toHaveValue('');
    change('Amount 1', '50');
    click('Add Custom Field');
    change('Field Name 3', 'PRIMARY expense');
    expect(screen.getByText('Enter a unique expense name.')).toBeInTheDocument();
    change(/Field Name 3/, 'Supplies');
    change('Amount 3', '25');
    expect(screen.getByText('Total Planned Budget')).toHaveTextContent('75');
    click('Remove Field 1');
    expect(screen.getByText('Total Planned Budget')).toHaveTextContent('25');
});

it('switches all categories while keeping common details and isolating expenses', () => {
    render(<Preview />);
    change('Plan Name', 'Family');
    for (const [name, config] of Object.entries(categories)) {
        click('Category');
        fireEvent.click(screen.getByRole('option', { name }));
        expect(screen.getByLabelText('Plan Name')).toHaveValue('Family');
        expect(screen.getByLabelText(config.date || 'Target Date')).toBeInTheDocument();
        for (const label of config.expenses || []) {
            expect(screen.getByLabelText(label + (name === 'Travel' ? ' (trip total)' : ''))).toBeInTheDocument();
        }
        expect(Boolean(screen.queryByLabelText('Course Name'))).toBe(name === 'Education');
        expect(Boolean(screen.queryByLabelText('Insurance Coverage Amount'))).toBe(name === 'Healthcare');
        expect(Boolean(screen.queryByLabelText('Existing Emergency Savings'))).toBe(name === 'Emergency');
        expect(Boolean(screen.queryByLabelText('Retirement Age'))).toBe(name === 'Retirement');
        if (['Home', 'Vehicle'].includes(name)) {
            change(name + ' Loan Amount', '500');
            expect(screen.getByLabelText('Loan Interest Rate (% per annum)')).toBeInTheDocument();
            expect(screen.queryByLabelText('Moratorium Period (Months)')).toBeNull();
        }
    }
});
