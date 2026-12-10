import { describe, expect, it, vi } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { Blob as NodeBlob } from 'node:buffer';
import { caService } from '../services/caService';
import {
    encryptPdfBytes,
    ensurePdfFilename,
    hasPdfHeader,
    isPdfDocument,
    resolvePdfBytes,
    validatePdfPassword,
} from './pdfProtection';

async function createSamplePdfBytes(text = 'Confidential CLIKS Statement 2026') {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([595, 842]);
    page.drawText(text, { x: 50, y: 750, size: 16, font });
    return doc.save();
}

describe('pdfProtection: real AES-256 PDF encryption & validation', () => {
    it('detects PDF vs non-PDF formats cleanly', () => {
        expect(isPdfDocument('https://cdn.example.com/invoice.pdf?token=123')).toBe(true);
        expect(isPdfDocument('receipt.PDF')).toBe(true);
        expect(isPdfDocument('/files/opaque-id', 'application/pdf')).toBe(true);
        expect(isPdfDocument('export.xlsx')).toBe(false);
        expect(isPdfDocument('ledger.csv')).toBe(false);
        expect(isPdfDocument('photo.png')).toBe(false);
        expect(ensurePdfFilename('/vault/audit-2026.pdf?v=2')).toBe('audit-2026.pdf');
        expect(ensurePdfFilename('invoice-42')).toBe('invoice-42.pdf');
        expect(ensurePdfFilename('Invoice #42.pdf')).toBe('Invoice #42.pdf');
    });

    it('validates passwords and rejects empty, short, oversized, or mismatched values', () => {
        expect(validatePdfPassword('', '').valid).toBe(false);
        expect(validatePdfPassword('123', '123').valid).toBe(false);
        expect(validatePdfPassword('Secret1', 'Secret2').valid).toBe(false);
        expect(validatePdfPassword('a'.repeat(130), 'a'.repeat(130)).valid).toBe(false);
        expect(validatePdfPassword('Secret@2026', 'Secret@2026').valid).toBe(true);
    });

    it('encrypts a real PDF with AES-256 so opening fails without or with wrong password and succeeds with right password', async () => {
        const originalBytes = await createSamplePdfBytes('Confidential CLIKS Statement 2026');
        const encryptedBytes = await encryptPdfBytes(originalBytes, 'Cliks#2026');

        expect(hasPdfHeader(encryptedBytes)).toBe(true);
        expect(encryptedBytes.length).toBeGreaterThan(0);

        // Verify AES-256 PDF 2.0 dictionary markers in generated PDF trailer/objects
        const ascii = new TextDecoder('latin1').decode(encryptedBytes);
        expect(ascii).toContain('/Encrypt');
        expect(ascii).toContain('/AESV3');

        // Verify opening behavior with pdfjs-dist
        const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');

        // 1. Opening without password must fail with PasswordException (code 1 = NEED_PASSWORD)
        await expect(
            pdfjsLib.getDocument({ data: new Uint8Array(encryptedBytes) }).promise
        ).rejects.toMatchObject({ name: 'PasswordException', code: 1 });

        // 2. Opening with wrong password must fail with PasswordException (code 2 = INCORRECT_PASSWORD)
        await expect(
            pdfjsLib.getDocument({ data: new Uint8Array(encryptedBytes), password: 'WrongPassword99' }).promise
        ).rejects.toMatchObject({ name: 'PasswordException', code: 2 });

        // 3. Opening with the right password must succeed and preserve original content
        const openedTask = pdfjsLib.getDocument({
            data: new Uint8Array(encryptedBytes),
            password: 'Cliks#2026',
        });
        const originalTask = pdfjsLib.getDocument({ data: new Uint8Array(originalBytes) });
        const [openedDoc, originalDoc] = await Promise.all([openedTask.promise, originalTask.promise]);
        expect(openedDoc.numPages).toBe(originalDoc.numPages);
        const originalPage = await originalDoc.getPage(1);
        const page1 = await openedDoc.getPage(1);
        expect(page1.view).toEqual(originalPage.view);
        const withFontStyles = ({ items, styles }) => items.map(({ fontName, ...item }) => ({
            ...item,
            fontStyle: styles[fontName],
        }));
        const textContent = await page1.getTextContent();
        expect(withFontStyles(textContent)).toEqual(withFontStyles(await originalPage.getTextContent()));
        const extracted = textContent.items.map((item) => item.str).join(' ');
        expect(extracted).toContain('Confidential CLIKS Statement 2026');
        await Promise.all([originalTask.destroy(), openedTask.destroy()]);
    }, 15000);

    it('reads the invoice PDF as bytes through the existing API client', async () => {
        const pdfBytes = await createSamplePdfBytes();
        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            status: 200,
            blob: async () => new NodeBlob([pdfBytes], { type: 'application/pdf' }),
        });
        localStorage.setItem('books_auth_token', 'test-token');

        try {
            const bytes = await resolvePdfBytes(() => caService.getProfessionalInvoicePdfFile(101));
            expect(Array.from(bytes)).toEqual(Array.from(pdfBytes));
            expect(fetchSpy).toHaveBeenCalledWith(expect.stringMatching(/\/api\/v1\/ca\/invoices\/101\/pdf$/), expect.objectContaining({
                headers: expect.objectContaining({ Accept: 'application/pdf', Authorization: 'Bearer test-token' }),
            }));
        } finally {
            localStorage.removeItem('books_auth_token');
            fetchSpy.mockRestore();
        }
    });

    it('rejects HTML/non-PDF payloads instead of producing an unprotected download', async () => {
        const htmlBytes = new TextEncoder().encode('<html><body>Invoice HTML</body></html>');
        await expect(encryptPdfBytes(htmlBytes, 'Secret@123')).rejects.toThrow(/not a valid PDF/i);

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            status: 200,
            blob: async () => new NodeBlob([htmlBytes], { type: 'text/html' }),
        });

        await expect(resolvePdfBytes('https://example.com/api/v1/ca/invoices/1/pdf')).rejects.toThrow(
            /HTML preview rather than a PDF/i
        );
        fetchSpy.mockRestore();
    });
});
