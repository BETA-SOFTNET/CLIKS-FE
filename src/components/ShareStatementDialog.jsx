import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Copy, Ellipsis, Mail, MessageCircle, Share2 } from 'lucide-react';
import BookEntryDialog from './BookEntryDialog';

export default function ShareStatementDialog({ statement, onClose }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const copiedOnClose = useRef(false);
    const [copiedAt, setCopiedAt] = useState(null);

    useEffect(() => {
        if (copiedAt === null) return;
        const timer = setTimeout(() => setCopiedAt(null), 3500);
        return () => clearTimeout(timer);
    }, [copiedAt]);

    const close = () => {
        setError('');
        onClose();
    };

    const copySummary = async () => {
        setError('');
        setBusy(true);
        try {
            await navigator.clipboard.writeText(statement.text);
            copiedOnClose.current = true;
            close();
        } catch {
            setError('Clipboard is unavailable. Try sharing via WhatsApp or email.');
        } finally {
            setBusy(false);
        }
    };

    const shareNatively = async () => {
        setError('');
        setBusy(true);
        try {
            await navigator.share({ title: statement.title, text: statement.text });
            close();
        } catch (err) {
            if (err?.name !== 'AbortError') {
                setError('Sharing is unavailable. Try another sharing option.');
            }
        } finally {
            setBusy(false);
        }
    };

    const title = encodeURIComponent(statement?.title || '');
    const text = encodeURIComponent(statement?.text || '');
    const supportsNativeShare = typeof navigator.share === 'function';

    return (
        <>
            <BookEntryDialog
                open={Boolean(statement)}
                className="split-statement-dialog"
                titleId="split-statement-title"
                title="Share Statement"
                icon={Share2}
                closeLabel="Close sharing options"
                busy={busy}
                onClose={close}
                onExitComplete={() => {
                    if (!copiedOnClose.current) return;
                    copiedOnClose.current = false;
                    setCopiedAt(Date.now());
                }}
            >
                <div className="split-statement-options">
                    <fieldset disabled={busy} aria-label="Sharing options" className="split-statement-actions">
                        <a
                            className="split-statement-action"
                            href={busy ? undefined : `https://wa.me/?text=${text}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={busy ? undefined : close}
                        >
                            <MessageCircle size={17} aria-hidden="true" /> Share via WhatsApp
                        </a>
                        <a
                            className="split-statement-action"
                            href={busy ? undefined : `mailto:?subject=${title}&body=${text}`}
                            onClick={busy ? undefined : close}
                        >
                            <Mail size={17} aria-hidden="true" /> Share via Email
                        </a>
                        <button type="button" className="split-statement-action" onClick={copySummary}>
                            <Copy size={17} aria-hidden="true" /> Copy Statement Summary
                        </button>
                        {supportsNativeShare && (
                            <button type="button" className="split-statement-action" onClick={shareNatively}>
                                <Ellipsis size={17} aria-hidden="true" /> More Sharing Options
                            </button>
                        )}
                    </fieldset>
                    {error && <p className="split-statement-error" role="alert">{error}</p>}
                </div>
            </BookEntryDialog>

            {copiedAt !== null && createPortal(
                <div className="split-statement-toast" role="status">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    Statement summary copied to clipboard.
                </div>,
                document.body
            )}
        </>
    );
}
