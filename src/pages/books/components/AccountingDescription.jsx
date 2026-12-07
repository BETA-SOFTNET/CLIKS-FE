import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import '../../../styles/modals.css';
import './accounting-description.css';

export default function AccountingDescriptionCell({ name, description, onOpen }) {
    const previewRef = useRef(null);
    const [isTruncated, setIsTruncated] = useState(false);

    useLayoutEffect(() => {
        const preview = previewRef.current;
        const measure = () => {
            if (previewRef.current === preview) {
                setIsTruncated(preview.scrollWidth > preview.clientWidth);
            }
        };
        measure();
        document.fonts?.ready.then(measure);
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(preview);
        return () => observer.disconnect();
    }, [description, isTruncated]);

    const Preview = isTruncated ? 'button' : 'span';

    return (
        <td className="accounting-description-cell">
            <Preview
                ref={previewRef}
                className="accounting-description-preview"
                {...(isTruncated && {
                    type: 'button',
                    'aria-label': `View description for ${name}`,
                    onClick: () => onOpen({ name, description }),
                })}
            >
                {description || '—'}
            </Preview>
        </td>
    );
}

export function AccountingDescriptionDialog({ name, description, onClose }) {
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
            className="modal-card accounting-description-dialog"
            aria-labelledby="accounting-description-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <header className="modal-header">
                <h2 id="accounting-description-title" className="modal-title">Description Details</h2>
                <button type="button" className="modal-close-btn" aria-label="Close description details" onClick={onClose}>
                    <X size={16} />
                </button>
            </header>
            <div className="accounting-description-body">
                <h3>{name}</h3>
                <p>{description}</p>
            </div>
        </dialog>,
        document.body
    );
}
