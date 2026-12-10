import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import '../../styles/modals.css';

export default function RenewalDialog({ titleId, title, icon: Icon, subtitle, closeLabel = 'Close dialog', wide, busy, onClose, children }) {
    const dialogRef = useRef(null);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (typeof dialog.showModal !== 'function') {
            dialog.setAttribute('open', '');
            return;
        }
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return createPortal(
        <dialog
            ref={dialogRef}
            className={`modal-card renewal-modal-card${wide ? ' renewal-modal-wide' : ''}`}
            aria-modal="true"
            aria-labelledby={titleId}
            data-tour-blocking="true"
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) onClose();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget && !busy) onClose();
            }}
        >
            <header className="modal-header">
                <div>
                    <h2 id={titleId} className="modal-title renewal-modal-heading">
                        {Icon && <Icon size={20} aria-hidden="true" />}
                        {title}
                    </h2>
                    {subtitle}
                </div>
                <button type="button" className="modal-close-btn" aria-label={closeLabel} disabled={busy} onClick={onClose}>
                    <X size={18} />
                </button>
            </header>
            {children}
        </dialog>,
        document.body
    );
}
