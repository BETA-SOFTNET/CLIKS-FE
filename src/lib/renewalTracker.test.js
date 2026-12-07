import { beforeEach, describe, expect, it } from 'vitest';
import {
    buildActiveRenewalAlerts,
    calculateRemainingDays,
    calculateRenewalStatus,
    getNextExpiryDateSuggestion,
} from './renewalUtils';
import { parseDocumentText } from './renewalOcrParser';
import { renewalPrototypeStorage } from '../services/renewalPrototypeStorage';
import { validateDocumentFile } from '../services/renewalOcrService';

describe('renewalUtils: expiry & status calculations', () => {
    const today = new Date(2026, 10, 30); // 2026-11-30

    it('calculates remaining days accurately in local calendar time', () => {
        expect(calculateRemainingDays('2026-11-30', today)).toBe(0);
        expect(calculateRemainingDays('2026-12-07', today)).toBe(7);
        expect(calculateRemainingDays('2026-11-29', today)).toBe(-1);
    });

    it('dynamically assigns Active, Expiring Soon, and Expired using reminder threshold', () => {
        expect(calculateRenewalStatus('2026-11-29', 30, today)).toBe('Expired');
        expect(calculateRenewalStatus('2026-11-30', 7, today)).toBe('Expiring Soon');
        expect(calculateRenewalStatus('2026-12-15', 15, today)).toBe('Expiring Soon');
        expect(calculateRenewalStatus('2026-12-16', 15, today)).toBe('Active');
        expect(calculateRenewalStatus('2027-01-15', 60, today)).toBe('Expiring Soon');
        expect(calculateRenewalStatus('2027-03-15', 90, today)).toBe('Active');
    });

    it('suggests next expiry date from recurring frequency', () => {
        expect(getNextExpiryDateSuggestion('2026-12-01', 'Monthly', today)).toBe('2027-01-01');
        expect(getNextExpiryDateSuggestion('2026-12-01', 'Yearly', today)).toBe('2027-12-01');
        expect(getNextExpiryDateSuggestion('2025-01-15', 'Every 5 Years', today)).toBe('2031-11-30');
    });

    it('deduplicates active expiry alerts once dismissed', () => {
        const list = [
            { id: 'r1', title: 'Passport', category: 'Passport', expiryDate: '2026-12-10', reminderDays: 30, renewalCost: 1500 },
            { id: 'r2', title: 'Car Insurance', category: 'Vehicle Insurance', expiryDate: '2026-11-25', reminderDays: 15, renewalCost: 8500 },
            { id: 'r3', title: 'Cloud Plan', category: 'Software Subscription', expiryDate: '2027-08-01', reminderDays: 30, renewalCost: 2400 },
        ];
        const firstPass = buildActiveRenewalAlerts(list, [], today);
        expect(firstPass).toHaveLength(2);
        expect(firstPass[0].status).toBe('Expired');
        expect(firstPass[1].status).toBe('Expiring Soon');

        const afterDismiss = buildActiveRenewalAlerts(list, [firstPass[0].alertKey], today);
        expect(afterDismiss).toHaveLength(1);
        expect(afterDismiss[0].renewalId).toBe('r1');
    });
});

describe('renewalOcrParser: category, number & date disambiguation', () => {
    it('extracts Passport category, number, issue date, and expiry date while ignoring DOB', () => {
        const text = [
            'REPUBLIC OF INDIA',
            'PASSPORT',
            'Passport No: Z4829103',
            'Date of Birth: 14/05/1992',
            'Date of Issue: 10/08/2018',
            'Date of Expiry: 09/08/2028',
        ].join('\n');

        const parsed = parseDocumentText(text);
        expect(parsed.category).toBe('Passport');
        expect(parsed.documentNumber).toBe('Z4829103');
        expect(parsed.issueDate).toBe('2018-08-10');
        expect(parsed.expiryDate).toBe('2028-08-09');
        expect(parsed.warnings).toEqual([]);
    });

    it('extracts validity ranges and cost from Insurance PDFs with written month formats', () => {
        const text = [
            'Motor Insurance Policy Schedule',
            'Policy No: POL-99812-MH',
            'Period of Insurance: 15 Aug 2025 to 14 Aug 2026',
            'Total Premium: ₹12,450.00',
        ].join('\n');

        const parsed = parseDocumentText(text);
        expect(parsed.category).toBe('Vehicle Insurance');
        expect(parsed.documentNumber).toBe('POL-99812-MH');
        expect(parsed.issueDate).toBe('2025-08-15');
        expect(parsed.expiryDate).toBe('2026-08-14');
        expect(parsed.renewalCost).toBe(12450);
    });

    it('handles Passport MRZ dates accurately without confusing DOB and expiry', () => {
        const mrzText = [
            'P<INDDOE<<JOHN<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<',
            'K8765432<4IND9103212M3107189<<<<<<<<<<<<<<<4',
        ].join('\n');

        const parsed = parseDocumentText(mrzText);
        expect(parsed.category).toBe('Passport');
        expect(parsed.expiryDate).toBe('2031-07-18');
        expect(parsed.documentNumber).toBe('K8765432');
    });

    it('never invents or guesses an expiry date when only DOB or unlabeled dates appear', () => {
        const text = [
            'DRIVING LICENCE',
            'DL No: TN0920190001234',
            'Date of Birth: 02/11/1995',
            'Issued On: 18-04-2019',
        ].join('\n');

        const parsed = parseDocumentText(text);
        expect(parsed.category).toBe('Driving Licence');
        expect(parsed.issueDate).toBe('2019-04-18');
        expect(parsed.expiryDate).toBe('');
        expect(parsed.warnings.some((w) => /expiry date/i.test(w))).toBe(true);
    });
});

describe('renewalPrototypeStorage & document validation privacy', () => {
    beforeEach(() => {
        localStorage.clear();
        renewalPrototypeStorage.clearSessionSensitiveData();
    });

    it('persists non-sensitive metadata across reads while excluding documentNumber and OCR text from localStorage', () => {
        const created = renewalPrototypeStorage.create(
            {
                title: 'Personal Passport',
                category: 'Passport',
                documentNumber: 'SENSITIVE-P9988',
                issueDate: '2020-01-10',
                expiryDate: '2030-01-09',
                renewalCost: 1500,
                reminderDays: 60,
                frequency: 'Every 10 Years',
                notes: 'Apply at PSK',
                rawOcrText: 'DO NOT STORE THIS',
                previewUrl: 'blob:secret',
            },
            'user-42'
        );

        expect(created.title).toBe('Personal Passport');
        expect(created.documentNumber).toBe('SENSITIVE-P9988');

        const rawStored = localStorage.getItem('cliks_renewals_proto_v1_user-42');
        expect(rawStored).toBeTruthy();
        expect(rawStored).not.toContain('SENSITIVE-P9988');
        expect(rawStored).not.toContain('DO NOT STORE THIS');
        expect(rawStored).not.toContain('blob:secret');

        // Simulate browser refresh by clearing volatile session map
        renewalPrototypeStorage.clearSessionSensitiveData();
        const reloaded = renewalPrototypeStorage.list('user-42');
        expect(reloaded).toHaveLength(1);
        expect(reloaded[0].title).toBe('Personal Passport');
        expect(reloaded[0].expiryDate).toBe('2030-01-09');
        expect(reloaded[0].hasDocumentNumber).toBe(true);
        expect(reloaded[0].documentNumber).toBe('');
    });

    it('rejects unsupported file formats and empty files during validation', () => {
        const bad = new File(['abc'], 'notes.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        expect(validateDocumentFile(bad).valid).toBe(false);

        const empty = new File([], 'empty.png', { type: 'image/png' });
        expect(validateDocumentFile(empty).valid).toBe(false);

        const goodPdf = new File(['%PDF-1.4'], 'policy.pdf', { type: 'application/pdf' });
        expect(validateDocumentFile(goodPdf)).toEqual({ valid: true, kind: 'pdf' });
    });
});
