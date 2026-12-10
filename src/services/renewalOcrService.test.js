import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockTerminate = vi.fn().mockResolvedValue({});
const mockRecognize = vi.fn();
const mockGetTextContent = vi.fn();
const mockRender = vi.fn(() => ({ promise: Promise.resolve() }));
const mockGetViewport = vi.fn(() => ({ width: 200, height: 100 }));
const mockGetPage = vi.fn(async () => ({
    getViewport: mockGetViewport,
    render: mockRender,
    getTextContent: mockGetTextContent,
}));
const mockGetDocument = vi.fn(() => ({
    promise: Promise.resolve({
        numPages: 1,
        getPage: mockGetPage,
    }),
}));

vi.mock('tesseract.js', () => ({
    createWorker: vi.fn(async () => ({
        recognize: mockRecognize,
        terminate: mockTerminate,
    })),
}));

vi.mock('pdfjs-dist', () => ({
    GlobalWorkerOptions: { workerSrc: '' },
    getDocument: mockGetDocument,
}));

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
    default: '/mock-pdf.worker.min.mjs',
}));

import { scanRenewalDocument } from './renewalOcrService';

describe('renewalOcrService integration (mocked tesseract.js & pdfjs-dist)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        HTMLCanvasElement.prototype.getContext = vi.fn(() => ({}));
        HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/png;base64,MOCK');
    });

    it('extracts image OCR text, parses fields, and terminates worker cleanly', async () => {
        mockRecognize.mockResolvedValue({
            data: {
                text: 'DRIVING LICENCE\nDL No: KA0120210004412\nValid Till: 20/11/2031',
            },
        });
        const img = new File(['img-bytes'], 'dl.png', { type: 'image/png' });
        const result = await scanRenewalDocument(img);

        expect(result.extractionMethod).toBe('image-ocr');
        expect(result.parsed.category).toBe('Driving Licence');
        expect(result.parsed.expiryDate).toBe('2031-11-20');
        expect(mockTerminate).toHaveBeenCalledTimes(1);
    });

    it('uses direct PDF text extraction for text-based PDFs without starting OCR worker', async () => {
        mockGetTextContent.mockResolvedValue({
            items: [
                { str: 'Health Insurance Policy' },
                { str: 'Policy No: HI-7721' },
                { str: 'Date of Expiry: 31/03/2028' },
            ],
        });

        const pdf = new File(['%PDF-1.4 content'], 'policy.pdf', { type: 'application/pdf' });
        pdf.arrayBuffer = async () => new Uint8Array([37, 80, 68, 70]).buffer;

        const result = await scanRenewalDocument(pdf);
        expect(result.extractionMethod).toBe('pdf-text');
        expect(result.parsed.category).toBe('Health Insurance');
        expect(result.parsed.expiryDate).toBe('2028-03-31');
        expect(mockRecognize).not.toHaveBeenCalled();
    });

    it('falls back to canvas OCR when PDF contains no selectable text (scanned PDF)', async () => {
        mockGetTextContent.mockResolvedValue({ items: [] });
        mockRecognize.mockResolvedValue({
            data: {
                text: 'PASSPORT REPUBLIC OF INDIA\nDate of Issue: 01/02/2020\nDate of Expiry: 31/01/2030',
            },
        });

        const scannedPdf = new File(['%PDF-1.4 image'], 'scanned-passport.pdf', { type: 'application/pdf' });
        scannedPdf.arrayBuffer = async () => new Uint8Array([37, 80, 68, 70]).buffer;

        const result = await scanRenewalDocument(scannedPdf);
        expect(result.extractionMethod).toBe('scanned-pdf-ocr');
        expect(result.parsed.category).toBe('Passport');
        expect(result.parsed.issueDate).toBe('2020-02-01');
        expect(result.parsed.expiryDate).toBe('2030-01-31');
        expect(mockTerminate).toHaveBeenCalledTimes(1);
    });
});
