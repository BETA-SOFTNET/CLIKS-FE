import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CurrencyProvider } from '../../context/CurrencyContext';
import PlanBuilder from './PlanBuilder';
import { calculateEducation } from './educationCalculations';

const expenses = { periods: '2', tuition: '400', hostel: '90', other: '10' };
describe('education funding', () => {
    it.each([
        [{}, 1000, 0],
        [{ scholarship: 300 }, 700, 0],
        [{ loan: 500 }, 500, 0],
        [{ scholarship: 300, loan: 500, savings: 40, paid: 60 }, 100, 0],
        [{ scholarship: 300, loan: 500, savings: 100, paid: 100 }, 0, 0],
        [{ scholarship: 300, loan: 500, savings: 200, paid: 150 }, 0, 150],
        [{ scholarship: 1200 }, 0, 200],
    ])('allocates %j only up to the course cost', (support, remaining, excess) => {
        const result = calculateEducation({ ...expenses, ...support });
        expect(result).toMatchObject({ cost: 1000, remaining, excess, net: Math.max(0, 1000 - (support.scholarship || 0)) });
        expect(result.breakdown.reduce((a, b) => a + b)).toBe(1000);
        expect(result.breakdown.every(n => n >= 0)).toBe(true);
    });

    it('handles empty, zero and fractional amounts', () => {
        expect(calculateEducation({})).toMatchObject({ cost: 0, remaining: 0 });
        expect(calculateEducation({ tuition: '0' }).remaining).toBe(0);
        expect(calculateEducation({ tuition: '.1', hostel: '.2', paid: '.3', periods: 1 }).excess).toBe(0);
    });

    it.each(['-1', 'bad', 'Infinity', '1e309', '1.234'])('rejects %s', tuition => {
        expect(calculateEducation({ ...expenses, tuition }).errors.tuition).toBeTruthy();
    });

    it('requires valid loan terms before showing estimates', () => {
        for (const terms of [{}, { years: 0, rate: 0 }, { years: 2, rate: -1 }, { years: 2, rate: 1, moratorium: -1 }]) {
            expect(calculateEducation({ ...expenses, loan: 100, ...terms }).estimate).toBeUndefined();
        }
    });

    it.each([
        [0, 6, 'capitalize', 1000, 0],
        [12, 0, 'paid', 1066.19, 794.23],
        [12, 6, 'paid', 1066.19, 1514.23],
        [12, 6, 'capitalize', 1130.16, 1561.88],
    ])('estimates %s percent with %s months %s', (rate, moratorium, interest, emi, total) => {
        const { estimate } = calculateEducation({ loan: 12000, years: 1, rate, moratorium, interest });
        expect(estimate.emi).toBeCloseTo(emi, 2);
        expect(estimate.interest).toBeCloseTo(total, 2);
        expect(estimate.repayment).toBeCloseTo(12000 + total, 2);
    });
});

function Preview() {
    const [draft, setDraft] = useState({ category: 'Education' });
    return <CurrencyProvider><PlanBuilder draft={draft} setDraft={setDraft} /></CurrencyProvider>;
}

it('switches frequency, updates the chart and loan cards, and resets', () => {
    render(<Preview />);
    const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    expect(screen.queryByRole('list')).toBeNull();
    change('Total Semesters', '2');
    change('Tuition Fee per Semester', '500');
    expect(screen.getByRole('list')).toHaveTextContent('100%');
    change('Fee Frequency', 'Year');
    for (const label of ['Tuition Fee', 'Hostel Fee', 'Other Expenses']) {
        expect(screen.getByLabelText(label + ' per Year')).toBeInTheDocument();
    }
    change('Total Years', '4');
    change('Total Scholarship Amount', '500');
    expect(screen.getByRole('list')).toHaveTextContent('25%');
    change('Total Education Loan Amount', '2000');
    expect(screen.getByRole('list')).toHaveTextContent('75%');
    expect(screen.getByText('Excess Funding')).toBeInTheDocument();
    expect(screen.queryByText('Estimated Loan EMI')).toBeNull();
    change('Loan Interest Rate (% per annum)', '0');
    change('Loan Repayment Tenure (Years)', '2');
    expect(screen.getByText('Estimated Loan EMI')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Total Semesters')).toHaveValue('');
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByText('Education Loan Details')).toBeNull();
});
