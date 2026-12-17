import { describe, expect, it } from 'vitest';
import { formatCurrency, formatFinancialCurrency, formatFinancialReturn, financialChangeColor } from './formatCurrency';

describe('formatCurrency', () => {
    it('formats positive, zero, negative, and numeric string values in INR', () => {
        expect(formatCurrency(0)).toBe('₹0');
        expect(formatCurrency(5000)).toBe('₹5,000');
        expect(formatCurrency('100000')).toBe('₹1,00,000');
        expect(formatCurrency(-15000)).toBe('-₹15,000');
        expect(formatCurrency(5000, false)).toBe('5,000');
    });

    it('returns ₹0 (or 0) for null, undefined, empty string, NaN, and Infinity', () => {
        expect(formatCurrency(null)).toBe('₹0');
        expect(formatCurrency(undefined)).toBe('₹0');
        expect(formatCurrency('')).toBe('₹0');
        expect(formatCurrency(NaN)).toBe('₹0');
        expect(formatCurrency('abc')).toBe('₹0');
        expect(formatCurrency(Infinity)).toBe('₹0');
        expect(formatCurrency(-Infinity)).toBe('₹0');
        expect(formatCurrency(undefined, false)).toBe('0');
    });
});

describe('financial display values', () => {
    it.each([
        ['5000', '+₹5,000'],
        [-2500, '-₹2,500'],
        ['0', '₹0'],
        [null, '₹0'],
        [undefined, '₹0'],
        ['  ', '₹0'],
        ['12invalid', '₹0'],
        [NaN, '₹0'],
        [Infinity, '₹0'],
    ])('formats %s as %s', (value, expected) => {
        expect(formatFinancialCurrency(value, '₹', { signed: true })).toBe(expected);
    });

    it('formats signed returns and currencies with numeric zero defaults', () => {
        expect(formatFinancialReturn('12.5')).toBe('+12.5%');
        expect(formatFinancialReturn(-5.2)).toBe('-5.2%');
        expect(formatFinancialReturn(-0)).toBe('0%');
        expect(formatFinancialReturn(Infinity)).toBe('0%');
        expect(formatFinancialCurrency('-123456', '£')).toBe('-£1,23,456');
        expect(financialChangeColor(0)).toBe(financialChangeColor(undefined));
        expect(new Set([financialChangeColor(-1), financialChangeColor(0), financialChangeColor(1)]).size).toBe(3);
    });
});
