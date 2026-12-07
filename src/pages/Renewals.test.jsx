import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import Renewals from '../pages/Renewals';
import { renewalPrototypeStorage } from '../services/renewalPrototypeStorage';
import { scanRenewalDocument } from '../services/renewalOcrService';

const authState = {
    user: { id: 'user-ocr-1', name: 'Test User' },
};

vi.mock('../context', () => ({
    useAuth: () => authState,
    useCurrency: () => ({
        currency: { code: 'INR', symbol: '₹' },
        formatCurrency: (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`,
    }),
}));

vi.mock('../services/renewalOcrService', async () => {
    const actual = await vi.importActual('../services/renewalOcrService');
    return {
        ...actual,
        scanRenewalDocument: vi.fn(),
    };
});

function renderRenewals() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/books/renewals']}>
                <Renewals />
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe('Renewals page UI, CRUD, OCR, filtering, and persistence', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        renewalPrototypeStorage.clearSessionSensitiveData();
    });

    it('creates, edits, marks as renewed, and records renewal history', async () => {
        renderRenewals();

        await waitFor(() => {
            expect(screen.getByText(/no renewals tracked yet/i)).toBeTruthy();
        });

        fireEvent.click(screen.getByRole('button', { name: /add renewal/i }));
        fireEvent.change(screen.getByLabelText(/renewal title/i), { target: { value: 'Car Insurance Policy' } });
        fireEvent.change(screen.getByLabelText(/^category/i), { target: { value: 'Vehicle Insurance' } });
        fireEvent.change(screen.getByLabelText(/^expiry date/i), { target: { value: '2026-12-10' } });
        fireEvent.change(screen.getByLabelText(/renewal cost/i), { target: { value: '7500' } });
        fireEvent.change(screen.getByLabelText(/reminder before expiry/i), { target: { value: '30' } });
        fireEvent.click(screen.getByRole('button', { name: /save renewal/i }));

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Car Insurance Policy' })).toBeTruthy();
        });
        expect(screen.getAllByText('₹7,500').length).toBeGreaterThanOrEqual(2);

        fireEvent.click(screen.getByLabelText('Edit Car Insurance Policy'));
        fireEvent.change(screen.getByLabelText(/renewal title/i), { target: { value: 'Comprehensive Car Insurance' } });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Comprehensive Car Insurance' })).toBeTruthy();
        });

        fireEvent.click(screen.getByLabelText('Mark Comprehensive Car Insurance as renewed'));
        fireEvent.change(screen.getByLabelText(/new expiry date/i), { target: { value: '2027-12-10' } });
        fireEvent.change(screen.getByLabelText(/renewal reference/i), { target: { value: 'Paid via UPI' } });
        fireEvent.click(screen.getByRole('button', { name: /confirm renewal/i }));

        await waitFor(() => {
            expect(screen.getByText(/renewed 1 time/i)).toBeTruthy();
        });

        fireEvent.click(screen.getByLabelText('View Comprehensive Car Insurance'));
        expect(screen.getByText(/renewal history \(1\)/i)).toBeTruthy();
        expect(screen.getByText('Paid via UPI')).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Close details'));
    });

    it('filters, persists non-sensitive metadata across reload, and deletes renewals', async () => {
        renewalPrototypeStorage.create(
            {
                title: 'Car Insurance Policy',
                category: 'Vehicle Insurance',
                expiryDate: '2026-12-10',
                renewalCost: 7500,
                reminderDays: 30,
                frequency: 'Yearly',
            },
            'user-ocr-1'
        );
        renewalPrototypeStorage.create(
            {
                title: 'Domain cliks.in',
                category: 'Domain and Hosting',
                expiryDate: '2029-05-01',
                renewalCost: 1200,
                reminderDays: 30,
                frequency: 'Yearly',
            },
            'user-ocr-1'
        );

        const view = renderRenewals();

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Car Insurance Policy' })).toBeTruthy();
            expect(screen.getByRole('heading', { name: 'Domain cliks.in' })).toBeTruthy();
        });

        fireEvent.change(screen.getByLabelText(/filter by category/i), { target: { value: 'Domain and Hosting' } });
        expect(screen.queryByRole('heading', { name: 'Car Insurance Policy' })).toBeNull();
        expect(screen.getByRole('heading', { name: 'Domain cliks.in' })).toBeTruthy();

        fireEvent.change(screen.getByLabelText(/filter by category/i), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText(/search renewals/i), { target: { value: 'Car' } });
        expect(screen.getByRole('heading', { name: 'Car Insurance Policy' })).toBeTruthy();
        expect(screen.queryByRole('heading', { name: 'Domain cliks.in' })).toBeNull();
        fireEvent.change(screen.getByLabelText(/search renewals/i), { target: { value: '' } });

        view.unmount();
        renderRenewals();
        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Car Insurance Policy' })).toBeTruthy();
            expect(screen.getByRole('heading', { name: 'Domain cliks.in' })).toBeTruthy();
        });

        fireEvent.click(screen.getByLabelText('Delete Domain cliks.in'));
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(screen.getByRole('heading', { name: 'Domain cliks.in' })).toBeTruthy();
        fireEvent.click(screen.getByLabelText('Delete Domain cliks.in'));
        fireEvent.click(screen.getByRole('button', { name: 'Delete Renewal' }));
        await waitFor(() => {
            expect(screen.queryByRole('heading', { name: 'Domain cliks.in' })).toBeNull();
        });
    });

    it('populates fields from image OCR and supports review before saving', async () => {
        scanRenewalDocument.mockImplementation(async (_file, onProgress) => {
            onProgress?.({ stage: 'ocr', progress: 80, message: 'Scanning document (80%)' });
            return {
                extractionMethod: 'image-ocr',
                pageCount: 1,
                previewUrl: 'data:image/png;base64,iVBORw0KGgo=',
                previewType: 'image',
                revokePreview: vi.fn(),
                parsed: {
                    title: 'Passport Renewal',
                    category: 'Passport',
                    documentNumber: 'M9182736',
                    issueDate: '2019-03-10',
                    expiryDate: '2029-03-09',
                    renewalCost: null,
                    warnings: [],
                },
            };
        });

        renderRenewals();
        await waitFor(() => expect(screen.getByRole('button', { name: /add renewal/i })).toBeTruthy());
        fireEvent.click(screen.getByRole('button', { name: /add renewal/i }));

        const fileInput = document.querySelector('input[type="file"]');
        const jpgFile = new File(['fake-jpg'], 'passport.jpg', { type: 'image/jpeg' });
        fireEvent.change(fileInput, { target: { files: [jpgFile] } });

        await waitFor(() => {
            expect(screen.getByText('Image OCR')).toBeTruthy();
        });

        expect(screen.getByLabelText(/renewal title/i).value).toBe('Passport Renewal');
        expect(screen.getByLabelText(/^category/i).value).toBe('Passport');
        expect(screen.getByLabelText(/^expiry date/i).value).toBe('2029-03-09');
        expect(screen.getByAltText(/preview of passport\.jpg/i)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /save renewal/i }));
        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Passport Renewal' })).toBeTruthy();
        });
    });

    it('handles text-based PDF and scanned PDF extraction as well as OCR failures gracefully', async () => {
        scanRenewalDocument
            .mockResolvedValueOnce({
                extractionMethod: 'pdf-text',
                pageCount: 2,
                previewUrl: '',
                previewType: 'pdf',
                revokePreview: vi.fn(),
                parsed: {
                    title: 'Health Insurance Policy',
                    category: 'Health Insurance',
                    documentNumber: 'HL-44120',
                    issueDate: '2026-01-01',
                    expiryDate: '2027-01-01',
                    renewalCost: 18500,
                    warnings: [],
                },
            })
            .mockResolvedValueOnce({
                extractionMethod: 'scanned-pdf-ocr',
                pageCount: 1,
                previewUrl: '',
                previewType: 'pdf',
                revokePreview: vi.fn(),
                parsed: {
                    title: 'Driving Licence Renewal',
                    category: 'Driving Licence',
                    documentNumber: '',
                    issueDate: '2020-02-01',
                    expiryDate: '',
                    renewalCost: null,
                    warnings: ['Could not reliably detect an expiry date from the document. Please verify and enter the expiry date manually.'],
                },
            })
            .mockRejectedValueOnce(new Error('Unsupported file format. Please upload a JPG, JPEG, PNG, or PDF document.'));

        renderRenewals();
        await waitFor(() => expect(screen.getByRole('button', { name: /add renewal/i })).toBeTruthy());
        fireEvent.click(screen.getByRole('button', { name: /add renewal/i }));

        const fileInput = document.querySelector('input[type="file"]');

        // Text-based PDF
        fireEvent.change(fileInput, { target: { files: [new File(['%PDF'], 'health.pdf', { type: 'application/pdf' })] } });
        await waitFor(() => {
            expect(screen.getByText('PDF Text Extracted')).toBeTruthy();
        });
        expect(screen.getByLabelText(/^expiry date/i).value).toBe('2027-01-01');
        expect(screen.getByLabelText(/renewal cost/i).value).toBe('18500');

        // Clear & upload scanned PDF without readable expiry (must show warning, not guess date)
        fireEvent.click(screen.getByLabelText(/clear uploaded document/i));
        fireEvent.change(screen.getByLabelText(/^expiry date/i), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText(/renewal title/i), { target: { value: '' } });
        fireEvent.change(document.querySelector('input[type="file"]'), {
            target: { files: [new File(['%PDF'], 'scan-dl.pdf', { type: 'application/pdf' })] },
        });
        await waitFor(() => {
            expect(screen.getByText('Scanned PDF OCR')).toBeTruthy();
        });
        expect(screen.getByLabelText(/^expiry date/i).value).toBe('');
        expect(screen.getByText(/could not reliably detect an expiry date/i)).toBeTruthy();

        // Upload unsupported / failing file
        fireEvent.click(screen.getByLabelText(/clear uploaded document/i));
        fireEvent.change(document.querySelector('input[type="file"]'), {
            target: { files: [new File(['bad'], 'archive.zip', { type: 'application/zip' })] },
        });
        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toMatch(/unsupported file format/i);
        });
    });
});
