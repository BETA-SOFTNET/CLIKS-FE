import { describe, expect, it } from 'vitest';
import {
    calculateTaxFromState,
    getAssessmentYearLabel,
    getTaxSummaryFromRecord,
    parseTaxRecordToFormState,
    serializeTaxRecordPayload,
} from './indianTaxCalculator';

describe('indianTaxCalculator (Tax & Deductions logic)', () => {
    it('handles zero-income scenario cleanly without NaN or negative values', () => {
        const calc = calculateTaxFromState({
            taxYear: '2024-25',
            state: {
                regime: 'new',
                gross_income: 0,
                tds_paid: 0,
                advance_tax: 0,
                self_assessment_tax: 0,
                epf: 0,
                esi: 0,
                prof_tax: 0,
                tax_savings: 0,
            },
        });

        expect(calc.totalTaxableIncome).toBe(0);
        expect(calc.totalTaxLiability).toBe(0);
        expect(calc.paymentBreakdown.totalTaxPaid).toBe(0);
        expect(calc.remainingTaxPayable).toBe(0);
        expect(calc.potentialRefund).toBe(0);
    });

    it('sanitizes negative, NaN, and invalid string inputs to 0', () => {
        const calc = calculateTaxFromState({
            taxYear: '2024-25',
            state: {
                regime: 'new',
                gross_income: -50000,
                tds_paid: 'abc',
                advance_tax: NaN,
                self_assessment_tax: -100,
                epf: -2000,
                esi: -1000,
                prof_tax: undefined,
                tax_savings: null,
            },
        });

        expect(calc.incomeBreakdown.totalGrossIncome).toBe(0);
        expect(calc.totalTaxableIncome).toBe(0);
        expect(calc.totalTaxLiability).toBe(0);
        expect(calc.paymentBreakdown.totalTaxPaid).toBe(0);
        expect(calc.remainingTaxPayable).toBe(0);
        expect(calc.potentialRefund).toBe(0);
    });

    it('matches FY 2024-25 ₹1,00,000 income + ₹5,000 TDS -> ₹0 tax, ₹5,000 paid, ₹0 due, ₹5,000 refund', () => {
        const calc = calculateTaxFromState({
            taxYear: '2024-25',
            state: {
                regime: 'new',
                gross_income: 100000,
                tds_paid: 5000,
                advance_tax: 0,
                self_assessment_tax: 0,
                epf: 0,
                esi: 10000,
                prof_tax: 0,
                tax_savings: 0,
            },
        });

        expect(calc.incomeBreakdown.totalGrossIncome).toBe(100000);
        expect(calc.totalTaxableIncome).toBe(25000);
        expect(calc.totalTaxLiability).toBe(0);
        expect(calc.paymentBreakdown.totalTaxPaid).toBe(5000);
        expect(calc.remainingTaxPayable).toBe(0);
        expect(calc.potentialRefund).toBe(5000);
    });

    it('calculates different income ranges with slabs, 87A rebate, surcharge, cess, and advance tax', () => {
        // FY 2024-25 New Regime: ₹8,00,000 gross -> ₹7,25,000 taxable -> slab tax 22,500 + 4% cess = 23,400
        const midRange = calculateTaxFromState({
            taxYear: '2024-25',
            state: {
                regime: 'new',
                gross_income: 800000,
                tds_paid: 10000,
                advance_tax: 5000,
                self_assessment_tax: 2000,
                epf: 0,
                esi: 0,
                prof_tax: 0,
                tax_savings: 0,
            },
        });
        expect(midRange.totalTaxableIncome).toBe(725000);
        expect(midRange.totalTaxLiability).toBe(23400);
        expect(midRange.paymentBreakdown.totalTaxPaid).toBe(17000);
        expect(midRange.remainingTaxPayable).toBe(6400);
        expect(midRange.potentialRefund).toBe(0);

        // FY 2025-26 New Regime: ₹12,00,000 gross -> ₹11,25,000 taxable <= 12L rebate -> ₹0 tax
        const fy25Rebate = calculateTaxFromState({
            taxYear: '2025-26',
            state: {
                regime: 'new',
                gross_income: 1200000,
                tds_paid: 0,
                advance_tax: 0,
                self_assessment_tax: 0,
                epf: 0,
                esi: 0,
                prof_tax: 0,
                tax_savings: 0,
            },
        });
        expect(fy25Rebate.totalTaxableIncome).toBe(1125000);
        expect(fy25Rebate.totalTaxLiability).toBe(0);

        // High income (> ₹50,00,000) triggers 10% surcharge + 4% cess
        const highIncome = calculateTaxFromState({
            taxYear: '2025-26',
            state: {
                regime: 'new',
                gross_income: 6000000,
                tds_paid: 0,
                advance_tax: 0,
                self_assessment_tax: 0,
                epf: 0,
                esi: 0,
                prof_tax: 0,
                tax_savings: 0,
            },
        });
        expect(highIncome.surcharge).toBeGreaterThan(0);
        expect(highIncome.cess).toBeGreaterThan(0);
        expect(highIncome.totalTaxLiability).toBeGreaterThan(highIncome.taxBeforeRebate);
    });

    it('enforces deduction caps and regime gating, and never deducts ESI', () => {
        const baseState = {
            gross_income: 1500000,
            tds_paid: 20000,
            advance_tax: 10000,
            self_assessment_tax: 5000,
            epf: 200000, // exceeds 80C ₹1,50,000 cap
            esi: 50000, // must NOT be deducted
            prof_tax: 5000, // exceeds Sec 16(iii) ₹2,500 cap
            tax_savings: 75000,
        };

        const newCalc = calculateTaxFromState({
            taxYear: '2025-26',
            state: { ...baseState, regime: 'new' },
        });
        expect(newCalc.exemptionBreakdown.standardDeduction).toBe(75000);
        expect(newCalc.deductionBreakdown.totalDeductions).toBe(0);
        expect(newCalc.totalTaxableIncome).toBe(1425000);

        const oldCalc = calculateTaxFromState({
            taxYear: '2025-26',
            state: { ...baseState, regime: 'old' },
        });
        expect(oldCalc.exemptionBreakdown.standardDeduction).toBe(50000);
        expect(oldCalc.deductionBreakdown.sec80CUsed).toBe(150000);
        expect(oldCalc.deductionBreakdown.profTaxUsed).toBe(2500);
        // 150k (80C) + 2.5k (Prof Tax) + 75k (Additional) = 227.5k; ESI excluded
        expect(oldCalc.deductionBreakdown.totalDeductions).toBe(227500);
        expect(oldCalc.totalTaxableIncome).toBe(1500000 - 50000 - 227500);
        expect(oldCalc.paymentBreakdown.totalTaxPaid).toBe(35000);
    });

    it('maps financial years to assessment years and round-trips saved records', () => {
        expect(getAssessmentYearLabel('2026-27')).toBe('AY 2027-28');
        expect(getAssessmentYearLabel('2025-26')).toBe('AY 2026-27');
        expect(getAssessmentYearLabel('2024-25')).toBe('AY 2025-26');
        expect(getAssessmentYearLabel('2023-24')).toBe('AY 2024-25');

        const state = {
            regime: 'new',
            gross_income: 1600000,
            tds_paid: 40000,
            advance_tax: 15000,
            self_assessment_tax: 5000,
            epf: 0,
            esi: 0,
            prof_tax: 0,
            tax_savings: 0,
        };
        const calc = calculateTaxFromState({ taxYear: '2025-26', state });
        const payload = serializeTaxRecordPayload({ taxYear: '2025-26', state, calculation: calc });
        const restored = parseTaxRecordToFormState(payload);
        const summary = getTaxSummaryFromRecord(payload);

        expect(restored.gross_income).toBe(1600000);
        expect(restored.self_assessment_tax).toBe(5000);
        expect(summary.estimated).toBe(calc.totalTaxLiability);
        expect(summary.paid).toBe(60000);
        expect(summary.remaining).toBe(calc.remainingTaxPayable);
        expect(summary.refund).toBe(calc.potentialRefund);
    });
});
