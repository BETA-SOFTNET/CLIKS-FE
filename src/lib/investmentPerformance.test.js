import { describe, expect, it } from 'vitest';
import { getInvestmentPerformance, sumInvestmentValues } from './investmentPerformance';

describe('investment performance', () => {
    it('uses total market value minus total cost and weights returns by cost', () => {
        const positions = [{ cost: '1000', value: '1250' }, { cost: 4000, value: 3500 }];
        const cost = sumInvestmentValues(positions, item => item.cost);
        const value = sumInvestmentValues(positions, item => item.value);
        expect(getInvestmentPerformance(cost, value)).toEqual({ profit: -250, returnPct: -5 });
    });

    it('distinguishes a zero market value from a missing value and guards zero cost', () => {
        expect(getInvestmentPerformance(100, 0)).toEqual({ profit: -100, returnPct: -100 });
        expect(getInvestmentPerformance(0, 100)).toEqual({ profit: 100, returnPct: null });
        expect(sumInvestmentValues([], item => item.value)).toBe(0);
        expect(sumInvestmentValues(undefined, item => item.value)).toBeNull();
        const incomplete = sumInvestmentValues([{ value: 10 }, { value: 'invalid' }], item => item.value);
        expect(getInvestmentPerformance(100, incomplete)).toEqual({ profit: null, returnPct: null });
    });
});
