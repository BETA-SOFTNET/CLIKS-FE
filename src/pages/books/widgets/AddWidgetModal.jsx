import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
    X,
    Check,
    Plus,
    Flame,
    ChevronLeft,
    ChevronRight,
    ArrowUpRight,
    ArrowDownLeft,
} from 'lucide-react';
import { DASHBOARD_WIDGETS } from './widgetsCatalog';

const CALENDAR_SAMPLE_SPEND = {
    1: 450, 2: 0, 3: 1200, 4: 320, 5: 2800, 6: 0, 7: 890, 8: 640, 9: 1500,
};

const WidgetPreview = ({ id }) => {
    switch (id) {
        case 'financial-overview':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', gap: '6px' }}>
                        {[
                            { label: 'Income', val: '₹85,000', pct: '100%', color: '#10B981', deg: 360 },
                            { label: 'Expenses', val: '₹52,000', pct: '61%', color: '#EF4444', deg: 220 },
                            { label: 'Savings', val: '₹33,000', pct: '39%', color: '#2563EB', deg: 140 },
                        ].map((r) => (
                            <div key={r.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                                <div style={{ width: '58px', height: '58px', borderRadius: '50%', background: `conic-gradient(${r.color} ${r.deg}deg, #E2E8F0 0deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: '7.5px', fontWeight: 800, color: '#0F172A', lineHeight: 1.1 }}>
                                        <span>{r.val}</span>
                                        <span style={{ color: r.color, fontSize: '7px' }}>{r.pct}</span>
                                    </div>
                                </div>
                                <span style={{ fontSize: '8.5px', fontWeight: 700, color: '#475569' }}>{r.label}</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 8px', borderRadius: '7px', background: '#ffffff', border: '1px solid #E2E8F0', fontSize: '8.5px' }}>
                        <span style={{ color: '#64748B', fontWeight: 700 }}>Available Account Balance</span>
                        <strong style={{ color: '#0F172A' }}>₹1,42,500</strong>
                    </div>
                </div>
            );

        case 'balance-trend':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <div>
                            <div style={{ fontSize: '8px', color: '#64748B', fontWeight: 700 }}>Current Balance</div>
                            <div style={{ fontSize: '12px', fontWeight: 900, color: '#0F172A' }}>₹1,42,500</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '8px', color: '#64748B', fontWeight: 700 }}>Prev: ₹1,26,800</div>
                            <div style={{ fontSize: '9px', fontWeight: 800, color: '#059669' }}>+12.4%</div>
                        </div>
                    </div>
                    <svg viewBox="0 0 220 62" style={{ width: '100%', height: '62px' }}>
                        <defs>
                            <linearGradient id="modalAreaBlue" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.32" />
                                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.03" />
                            </linearGradient>
                        </defs>
                        <polygon fill="url(#modalAreaBlue)" points="8,56 8,42 52,32 96,38 140,20 212,10 212,56" />
                        <polyline fill="none" stroke="#2563EB" strokeWidth="2.2" points="8,42 52,32 96,38 140,20 212,10" />
                        {[
                            [8, 42], [52, 32], [96, 38], [140, 20], [212, 10],
                        ].map(([cx, cy], idx) => (
                            <circle key={idx} cx={cx} cy={cy} r="2.8" fill="#2563EB" />
                        ))}
                    </svg>
                </div>
            );

        case 'expenses-structure':
            return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '74px', height: '74px', borderRadius: '50%', background: 'conic-gradient(#EF4444 0% 42%, #F59E0B 42% 72%, #2563EB 72% 90%, #10B981 90% 100%)', position: 'relative', flexShrink: 0 }}>
                        <div style={{ position: 'absolute', inset: '17px', borderRadius: '50%', background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '8.5px', fontWeight: 900, color: '#0F172A' }}>
                            ₹48,000
                        </div>
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '8.5px', fontWeight: 700, color: '#334155' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span><span style={{ color: '#EF4444' }}>●</span> Rent</span><span>42% (₹20k)</span></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span><span style={{ color: '#F59E0B' }}>●</span> Food</span><span>30% (₹14.4k)</span></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span><span style={{ color: '#2563EB' }}>●</span> Travel</span><span>18% (₹8.6k)</span></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span><span style={{ color: '#10B981' }}>●</span> Utilities</span><span>10% (₹5k)</span></div>
                    </div>
                </div>
            );

        case 'cash-flow-trend':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <div style={{ display: 'flex', gap: '8px', fontSize: '8px', fontWeight: 700, color: '#475569' }}>
                        <span><span style={{ color: '#10B981' }}>■</span> Income</span>
                        <span><span style={{ color: '#EF4444' }}>■</span> Expenses</span>
                        <span><span style={{ color: '#1D4ED8' }}>—</span> Net Cash Flow</span>
                    </div>
                    <svg viewBox="0 0 220 82" style={{ width: '100%', height: '82px' }}>
                        <line x1="8" y1="40" x2="212" y2="40" stroke="#CBD5E1" strokeWidth="1" />
                        {[
                            { x: 18, inc: 26, exp: 16, lbl: 'Sep' },
                            { x: 68, inc: 30, exp: 18, lbl: 'Oct' },
                            { x: 118, inc: 22, exp: 28, lbl: 'Nov' },
                            { x: 168, inc: 32, exp: 15, lbl: 'Dec' },
                        ].map((b) => (
                            <g key={b.lbl}>
                                <rect x={b.x} y={40 - b.inc} width="14" height={b.inc} rx="2" fill="#10B981" />
                                <rect x={b.x} y="40" width="14" height={b.exp} rx="2" fill="#EF4444" />
                                <text x={b.x + 7} y="78" textAnchor="middle" fontSize="8" fill="#64748B" fontWeight="700">{b.lbl}</text>
                            </g>
                        ))}
                        <polyline fill="none" stroke="#1D4ED8" strokeWidth="2" points="25,30 75,28 125,46 175,23" />
                        {[[25, 30], [75, 28], [125, 46], [175, 23]].map(([cx, cy], i) => (
                            <circle key={i} cx={cx} cy={cy} r="2.6" fill="#1D4ED8" />
                        ))}
                    </svg>
                </div>
            );

        case 'expense-category-trend':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <div style={{ display: 'flex', gap: '8px', fontSize: '8px', fontWeight: 700, color: '#475569' }}>
                        <span><span style={{ color: '#1B6B3A' }}>■</span> Rent</span>
                        <span><span style={{ color: '#2563EB' }}>■</span> Food</span>
                        <span><span style={{ color: '#D97706' }}>■</span> Travel</span>
                    </div>
                    {[
                        { m: 'Sep', a: 45, b: 25, c: 15, tot: '₹42k' },
                        { m: 'Oct', a: 45, b: 30, c: 20, tot: '₹48k' },
                        { m: 'Nov', a: 45, b: 20, c: 12, tot: '₹39k' },
                        { m: 'Dec', a: 45, b: 28, c: 18, tot: '₹45k' },
                    ].map((row) => (
                        <div key={row.m} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '8px', fontWeight: 700 }}>
                            <span style={{ width: '24px', color: '#64748B' }}>{row.m}</span>
                            <div style={{ flex: 1, height: '9px', background: '#E2E8F0', borderRadius: '4px', overflow: 'hidden', display: 'flex' }}>
                                <div style={{ width: `${row.a}%`, background: '#1B6B3A' }} />
                                <div style={{ width: `${row.b}%`, background: '#2563EB' }} />
                                <div style={{ width: `${row.c}%`, background: '#D97706' }} />
                            </div>
                            <span style={{ width: '28px', textAlign: 'right', color: '#0F172A' }}>{row.tot}</span>
                        </div>
                    ))}
                </div>
            );

        case 'nature-of-spending':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', gap: '4px', fontSize: '8px', fontWeight: 700 }}>
                        <span style={{ padding: '2px 6px', borderRadius: '5px', background: '#1B6B3A', color: '#fff' }}>All</span>
                        <span style={{ padding: '2px 6px', borderRadius: '5px', border: '1px solid #CBD5E1', color: '#475569' }}>Must</span>
                        <span style={{ padding: '2px 6px', borderRadius: '5px', border: '1px solid #CBD5E1', color: '#475569' }}>Need</span>
                        <span style={{ padding: '2px 6px', borderRadius: '5px', border: '1px solid #CBD5E1', color: '#475569' }}>Want</span>
                    </div>
                    <div style={{ height: '11px', borderRadius: '999px', overflow: 'hidden', display: 'flex' }}>
                        <div style={{ width: '50%', background: '#DC2626' }} />
                        <div style={{ width: '32%', background: '#F59E0B' }} />
                        <div style={{ width: '18%', background: '#10B981' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '8px', fontWeight: 700 }}>
                        <span style={{ color: '#DC2626' }}>● Must: ₹24k (50%)</span>
                        <span style={{ color: '#D97706' }}>● Need: ₹15.4k (32%)</span>
                        <span style={{ color: '#059669' }}>● Want: ₹8.6k (18%)</span>
                    </div>
                </div>
            );

        case 'last-records':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {[
                        { inc: true, title: 'Salary Credit', sub: 'Salary • Bank • 01 Dec', amt: '+₹85,000' },
                        { inc: false, title: 'Supermarket', sub: 'Groceries • UPI • 05 Dec', amt: '-₹2,450' },
                        { inc: false, title: 'Electricity Bill', sub: 'Utilities • Card • 08 Dec', amt: '-₹1,820' },
                    ].map((r) => (
                        <div key={r.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 6px', background: '#ffffff', borderRadius: '7px', border: '1px solid #E2E8F0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <div style={{ width: '20px', height: '20px', borderRadius: '6px', background: r.inc ? '#ECFDF5' : '#FEF2F2', color: r.inc ? '#059669' : '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    {r.inc ? <ArrowUpRight size={11} /> : <ArrowDownLeft size={11} />}
                                </div>
                                <div>
                                    <div style={{ fontSize: '8.5px', fontWeight: 700, color: '#0F172A' }}>{r.title}</div>
                                    <div style={{ fontSize: '7px', color: '#64748B' }}>{r.sub}</div>
                                </div>
                            </div>
                            <span style={{ fontSize: '8.5px', fontWeight: 800, color: r.inc ? '#059669' : '#DC2626' }}>{r.amt}</span>
                        </div>
                    ))}
                </div>
            );

        case 'daily-spending-allowance':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <span style={{ fontSize: '12px', fontWeight: 900, color: '#1B6B3A' }}>₹1,250 / day</span>
                        <span style={{ fontSize: '8px', fontWeight: 700, color: '#64748B' }}>16 days left incl. today</span>
                    </div>
                    <div style={{ height: '9px', borderRadius: '999px', background: '#E2E8F0', overflow: 'hidden' }}>
                        <div style={{ width: '56%', height: '100%', background: 'linear-gradient(90deg, #10B981, #F59E0B)' }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', fontSize: '8px' }}>
                        <div style={{ background: '#ffffff', padding: '4px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                            <div style={{ color: '#64748B' }}>Budget</div><strong>₹45,000</strong>
                        </div>
                        <div style={{ background: '#ffffff', padding: '4px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                            <div style={{ color: '#64748B' }}>Spent</div><strong>₹25,000</strong>
                        </div>
                        <div style={{ background: '#ECFDF5', padding: '4px', borderRadius: '6px' }}>
                            <div style={{ color: '#059669' }}>Remaining</div><strong>₹20,000</strong>
                        </div>
                    </div>
                </div>
            );

        case 'no-spend-streak':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', fontSize: '8px' }}>
                        <div style={{ background: '#ECFDF5', padding: '4px', borderRadius: '6px' }}>
                            <div style={{ color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '2px' }}><Flame size={10} color="#EA580C" /> Streak</div>
                            <strong style={{ display: 'block', fontSize: '10px' }}>4 days</strong>
                        </div>
                        <div style={{ background: '#ffffff', padding: '4px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                            <div style={{ color: '#64748B', fontWeight: 700 }}>Longest</div>
                            <strong style={{ display: 'block', fontSize: '10px' }}>9 days</strong>
                        </div>
                        <div style={{ background: '#ffffff', padding: '4px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                            <div style={{ color: '#64748B', fontWeight: 700 }}>Month</div>
                            <strong style={{ display: 'block', fontSize: '10px' }}>14 days</strong>
                        </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '3px' }}>
                        {[
                            { d: 'Mon', st: 'ok' },
                            { d: 'Tue', st: 'no' },
                            { d: 'Wed', st: 'ok' },
                            { d: 'Thu', st: 'ok' },
                            { d: 'Fri', st: 'ok' },
                            { d: 'Sat', st: 'ok' },
                            { d: 'Sun', st: 'fut' },
                        ].map((item) => (
                            <div key={item.d} style={{ flex: 1, textAlign: 'center', padding: '3px 0', borderRadius: '5px', fontSize: '7.5px', fontWeight: 800, background: item.st === 'fut' ? '#E2E8F0' : (item.st === 'ok' ? '#DCFCE7' : '#FEE2E2'), color: item.st === 'fut' ? '#64748B' : (item.st === 'ok' ? '#15803D' : '#DC2626') }}>
                                <div>{item.d}</div>
                                <div>{item.st === 'fut' ? '—' : (item.st === 'ok' ? '✓' : '×')}</div>
                            </div>
                        ))}
                    </div>
                </div>
            );

        case 'upcoming-commitments':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '8.5px', fontWeight: 800 }}>
                        <span style={{ color: '#64748B' }}>Next 30 Days</span>
                        <span style={{ color: '#DC2626' }}>Total: ₹31,399</span>
                    </div>
                    {[
                        { name: 'Rent Due', meta: 'Housing • 08 Dec', amt: '₹18,000', overdue: true },
                        { name: 'Broadband', meta: 'Renewal • 15 Dec', amt: '₹999', overdue: false },
                        { name: 'Car EMI', meta: 'Loan • 20 Dec', amt: '₹12,400', overdue: false },
                    ].map((c) => (
                        <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 6px', borderRadius: '6px', background: c.overdue ? '#FEF2F2' : '#ffffff', border: c.overdue ? '1px solid #FECACA' : '1px solid #E2E8F0', fontSize: '8px' }}>
                            <div>
                                <div style={{ fontWeight: 700, color: c.overdue ? '#B91C1C' : '#0F172A' }}>
                                    {c.name} {c.overdue && <span style={{ background: '#DC2626', color: '#fff', padding: '0 4px', borderRadius: '3px', fontSize: '6.5px' }}>Overdue</span>}
                                </div>
                                <div style={{ fontSize: '7px', color: '#64748B' }}>{c.meta}</div>
                            </div>
                            <strong style={{ color: c.overdue ? '#DC2626' : '#0F172A' }}>{c.amt}</strong>
                        </div>
                    ))}
                </div>
            );

        case 'spending-calendar':
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ border: '1px solid #E2E8F0', background: '#ffffff', borderRadius: '4px', padding: '1px', display: 'inline-flex' }}><ChevronLeft size={10} /></span>
                            <strong style={{ fontSize: '9px', color: '#0F172A' }}>December 2026</strong>
                            <span style={{ border: '1px solid #E2E8F0', background: '#ffffff', borderRadius: '4px', padding: '1px', display: 'inline-flex' }}><ChevronRight size={10} /></span>
                        </div>
                        <span style={{ fontSize: '7.5px', fontWeight: 700, color: '#475569' }}>Total: ₹7,820</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px' }}>
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((wd) => (
                            <div key={wd} style={{ textAlign: 'center', fontSize: '6.5px', fontWeight: 800, color: '#64748B' }}>{wd}</div>
                        ))}
                        {/* Dec 1, 2026 is a Tuesday (index 2) */}
                        <div />
                        <div />
                        {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                            const isFuture = day > 9;
                            const spend = CALENDAR_SAMPLE_SPEND[day] ?? 0;
                            let bg = '#F1F5F9';
                            let fg = '#94A3B8';
                            if (!isFuture) {
                                if (spend === 0) {
                                    bg = '#ECFDF5';
                                    fg = '#065F46';
                                } else if (spend < 700) {
                                    bg = '#A7F3D0';
                                    fg = '#064E3B';
                                } else if (spend < 1500) {
                                    bg = '#34D399';
                                    fg = '#022C22';
                                } else {
                                    bg = '#059669';
                                    fg = '#ffffff';
                                }
                            }
                            return (
                                <div
                                    key={day}
                                    style={{
                                        height: '15px',
                                        borderRadius: '3px',
                                        background: bg,
                                        color: fg,
                                        fontSize: '7px',
                                        fontWeight: 800,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {day}
                                </div>
                            );
                        })}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '7px', fontWeight: 700, color: '#64748B' }}>
                        <span>Future: Neutral</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                            Low
                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#ECFDF5', border: '1px solid #D1FAE5' }} />
                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#A7F3D0' }} />
                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#34D399' }} />
                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#059669' }} />
                            High
                        </span>
                    </div>
                </div>
            );

        case 'savings-rate':
            return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '68px', height: '68px', borderRadius: '50%', background: 'conic-gradient(#10B981 0% 38.8%, #F97316 38.8% 100%)', position: 'relative', flexShrink: 0 }}>
                        <div style={{ position: 'absolute', inset: '14px', borderRadius: '50%', background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', fontWeight: 900, color: '#059669' }}>38.8%</div>
                    </div>
                    <div style={{ flex: 1, fontSize: '8.5px', fontWeight: 700, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Total Income</span><strong>₹85,000</strong></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#EA580C' }}>● Expenses</span><strong>₹52,000</strong></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#059669' }}>● Net Savings</span><strong>₹33,000</strong></div>
                    </div>
                </div>
            );

        default:
            return null;
    }
};

const AddWidgetModal = ({ isOpen, existingIds = [], onClose, onAddWidgets }) => {
    const [selectedIds, setSelectedIds] = useState([]);

    useEffect(() => {
        if (!isOpen) return undefined;
        setSelectedIds([]);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener('keydown', onKey);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const existingSet = new Set(existingIds);

    const toggleId = (id) => {
        if (existingSet.has(id)) return;
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const handleConfirm = () => {
        if (selectedIds.length === 0) return;
        onAddWidgets(selectedIds);
        onClose();
    };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Add Financial Analytics Cards"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.5)',
                backdropFilter: 'blur(6px)',
                zIndex: 3100,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
            }}
        >
            <div
                style={{
                    background: 'var(--card-bg, #ffffff)',
                    color: 'var(--text-main, #0F172A)',
                    width: '1080px',
                    maxWidth: '96vw',
                    maxHeight: '90vh',
                    borderRadius: '18px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                }}
            >
                <div style={{ padding: '1.1rem 1.4rem', borderBottom: '1px solid var(--border-color, #E2E8F0)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 850, color: 'var(--text-main, #0F172A)' }}>Add Financial Analytics Cards</h2>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: 'var(--text-muted, #64748B)' }}>
                            Choose widgets to add to your dashboard. Previews below show sample data.
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onClose}
                        style={{ border: '1px solid var(--border-color, #E2E8F0)', background: 'var(--bg-muted, #F8FAFC)', color: 'var(--text-main, #0F172A)', borderRadius: '10px', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="add-widget-modal-grid" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '1.1rem 1.4rem' }}>
                    {DASHBOARD_WIDGETS.map((w) => {
                        const Icon = w.icon;
                        const alreadyAdded = existingSet.has(w.id);
                        const isSelected = selectedIds.includes(w.id);
                        return (
                            <div
                                key={w.id}
                                role="button"
                                tabIndex={alreadyAdded ? -1 : 0}
                                aria-disabled={alreadyAdded}
                                onClick={() => toggleId(w.id)}
                                onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === ' ') && !alreadyAdded) {
                                        e.preventDefault();
                                        toggleId(w.id);
                                    }
                                }}
                                style={{
                                    border: isSelected ? '2px solid #1B6B3A' : '1px solid var(--border-color, #E2E8F0)',
                                    borderRadius: '14px',
                                    padding: '0.95rem',
                                    background: 'var(--card-bg, #ffffff)',
                                    cursor: alreadyAdded ? 'default' : 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    gap: '0.65rem',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '9px', background: '#ECFDF5', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <Icon size={16} />
                                        </div>
                                        <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-main, #0F172A)' }}>{w.title}</span>
                                    </div>

                                    {alreadyAdded ? (
                                        <span style={{ fontSize: '0.65rem', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '999px', background: '#DCFCE7', color: '#166534', whiteSpace: 'nowrap' }}>
                                            Already Added
                                        </span>
                                    ) : (
                                        <span
                                            style={{
                                                width: '22px',
                                                height: '22px',
                                                borderRadius: '6px',
                                                border: isSelected ? 'none' : '1.5px solid #CBD5E1',
                                                background: isSelected ? '#1B6B3A' : 'transparent',
                                                color: '#ffffff',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0,
                                            }}
                                        >
                                            {isSelected && <Check size={14} />}
                                        </span>
                                    )}
                                </div>

                                <div style={{ background: '#F8FAFC', borderRadius: '10px', padding: '0.6rem', border: '1px solid #F1F5F9', minHeight: '112px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                                    <div style={{ fontSize: '8px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', marginBottom: '5px' }}>
                                        Sample Preview
                                    </div>
                                    <WidgetPreview id={w.id} />
                                </div>

                                <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted, #64748B)', lineHeight: 1.4 }}>
                                    {w.desc}
                                </p>
                            </div>
                        );
                    })}
                </div>

                <div style={{ padding: '0.95rem 1.4rem', borderTop: '1px solid var(--border-color, #E2E8F0)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-muted, #F8FAFC)', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted, #64748B)' }}>
                        {selectedIds.length} card{selectedIds.length === 1 ? '' : 's'} selected
                    </span>
                    <div style={{ display: 'flex', gap: '0.6rem' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{ padding: '0.5rem 1rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', background: 'var(--card-bg, #ffffff)', color: 'var(--text-main, #0F172A)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={selectedIds.length === 0}
                            onClick={handleConfirm}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 1.1rem', borderRadius: '10px', border: 'none', background: '#1B6B3A', color: '#ffffff', fontWeight: 800, fontSize: '0.8rem', cursor: selectedIds.length > 0 ? 'pointer' : 'not-allowed', opacity: selectedIds.length > 0 ? 1 : 0.5 }}
                        >
                            <Plus size={15} /> Add Selected Cards
                        </button>
                    </div>
                </div>
            </div>
            <style>{`
                .add-widget-modal-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 0.9rem;
                }
                @media (max-width: 960px) {
                    .add-widget-modal-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }
                }
                @media (max-width: 600px) {
                    .add-widget-modal-grid {
                        grid-template-columns: 1fr;
                    }
                }
            `}</style>
        </div>,
        document.body,
    );
};

export default AddWidgetModal;
