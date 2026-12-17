import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
    generateFinanceReportPdfBytes,
    generateInvoicePdfBytes,
    generateItr1PdfBytes,
    generateSplitStatementPdfBytes,
    generateTaxSummaryPdfBytes,
} from './pdfGenerator';
import { encryptPdfBytes, hasPdfHeader } from './pdfProtection';

describe('pdfGenerator & AES-256 protection', () => {
    it('generates valid non-empty PDFs for Split Statement, Finance Report, Tax Summary, ITR-1, and Invoice', async () => {
        const splitBytes = await generateSplitStatementPdfBytes({
            split: { title: 'Goa Trip', description: 'Beach weekend', currencySymbol: '₹' },
            groupTotal: 1600,
            participants: [
                { name: 'You', email: 'you@cliks.app', role: 'admin', status: 'accepted', isAdmin: true },
                { name: 'Alex', email: 'alex@cliks.app', role: 'editor', status: 'accepted', isAdmin: false },
            ],
            calculatedBalances: {
                members: { You: 200, Alex: -200 },
                debts: [{ from: 'Alex', to: 'You', amount: 200 }],
            },
            primaryExpenses: [
                { id: '1', date: '2026-12-01', title: 'Dinner', paidBy: 'You', splitType: 'equal', amount: 1000, shares: { You: 500, Alex: 500 } },
                { id: '2', date: '2026-12-02', title: 'Cab', paidBy: 'Alex', splitType: 'custom', amount: 600, shares: { You: 300, Alex: 300 } },
            ],
            settlements: [],
            getParticipantName: (p) => (typeof p === 'string' ? p : p.name),
            getParticipantEmail: (p) => (typeof p === 'string' ? '' : p.email),
        });

        expect(hasPdfHeader(splitBytes)).toBe(true);
        const splitDoc = await PDFDocument.load(splitBytes);
        expect(splitDoc.getPageCount()).toBe(1);

        const reportBytes = await generateFinanceReportPdfBytes({
            reportType: 'Monthly',
            periodLabel: 'Jun 2026',
            currencySymbol: '₹',
            totalIncome: 50000,
            totalExpense: 12000,
            netSavings: 38000,
            transactions: [{ date: '2026-06-10', title: 'Salary', category: 'Income', type: 'Income', amount: 50000 }],
        });
        expect(hasPdfHeader(reportBytes)).toBe(true);

        const taxBytes = await generateTaxSummaryPdfBytes({
            taxYear: '2024-25',
            taxData: { income_tax: 25000, tds_paid: 10000, advance_tax: 5000, epf: 12000, esi: 0, prof_tax: 2400, tax_savings: 50000 },
            totalTaxPaid: 15000,
            remainingTax: 10000,
            refund: 0,
        });
        expect(hasPdfHeader(taxBytes)).toBe(true);

        const itrBytes = await generateItr1PdfBytes({
            currentYear: '2024-25',
            regime: 'new',
            salary: 900000,
            calculations: {
                salaryStdDeduction: 75000,
                netSalary: 825000,
                netHouseProperty: 0,
                netOtherSources: 0,
                grossTotalIncome: 825000,
                totalDeductions: 0,
                taxableIncome: 825000,
                baseTax: 32500,
                rebate: 0,
                cess: 1300,
                totalTax: 33800,
                totalPaid: 10000,
                remainingPayable: 23800,
                refund: 0,
            },
        });
        expect(hasPdfHeader(itrBytes)).toBe(true);

        const invoiceBytes = await generateInvoicePdfBytes({
            invoice: {
                invoice_number: 'INV-101',
                merchant_name: 'CLIKS Store',
                date: '2026-12-01',
                total_amount: 1500,
                items: [{ product_name: 'Notebook', quantity: 2, price: 750, amount: 1500 }],
            },
        });
        expect(hasPdfHeader(invoiceBytes)).toBe(true);
    });

    it('encrypts generated Split Statement PDF with AES-256 and enforces password on open', async () => {
        const plainBytes = await generateSplitStatementPdfBytes({
            split: { title: 'Goa Trip', currencySymbol: '₹' },
            groupTotal: 1000,
            participants: [{ name: 'You', email: 'you@cliks.app' }, { name: 'Alex', email: 'alex@cliks.app' }],
            calculatedBalances: { members: { You: 500, Alex: -500 }, debts: [{ from: 'Alex', to: 'You', amount: 500 }] },
            primaryExpenses: [{ date: '2026-12-01', title: 'Dinner', paidBy: 'You', splitType: 'equal', amount: 1000 }],
            settlements: [],
            getParticipantName: (p) => p.name,
            getParticipantEmail: (p) => p.email,
        });

        const encryptedBytes = await encryptPdfBytes(plainBytes, 'Pass@1234');
        expect(hasPdfHeader(encryptedBytes)).toBe(true);

        // 1. Opening without password fails
        await expect(
            pdfjsLib.getDocument({ data: encryptedBytes.slice() }).promise
        ).rejects.toMatchObject({ name: 'PasswordException', code: 1 });

        // 2. Opening with wrong password fails
        await expect(
            pdfjsLib.getDocument({ data: encryptedBytes.slice(), password: 'WrongPassword' }).promise
        ).rejects.toMatchObject({ name: 'PasswordException', code: 2 });

        // 3. Opening with correct password succeeds
        const task = pdfjsLib.getDocument({ data: encryptedBytes.slice(), password: 'Pass@1234' });
        try {
            const opened = await task.promise;
            expect(opened.numPages).toBe(1);
        } finally {
            await task.destroy();
        }
    });
});
