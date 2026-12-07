import React, { useRef, useState } from 'react';
import {
    FileText,
    Image as ImageIcon,
    Loader2,
    AlertCircle,
    CheckCircle2,
    ShieldCheck,
    X,
} from 'lucide-react';
import { scanRenewalDocument } from '../../services/renewalOcrService';

export default function RenewalOcrDropzone({ onExtracted }) {
    const fileInputRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [progressInfo, setProgressInfo] = useState(null);
    const [scanError, setScanError] = useState('');
    const [scanWarnings, setScanWarnings] = useState([]);
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewData, setPreviewData] = useState(null);

    const clearScan = () => {
        if (previewData?.revokePreview) {
            previewData.revokePreview();
        }
        setSelectedFile(null);
        setPreviewData(null);
        setProgressInfo(null);
        setScanError('');
        setScanWarnings([]);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleFileProcess = async (file) => {
        if (!file || isProcessing) return;
        if (previewData?.revokePreview) {
            previewData.revokePreview();
        }

        setSelectedFile(file);
        setPreviewData(null);
        setScanError('');
        setScanWarnings([]);
        setIsProcessing(true);
        setProgressInfo({ stage: 'starting', progress: 5, message: 'Preparing document...' });

        try {
            const result = await scanRenewalDocument(file, (info) => {
                setProgressInfo(info);
            });
            setPreviewData({
                previewUrl: result.previewUrl,
                previewType: result.previewType,
                extractionMethod: result.extractionMethod,
                pageCount: result.pageCount,
                revokePreview: result.revokePreview,
            });
            setScanWarnings(result.parsed?.warnings || []);
            onExtracted?.(result.parsed, result);
        } catch (err) {
            setScanError(err?.message || 'Unable to process this document. You can fill in fields manually below.');
            setProgressInfo(null);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) {
            handleFileProcess(file);
        }
    };

    return (
        <div className="renewal-ocr-box">
            <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                style={{ display: 'none' }}
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileProcess(file);
                }}
            />
            <div
                className={`renewal-dropzone ${isDragging ? 'is-dragging' : ''} ${isProcessing ? 'is-processing' : ''}`}
                onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => !isProcessing && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                aria-label="Upload document for OCR scan"
                onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
                        e.preventDefault();
                        fileInputRef.current?.click();
                    }
                }}
            >
                <div className="renewal-dropzone-icon">
                    {isProcessing ? <Loader2 size={20} className="animate-spin" /> : <FileText size={18} />}
                </div>
                <div className="renewal-dropzone-text">
                    <strong>{isProcessing ? 'Scanning document locally...' : 'Drop a document or browse to scan'}</strong>
                    <span>Optional ? JPG, JPEG, PNG or PDF</span>
                </div>
            </div>

            <div className="renewal-privacy-note">
                <ShieldCheck size={13} aria-hidden="true" />
                <span>Scanning runs on this device. Files, extracted text and document numbers are kept only for this session.</span>
            </div>

            {isProcessing && progressInfo && (
                <div className="renewal-ocr-progress" role="status" aria-live="polite">
                    <div className="renewal-ocr-progress-meta">
                        <span>{progressInfo.message}</span>
                        <span>{progressInfo.progress}%</span>
                    </div>
                    <div className="renewal-ocr-progress-track">
                        <div
                            className="renewal-ocr-progress-bar"
                            style={{ width: `${Math.min(100, Math.max(5, progressInfo.progress || 0))}%` }}
                        />
                    </div>
                </div>
            )}

            {scanError && (
                <div className="renewal-ocr-alert renewal-ocr-error" role="alert">
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>{scanError}</span>
                </div>
            )}

            {selectedFile && !isProcessing && (previewData || !scanError) && (
                <div className="renewal-ocr-preview-card">
                    <div className="renewal-ocr-preview-header">
                        <div className="renewal-ocr-file-info">
                            {previewData?.previewType === 'pdf' ? <FileText size={15} /> : <ImageIcon size={15} />}
                            <span className="renewal-ocr-filename">{selectedFile.name}</span>
                            {previewData?.extractionMethod && (
                                <span className="renewal-ocr-method-badge">
                                    {previewData.extractionMethod === 'pdf-text'
                                        ? 'PDF Text Extracted'
                                        : previewData.extractionMethod === 'scanned-pdf-ocr'
                                            ? 'Scanned PDF OCR'
                                            : 'Image OCR'}
                                </span>
                            )}
                        </div>
                        <button
                            type="button"
                            className="renewal-ocr-clear-btn"
                            onClick={clearScan}
                            aria-label="Clear uploaded document"
                            title="Remove document preview"
                        >
                            <X size={14} />
                        </button>
                    </div>

                    {previewData?.previewUrl && (
                        <div className="renewal-ocr-thumb-wrap">
                            <img
                                src={previewData.previewUrl}
                                alt={`Preview of ${selectedFile.name}`}
                                className="renewal-ocr-thumb"
                            />
                        </div>
                    )}

                    {scanWarnings.length > 0 ? (
                        <div className="renewal-ocr-warnings">
                            {scanWarnings.map((warning, idx) => (
                                <div key={idx} className="renewal-ocr-alert renewal-ocr-warning">
                                    <AlertCircle size={14} aria-hidden="true" />
                                    <span>{warning}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        previewData && (
                            <div className="renewal-ocr-alert renewal-ocr-success">
                                <CheckCircle2 size={14} aria-hidden="true" />
                                <span>Fields detected and pre-filled below. Review and adjust before saving.</span>
                            </div>
                        )
                    )}
                </div>
            )}
        </div>
    );
}
