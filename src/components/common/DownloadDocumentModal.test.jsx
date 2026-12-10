import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PDFDocument } from 'pdf-lib';
import DownloadDocumentModal from './DownloadDocumentModal';
import { useProtectedPdfDownload } from '../../hooks/useProtectedPdfDownload';
import * as pdfProtection from '../../lib/pdfProtection';

function TestHarness({ filename = 'statement.pdf', source, onNormalDownload }) {
    const { requestPdfDownload, downloadModalProps } = useProtectedPdfDownload();
    return (
        <div>
            <button
                type="button"
                onClick={() => requestPdfDownload({ filename, source, onNormalDownload })}
            >
                Trigger PDF Download
            </button>
            <DownloadDocumentModal {...downloadModalProps} />
        </div>
    );
}

describe('DownloadDocumentModal & useProtectedPdfDownload', () => {
    let createdBlob = null;

    afterEach(() => vi.restoreAllMocks());

    beforeEach(() => {
        vi.clearAllMocks();
        createdBlob = null;
        URL.createObjectURL = vi.fn((blob) => {
            createdBlob = blob;
            return 'blob:mock-encrypted-pdf';
        });
        URL.revokeObjectURL = vi.fn();
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    });

    it('selects Normal Download by default and invokes existing normal handler without altering document', async () => {
        const normalSpy = vi.fn();
        render(<TestHarness filename="invoice-101.pdf" source="/api/v1/ca/invoices/101/pdf" onNormalDownload={normalSpy} />);

        fireEvent.click(screen.getByRole('button', { name: /trigger pdf download/i }));
        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByText('invoice-101.pdf')).toBeTruthy();
        expect(screen.getByRole('radio', { name: /normal download/i }).checked).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: /^download pdf$/i }));

        await waitFor(() => {
            expect(normalSpy).toHaveBeenCalledTimes(1);
        });
    });

    it('cancelling modal does not trigger any download and clears password state when reopened', () => {
        const normalSpy = vi.fn();
        render(<TestHarness source="/files/doc.pdf" onNormalDownload={normalSpy} />);

        fireEvent.click(screen.getByRole('button', { name: /trigger pdf download/i }));
        fireEvent.click(screen.getByRole('radio', { name: /password protected download/i }));

        const setPwdInput = screen.getByLabelText(/^set password/i);
        fireEvent.change(setPwdInput, { target: { value: 'TempPass99' } });
        fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(normalSpy).not.toHaveBeenCalled();
        expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();

        // Reopen and verify mode & password cleared
        fireEvent.click(screen.getByRole('button', { name: /trigger pdf download/i }));
        expect(screen.getByRole('radio', { name: /normal download/i }).checked).toBe(true);
        fireEvent.click(screen.getByRole('radio', { name: /password protected download/i }));
        expect(screen.getByLabelText(/^set password/i).value).toBe('');
    });

    it('validates password mismatch, toggles visibility, and encrypts real PDF bytes locally', async () => {
        const doc = await PDFDocument.create();
        doc.addPage([400, 300]);
        const validPdfBytes = await doc.save();

        render(<TestHarness filename="audit-trail.pdf" source={validPdfBytes} />);
        fireEvent.click(screen.getByRole('button', { name: /trigger pdf download/i }));
        fireEvent.click(screen.getByRole('radio', { name: /password protected download/i }));

        fireEvent.click(screen.getByRole('button', { name: /secure download/i }));
        expect(screen.getByRole('alert').textContent).toMatch(/enter a password/i);
        expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();

        const pwdInput = screen.getByLabelText(/^set password/i);
        const confirmInput = screen.getByLabelText(/^confirm password/i);
        expect(pwdInput.type).toBe('password');

        fireEvent.click(screen.getByRole('button', { name: /^show password$/i }));
        expect(pwdInput.type).toBe('text');

        // Mismatched password check
        fireEvent.change(pwdInput, { target: { value: 'Strong#12' } });
        fireEvent.change(confirmInput, { target: { value: 'Different#12' } });
        fireEvent.click(screen.getByRole('button', { name: /secure download/i }));
        expect(screen.getByRole('alert').textContent).toMatch(/do not match/i);
        expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();

        // Matching password triggers encrypted AES-256 download
        fireEvent.change(confirmInput, { target: { value: 'Strong#12' } });
        fireEvent.click(screen.getByRole('button', { name: /secure download/i }));

        await waitFor(() => {
            expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
            expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1);
        }, { timeout: 5000 });

        expect(createdBlob).toBeInstanceOf(Blob);
        expect(createdBlob.type).toBe('application/pdf');
        expect(screen.getByRole('status').textContent).toMatch(/encrypted pdf/i);
        expect(screen.queryByLabelText(/^set password/i)).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Done' }));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('does not download an unprotected PDF when encryption fails', async () => {
        const document = await PDFDocument.create();
        document.addPage();
        const pdf = await document.save();
        vi.spyOn(pdfProtection, 'encryptPdfBytes').mockRejectedValueOnce(new Error('Encryption unavailable.'));
        const normalSpy = vi.fn();
        render(<TestHarness filename="broken.pdf" source={pdf} onNormalDownload={normalSpy} />);

        fireEvent.click(screen.getByRole('button', { name: /trigger pdf download/i }));
        fireEvent.click(screen.getByRole('radio', { name: /password protected download/i }));
        fireEvent.change(screen.getByLabelText(/^set password/i), { target: { value: 'Pass#1234' } });
        fireEvent.change(screen.getByLabelText(/^confirm password/i), { target: { value: 'Pass#1234' } });
        fireEvent.click(screen.getByRole('button', { name: /secure download/i }));

        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toMatch(/encryption unavailable/i);
        });
        expect(screen.getByLabelText(/^set password/i).value).toBe('');
        expect(normalSpy).not.toHaveBeenCalled();
        expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
    });
});
