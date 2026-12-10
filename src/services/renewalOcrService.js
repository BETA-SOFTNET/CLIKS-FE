import { parseDocumentText } from '../lib/renewalOcrParser';

const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_SCANNED_PDF_PAGES = 5;

export function getDocumentKind(file) {
    if (!file) return null;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();

    if (ACCEPTED_IMAGE_TYPES.has(type) || /\.(jpe?g|png)$/.test(name)) {
        return 'image';
    }
    if (type === 'application/pdf' || /\.pdf$/.test(name)) {
        return 'pdf';
    }
    return null;
}

export function validateDocumentFile(file) {
    if (!file) {
        return { valid: false, error: 'Please select a document to scan.' };
    }
    const kind = getDocumentKind(file);
    if (!kind) {
        return {
            valid: false,
            error: 'Unsupported file format. Please upload a JPG, JPEG, PNG, or PDF document.',
        };
    }
    if (typeof file.size === 'number' && file.size <= 0) {
        return { valid: false, error: 'The selected file is empty.' };
    }
    if (typeof file.size === 'number' && file.size > MAX_FILE_BYTES) {
        return { valid: false, error: 'File size exceeds the 25 MB limit.' };
    }
    return { valid: true, kind };
}

async function recognizeWithTesseract(imageSource, onProgress, stagePrefix = 'Scanning document') {
    const { createWorker } = await import('tesseract.js');
    let worker;
    try {
        onProgress?.({ stage: 'initializing', progress: 8, message: 'Loading local OCR engine...' });
        worker = await createWorker('eng', 1, {
            logger: (msg) => {
                if (!msg) return;
                if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
                    const pct = Math.min(98, Math.max(15, Math.round(15 + msg.progress * 80)));
                    onProgress?.({
                        stage: 'ocr',
                        progress: pct,
                        message: `${stagePrefix} (${Math.round(msg.progress * 100)}%)`,
                    });
                }
            },
        });
        const result = await worker.recognize(imageSource);
        return String(result?.data?.text || '').trim();
    } finally {
        if (worker) {
            try {
                await worker.terminate();
            } catch {
                // ignore worker cleanup failures
            }
        }
    }
}

async function renderPdfPageToCanvas(page, scale = 2.0) {
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('Canvas 2D context is unavailable in this browser.');
    }
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    await page.render({ canvasContext: context, viewport }).promise;
    return canvas;
}

async function loadPdfDocument(file) {
    const pdfjsLib = await import('pdfjs-dist');
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    if (pdfjsLib.GlobalWorkerOptions && workerModule?.default) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
    }
    const buffer = await file.arrayBuffer();
    if (!buffer || buffer.byteLength === 0) {
        throw new Error('The PDF file could not be read or is empty.');
    }
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    return loadingTask.promise;
}

/**
 * Extract document fields locally in the browser using Tesseract.js and PDF.js.
 * Zero external document uploads are made; preview & OCR buffers stay transient.
 */
export async function scanRenewalDocument(file, onProgress) {
    const validation = validateDocumentFile(file);
    if (!validation.valid) {
        throw new Error(validation.error);
    }

    if (validation.kind === 'image') {
        const previewUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '';
        try {
            const rawText = await recognizeWithTesseract(file, onProgress, 'Extracting text from image');
            onProgress?.({ stage: 'parsing', progress: 99, message: 'Analyzing extracted fields...' });
            const parsed = parseDocumentText(rawText);
            if (!rawText) {
                throw new Error('OCR could not read text from this image. Try a clearer image or enter fields manually.');
            }
            onProgress?.({ stage: 'done', progress: 100, message: 'Scan complete. Review extracted details below.' });
            return {
                extractionMethod: 'image-ocr',
                pageCount: 1,
                previewUrl,
                previewType: 'image',
                revokePreview: () => {
                    if (previewUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
                        URL.revokeObjectURL(previewUrl);
                    }
                },
                parsed,
            };
        } catch (err) {
            if (previewUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
                URL.revokeObjectURL(previewUrl);
            }
            throw new Error(err?.message || 'Image OCR failed. You can continue by filling the fields manually.');
        }
    }

    // PDF workflow: extract embedded text first; fallback to scanned-page canvas OCR
    onProgress?.({ stage: 'pdf-load', progress: 10, message: 'Reading PDF document locally...' });
    let pdfDoc;
    try {
        pdfDoc = await loadPdfDocument(file);
    } catch (err) {
        throw new Error(err?.message || 'Unable to open PDF file. It may be corrupted or password-protected.');
    }

    const totalPages = pdfDoc.numPages || 1;
    let previewUrl = '';
    const textChunks = [];

    for (let pageNo = 1; pageNo <= totalPages; pageNo += 1) {
        const page = await pdfDoc.getPage(pageNo);
        if (pageNo === 1) {
            try {
                const thumbCanvas = await renderPdfPageToCanvas(page, 1.15);
                previewUrl = thumbCanvas.toDataURL('image/png');
            } catch {
                previewUrl = '';
            }
        }
        const content = await page.getTextContent();
        const pageText = (content?.items || [])
            .map((item) => item.str || '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (pageText) {
            textChunks.push(pageText);
        }
        onProgress?.({
            stage: 'pdf-text',
            progress: Math.min(50, Math.round(15 + (pageNo / totalPages) * 35)),
            message: `Inspecting PDF page ${pageNo} of ${totalPages}...`,
        });
    }

    const combinedText = textChunks.join('\n').trim();
    const meaningfulAlphaCount = combinedText.replace(/[^a-zA-Z0-9]/g, '').length;

    if (meaningfulAlphaCount >= 20) {
        onProgress?.({ stage: 'parsing', progress: 95, message: 'Parsing embedded PDF text...' });
        const parsed = parseDocumentText(combinedText);
        onProgress?.({ stage: 'done', progress: 100, message: 'PDF text extracted. Review details before saving.' });
        return {
            extractionMethod: 'pdf-text',
            pageCount: totalPages,
            previewUrl,
            previewType: 'pdf',
            revokePreview: () => {},
            parsed,
        };
    }

    // Scanned PDF: render pages to canvases and run Tesseract OCR locally
    const pagesToScan = Math.min(totalPages, MAX_SCANNED_PDF_PAGES);
    const ocrTexts = [];
    const { createWorker } = await import('tesseract.js');
    let worker;
    try {
        onProgress?.({ stage: 'ocr', progress: 52, message: 'Scanned PDF detected. Starting local OCR...' });
        worker = await createWorker('eng', 1, {
            logger: (msg) => {
                if (msg?.status === 'recognizing text' && typeof msg.progress === 'number') {
                    const pct = Math.min(97, Math.max(55, Math.round(55 + msg.progress * 40)));
                    onProgress?.({
                        stage: 'ocr',
                        progress: pct,
                        message: `Running OCR on scanned PDF (${Math.round(msg.progress * 100)}%)`,
                    });
                }
            },
        });

        for (let pageNo = 1; pageNo <= pagesToScan; pageNo += 1) {
            const page = await pdfDoc.getPage(pageNo);
            const canvas = await renderPdfPageToCanvas(page, 2.0);
            const result = await worker.recognize(canvas);
            const pageOcrText = String(result?.data?.text || '').trim();
            if (pageOcrText) {
                ocrTexts.push(pageOcrText);
            }
        }
    } catch (err) {
        throw new Error(err?.message || 'OCR failed on scanned PDF pages. Please enter details manually.');
    } finally {
        if (worker) {
            try {
                await worker.terminate();
            } catch {
                // ignore cleanup errors
            }
        }
    }

    const combinedOcr = ocrTexts.join('\n').trim();
    if (!combinedOcr) {
        throw new Error('Could not extract readable text from scanned PDF pages. Please enter fields manually.');
    }

    onProgress?.({ stage: 'parsing', progress: 99, message: 'Analyzing scanned PDF fields...' });
    const parsed = parseDocumentText(combinedOcr);
    onProgress?.({ stage: 'done', progress: 100, message: 'Scanned PDF processed. Review details before saving.' });

    return {
        extractionMethod: 'scanned-pdf-ocr',
        pageCount: totalPages,
        scannedPages: pagesToScan,
        previewUrl,
        previewType: 'pdf',
        revokePreview: () => {},
        parsed,
    };
}
