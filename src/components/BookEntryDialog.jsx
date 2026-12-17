import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion as Motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import './book-entry-dialog.css';

function BookEntryPanel({ title, titleId, icon: Icon, tone, closeLabel, busy, onClose, className, children }) {
    const dialogRef = useRef(null);
    const isPresent = useIsPresent();
    const reduceMotion = useReducedMotion();

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (typeof dialog.showModal !== 'function') {
            dialog.setAttribute('open', '');
            return;
        }
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <Motion.dialog
            ref={dialogRef}
            className={className ? `book-entry-dialog ${className}` : 'book-entry-dialog'}
            data-tone={tone}
            inert={!isPresent}
            aria-modal="true"
            data-tour-blocking={isPresent ? 'true' : undefined}
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.95 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: 'easeOut' }}
            onCancel={(event) => {
                event.preventDefault();
                if (!busy && isPresent) onClose();
            }}
        >
            <header className="book-entry-header">
                <h3 id={titleId}><Icon size={22} aria-hidden="true" />{title}</h3>
                <button type="button" className="book-entry-close" aria-label={closeLabel} disabled={busy} onClick={onClose}>
                    <X size={18} />
                </button>
            </header>
            {children}
        </Motion.dialog>
    );
}

export default function BookEntryDialog({ open, onExitComplete, ...props }) {
    return createPortal(
        <AnimatePresence onExitComplete={onExitComplete}>{open && <BookEntryPanel key="book-entry" {...props} />}</AnimatePresence>,
        document.body
    );
}
