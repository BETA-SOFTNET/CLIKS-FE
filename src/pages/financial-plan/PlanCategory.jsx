import { useMemo, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { categories } from './planCalculations';

export default function PlanCategory({ value, onChange, filter }) {
    const options = useMemo(() => filter ? ['All Categories', ...Object.keys(categories)] : Object.keys(categories), [filter]);
    const [position, setPosition] = useState(null);
    const trigger = useRef(null);
    const menu = useRef(null);
    const id = useId();
    const label = filter ? 'Category Filter' : 'Category';
    function toggle() {
        if (position) return setPosition(null);
        const rect = trigger.current.getBoundingClientRect();
        const width = Math.min(innerWidth - 24, Math.max(230, rect.width));
        const above = innerHeight - rect.bottom < 212 && rect.top > innerHeight - rect.bottom;
        const space = (above ? rect.top : innerHeight - rect.bottom) - 12;
        setPosition({ width, left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)),
            maxHeight: Math.min(200, space), ...(above ? { bottom: innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) });
    }
    useEffect(() => {
        if (!position) return;
        menu.current.scrollTop = Math.max(0, options.indexOf(value) - 3) * 40;
        menu.current.querySelector('[aria-selected=true]')?.focus({ preventScroll: true });
        const close = e => {
            if (!menu.current?.contains(e.target) && !trigger.current?.contains(e.target)) setPosition(null);
        };
        const resize = () => setPosition(null);
        window.addEventListener('resize', resize);
        document.addEventListener('pointerdown', close);
        document.addEventListener('focusin', close);
        document.addEventListener('scroll', close, true);
        return () => {
            window.removeEventListener('resize', resize);
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('focusin', close);
            document.removeEventListener('scroll', close, true);
        };
    }, [position, value, options]);
    function keydown(e) {
        const index = options.indexOf(e.target.textContent);
        const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 }[e.key];
        if (next != null) {
            e.preventDefault();
            menu.current.children[(next + options.length) % options.length].focus();
        } else if (e.key === 'Escape' || e.key === 'Tab') {
            setPosition(null);
            trigger.current.focus();
        }
    }
    return <div className="mp-category">
        {!filter && <label htmlFor={id}>Category</label>}
        <button id={id} ref={trigger} type="button" aria-label={label} aria-haspopup="listbox"
            aria-expanded={!!position} onClick={toggle}>{value}<ChevronDown size={16}/></button>
        {position && createPortal(<div ref={menu} className="mp-options" style={position} role="listbox"
            aria-label={label} onKeyDown={keydown}>
            {options.map(name => <button key={name} role="option" type="button" aria-selected={name === value}
                onClick={() => { onChange(name); setPosition(null); trigger.current.focus(); }}>{name}</button>)}
        </div>, document.body)}
    </div>;
}
