import React, { useState, useRef } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence, useScroll, useSpring, useMotionValueEvent } from 'framer-motion';
import {
    CheckCircle2,
    ArrowRight,
    ArrowLeftRight,
    Users,
    Split,
    Layers,
    Target,
    Calculator,
    BarChart3,
    TrendingUp,
    ShoppingBag,
    ShieldCheck,
    Wallet,
    Sparkles,
    Lock,
    CreditCard,
    Briefcase
} from 'lucide-react';
import { CardDeal } from '../ui/CardDeal';
import {
    CASHFLOW_CARDS_DATA,
    ECOSYSTEM_STRIP_ITEMS,
    SUBSCRIPTION_TIERS,
    WHY_CHOOSE_BENEFITS
} from './landingData';
import {
    PeopleSplitMockup,
    SegregationPlannerMockup,
    FalcReportsMockup,
    InvestmentsLoyaltyMockup
} from './DashboardMockups';

const SectionHeading = ({ badge, title, subtitle, light = false }) => (
    <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.45 }}
        className="max-w-3xl mx-auto text-center mb-12 lg:mb-14"
    >
        {badge && (
            <span
                className={`inline-block px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-3 border ${
                    light
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200/80'
                }`}
            >
                {badge}
            </span>
        )}
        <h2
            className={`text-2xl sm:text-4xl font-black tracking-tight leading-tight ${
                light ? 'text-white' : 'text-slate-900'
            }`}
        >
            {title}
        </h2>
        {subtitle && (
            <p className={`mt-3.5 text-sm sm:text-base leading-relaxed ${light ? 'text-slate-300' : 'text-slate-600'}`}>
                {subtitle}
            </p>
        )}
    </motion.div>
);

const StickySplitShowcase = ({
    id,
    badge,
    title,
    subtitle,
    features,
    mockup,
    reverse = false,
    bgClass = 'bg-white'
}) => (
    <section id={id} className={`py-20 lg:py-28 ${bgClass} border-t border-slate-100`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
                {/* Sticky Text Column */}
                <div className={`lg:col-span-5 lg:sticky lg:top-28 ${reverse ? 'lg:order-2' : 'lg:order-1'}`}>
                    <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider mb-4">
                        {badge}
                    </span>
                    <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 leading-tight">
                        {title}
                    </h2>
                    <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">{subtitle}</p>

                    <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                        {features.map((feat, idx) => (
                            <motion.div
                                key={feat.title}
                                initial={{ opacity: 0, x: reverse ? 14 : -14 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                viewport={{ once: true, amount: 0.3 }}
                                transition={{ duration: 0.35, delay: idx * 0.05 }}
                                className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 hover:border-emerald-300 transition-colors"
                            >
                                <div className="flex items-start gap-2.5">
                                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-xs font-extrabold text-slate-900">{feat.title}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{feat.desc}</p>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>

                {/* Visual Mockup Column */}
                <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.5 }}
                    className={`lg:col-span-7 ${reverse ? 'lg:order-1' : 'lg:order-2'}`}
                >
                    {mockup}
                </motion.div>
            </div>
        </div>
    </section>
);

const CONNECTED_TOOL_PREVIEWS = {
    people: {
        tag: 'Peer & Contact Settlements',
        metricLabel: 'Active Contacts',
        metricValue: '24 Settled',
        rows: [
            { title: 'Ramesh Traders', sub: 'Peer transfer • Verified', val: '+₹4,200', badge: 'Settled' },
            { title: 'Ananya S.', sub: 'Shared expense', val: '₹1,150', badge: 'Pending' }
        ]
    },
    transaction: {
        tag: 'Categorized Cashflow Log',
        metricLabel: 'Monthly Entries',
        metricValue: '148 Logged',
        rows: [
            { title: 'Monthly Salary Credit', sub: 'Income • HDFC Bank', val: '+₹1,20,000', badge: 'Cleared' },
            { title: 'Groceries & Utilities', sub: 'Expense • Needs Bucket', val: '-₹3,840', badge: 'Tagged' }
        ]
    },
    segregation: {
        tag: 'Automated Fund Buckets',
        metricLabel: 'Allocated Reserves',
        metricValue: '3 Buckets',
        bars: [
            { label: 'Needs & Bills', pct: 50, amt: '₹60,000' },
            { label: 'Savings & Goals', pct: 30, amt: '₹36,000' },
            { label: 'Wants & Buffer', pct: 20, amt: '₹24,000' }
        ]
    },
    falc: {
        tag: 'Built-In Financial Calculators',
        metricLabel: '5 Calculators',
        metricValue: 'EMI • GST • SIP',
        chips: ['EMI Calculator', 'GST Calculator', 'SIP Calculator', 'Income Tax Calculator', 'PPF & FD'],
        rows: [
            { title: 'Sample SIP Projection', sub: '₹15,000/mo @ 12% for 10Y', val: '₹34.8L', badge: 'Instant' }
        ]
    },
    planner: {
        tag: 'Scheduled Payments & Goals',
        metricLabel: 'Upcoming Goals',
        metricValue: 'On Track',
        rows: [
            { title: 'Education & Life Plan', sub: 'Target Milestone', val: '82% Funded', badge: 'Goal' },
            { title: 'Recurring EMI Payout', sub: 'Scheduled Auto-Reminder', val: '₹18,500', badge: 'Planned' }
        ]
    },
    split: {
        tag: 'Group Bill Splitting',
        metricLabel: 'Group Expense',
        metricValue: '₹3,600 ÷ 3',
        rows: [
            { title: 'Goa Trip & Stay', sub: '3 Members • ₹1,200 each', val: '2 Paid', badge: 'Active' },
            { title: 'Flat Utility Split', sub: 'Equal share • Auto-tracked', val: '₹1,200', badge: 'Settled' }
        ]
    }
};

const CONSTELLATION_POSITIONS = [
    { top: '6%', left: '6%' },                     // 0: Top-Left (People)
    { top: '2%', left: '50%', centerX: true },      // 1: Top-Center (Transaction)
    { top: '6%', right: '6%' },                    // 2: Top-Right (Segregation)
    { bottom: '6%', right: '6%' },                 // 3: Bottom-Right (Falc)
    { bottom: '2%', left: '50%', centerX: true },   // 4: Bottom-Center (Planner)
    { bottom: '6%', left: '6%' }                   // 5: Bottom-Left (Split & Collect)
];

const SPOKE_LINES = [
    { x1: '50%', y1: '50%', x2: '18%', y2: '18%' },
    { x1: '50%', y1: '50%', x2: '50%', y2: '14%' },
    { x1: '50%', y1: '50%', x2: '82%', y2: '18%' },
    { x1: '50%', y1: '50%', x2: '82%', y2: '82%' },
    { x1: '50%', y1: '50%', x2: '50%', y2: '86%' },
    { x1: '50%', y1: '50%', x2: '18%', y2: '82%' }
];

const ECOSYSTEM_ICON_MAP = {
    people: Users,
    transaction: ArrowLeftRight,
    segregation: Layers,
    falc: Calculator,
    planner: Target,
    split: Split
};

const FinancialLifeConnectedSection = () => {
    const [activeIndex, setActiveIndex] = useState(0);
    const sectionRef = useRef(null);

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ['start start', 'end end']
    });

    const smoothProgress = useSpring(scrollYProgress, {
        stiffness: 140,
        damping: 26,
        restDelta: 0.001
    });

    useMotionValueEvent(smoothProgress, 'change', (latest) => {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
        const idx = Math.min(
            ECOSYSTEM_STRIP_ITEMS.length - 1,
            Math.max(0, Math.floor(latest * ECOSYSTEM_STRIP_ITEMS.length))
        );
        if (idx !== activeIndex) {
            setActiveIndex(idx);
        }
    });

    const handleSelectTool = (idx) => {
        setActiveIndex(idx);
        if (typeof window !== 'undefined' && window.innerWidth >= 1024 && sectionRef.current) {
            const rect = sectionRef.current.getBoundingClientRect();
            const scrollable = Math.max(1, rect.height - window.innerHeight);
            const targetTop = window.scrollY + rect.top + scrollable * ((idx + 0.5) / ECOSYSTEM_STRIP_ITEMS.length);
            window.scrollTo({ top: targetTop, behavior: 'smooth' });
        }
    };

    const activeItem = ECOSYSTEM_STRIP_ITEMS[activeIndex] || ECOSYSTEM_STRIP_ITEMS[0];
    const preview = CONNECTED_TOOL_PREVIEWS[activeItem.id] || CONNECTED_TOOL_PREVIEWS.people;
    const ActiveIcon = ECOSYSTEM_ICON_MAP[activeItem.id] || Users;

    return (
        <section
            id="sec-financial-life"
            ref={sectionRef}
            className="relative bg-white text-slate-900 border-t border-slate-100 lg:h-[320svh]"
        >
            <div className="lg:sticky lg:top-0 lg:min-h-[100svh] lg:flex lg:flex-col lg:justify-center py-16 lg:py-10 overflow-hidden relative">
                {/* Soft multi-color SVG gradient washes & floating perspective discs */}
                <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full"
                    xmlns="http://www.w3.org/2000/svg"
                >
                    <defs>
                        <radialGradient id="cliks-cyan-glow" cx="20%" cy="72%" r="48%">
                            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.65" />
                            <stop offset="45%" stopColor="#A7F3D0" stopOpacity="0.32" />
                            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                        </radialGradient>
                        <radialGradient id="cliks-peach-glow" cx="82%" cy="62%" r="48%">
                            <stop offset="0%" stopColor="#FED7AA" stopOpacity="0.68" />
                            <stop offset="50%" stopColor="#FDE68A" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                        </radialGradient>
                        <radialGradient id="cliks-top-mint" cx="50%" cy="10%" r="45%">
                            <stop offset="0%" stopColor="#D1FAE5" stopOpacity="0.45" />
                            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                        </radialGradient>
                        <linearGradient id="cliks-disc-peach" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.55" />
                            <stop offset="100%" stopColor="#FED7AA" stopOpacity="0.15" />
                        </linearGradient>
                        <linearGradient id="cliks-disc-sky" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.45" />
                            <stop offset="100%" stopColor="#A7F3D0" stopOpacity="0.15" />
                        </linearGradient>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#cliks-cyan-glow)" />
                    <rect width="100%" height="100%" fill="url(#cliks-peach-glow)" />
                    <rect width="100%" height="100%" fill="url(#cliks-top-mint)" />
                    <ellipse cx="9%" cy="22%" rx="26" ry="11" fill="url(#cliks-disc-sky)" />
                    <ellipse cx="14%" cy="30%" rx="18" ry="8" fill="url(#cliks-disc-sky)" />
                    <ellipse cx="6%" cy="36%" rx="22" ry="9" fill="url(#cliks-disc-peach)" />
                    <ellipse cx="12%" cy="84%" rx="28" ry="12" fill="url(#cliks-disc-sky)" />
                    <ellipse cx="90%" cy="20%" rx="28" ry="12" fill="url(#cliks-disc-peach)" />
                    <ellipse cx="84%" cy="29%" rx="20" ry="8.5" fill="url(#cliks-disc-peach)" />
                    <ellipse cx="93%" cy="35%" rx="22" ry="9" fill="url(#cliks-disc-sky)" />
                    <ellipse cx="88%" cy="83%" rx="30" ry="12" fill="url(#cliks-disc-peach)" />
                </svg>

                <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                    <motion.div
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.45 }}
                        className="max-w-3xl mx-auto text-center mb-8 lg:mb-8"
                    >
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold uppercase tracking-wider mb-3">
                            Connected Personal Ecosystem
                        </span>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight">
                            Your Financial Life, <span className="text-emerald-700">Connected.</span>
                        </h2>
                        <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                            Scroll to cycle through all six connected personal finance tools orbiting one unified CLIKS core.
                        </p>
                    </motion.div>

                    {/* Desktop Orbital Constellation Hub */}
                    <div className="hidden lg:block relative max-w-5xl mx-auto h-[540px]">
                        <svg className="pointer-events-none absolute inset-0 w-full h-full" aria-hidden="true">
                            <circle cx="50%" cy="50%" r="175" fill="none" stroke="rgba(16, 185, 129, 0.14)" strokeWidth="1" strokeDasharray="5 5" />
                            <circle cx="50%" cy="50%" r="265" fill="none" stroke="rgba(4, 120, 87, 0.10)" strokeWidth="1" />
                            <motion.circle
                                cx="50%"
                                cy="50%"
                                r="265"
                                fill="none"
                                stroke="#059669"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                style={{ pathLength: smoothProgress, rotate: -135, transformOrigin: '50% 50%' }}
                            />
                            {SPOKE_LINES.map((line, i) => {
                                const isSelected = i === activeIndex;
                                return (
                                    <line
                                        key={i}
                                        x1={line.x1}
                                        y1={line.y1}
                                        x2={line.x2}
                                        y2={line.y2}
                                        stroke={isSelected ? '#059669' : 'rgba(148, 163, 184, 0.3)'}
                                        strokeWidth={isSelected ? 2.5 : 1.25}
                                        strokeDasharray={isSelected ? 'none' : '5 5'}
                                        style={{ transition: 'stroke 0.25s ease, stroke-width 0.25s ease' }}
                                    />
                                );
                            })}
                        </svg>

                        {/* 6 Floating Orbital Tool Nodes */}
                        {ECOSYSTEM_STRIP_ITEMS.map((tool, idx) => {
                            const Icon = ECOSYSTEM_ICON_MAP[tool.id] || Users;
                            const isActive = idx === activeIndex;
                            const pos = CONSTELLATION_POSITIONS[idx];
                            const toolPreview = CONNECTED_TOOL_PREVIEWS[tool.id];
                            return (
                                <div
                                    key={tool.id}
                                    className={`absolute z-20 ${pos.centerX ? '-translate-x-1/2' : ''}`}
                                    style={{
                                        top: pos.top,
                                        bottom: pos.bottom,
                                        left: pos.left,
                                        right: pos.right
                                    }}
                                >
                                    <motion.button
                                        type="button"
                                        onClick={() => handleSelectTool(idx)}
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        initial={{ opacity: 0, scale: 0.85 }}
                                        whileInView={{ opacity: 1, scale: 1 }}
                                        viewport={{ once: true }}
                                        transition={{ delay: idx * 0.06, type: 'spring', stiffness: 260, damping: 20 }}
                                        whileHover={{ scale: 1.06, y: -3 }}
                                        className={`flex items-center gap-3 px-4 py-3 rounded-full border transition-all whitespace-nowrap ${
                                            isActive
                                                ? 'bg-emerald-700 text-white border-emerald-800 shadow-xl shadow-emerald-900/25'
                                                : 'bg-white/95 text-slate-800 border-slate-200 hover:border-emerald-300 shadow-md shadow-slate-900/5'
                                        }`}
                                    >
                                        <span
                                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                                isActive ? 'bg-white/20 text-white' : 'bg-emerald-50'
                                            }`}
                                            style={!isActive ? { color: tool.color } : undefined}
                                        >
                                            <Icon size={17} />
                                        </span>
                                        <div className="text-left pr-1">
                                            <div className="text-sm font-extrabold leading-tight">{tool.title}</div>
                                            <div className={`text-[10.5px] font-semibold ${isActive ? 'text-emerald-100' : 'text-slate-400'}`}>
                                                {toolPreview?.metricValue}
                                            </div>
                                        </div>
                                    </motion.button>
                                </div>
                            );
                        })}

                        {/* Central Circular Connected Hub */}
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-[290px] h-[290px]">
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -inset-4 rounded-full opacity-80 blur-xl"
                                style={{
                                    background: 'linear-gradient(135deg, rgba(16,185,129,0.28), rgba(56,189,248,0.22), rgba(251,146,60,0.26))'
                                }}
                            />
                            <div className="relative w-full h-full rounded-full bg-white/95 backdrop-blur-md border-2 border-emerald-200/90 shadow-2xl shadow-emerald-950/15 flex flex-col items-center justify-center text-center px-7 py-6 overflow-hidden">
                                <AnimatePresence mode="popLayout" initial={false}>
                                    <motion.div
                                        key={activeItem.id}
                                        initial={{ opacity: 0, scale: 0.92 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.92 }}
                                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                        className="w-full flex flex-col items-center space-y-2.5"
                                    >
                                        <div
                                            className="w-14 h-14 rounded-2xl text-white flex items-center justify-center shadow-lg"
                                            style={{
                                                background: `linear-gradient(135deg, ${activeItem.color}, #10b981)`
                                            }}
                                        >
                                            <ActiveIcon size={26} />
                                        </div>
                                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-700">
                                            {preview.tag}
                                        </span>
                                        <h3 className="text-2xl font-black text-slate-900 leading-none tracking-tight">
                                            {activeItem.title}
                                        </h3>
                                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 max-w-[24ch]">
                                            {activeItem.description}
                                        </p>
                                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-extrabold text-emerald-800">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                            {preview.metricValue}
                                        </span>
                                    </motion.div>
                                </AnimatePresence>
                            </div>
                        </div>
                    </div>

                    {/* Horizontal Live Strip Below Constellation */}
                    <div className="hidden lg:block max-w-3xl mx-auto mt-5">
                        <AnimatePresence mode="popLayout" initial={false}>
                            <motion.div
                                key={activeItem.id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                transition={{ duration: 0.2 }}
                                className="flex flex-wrap items-center justify-center gap-3"
                            >
                                {preview.chips &&
                                    preview.chips.map((chip) => (
                                        <span
                                            key={chip}
                                            className="px-4 py-2 rounded-full bg-white/95 border border-emerald-200/80 shadow-sm text-xs font-bold text-slate-800"
                                        >
                                            {chip}
                                        </span>
                                    ))}
                                {preview.bars &&
                                    preview.bars.map((bar) => (
                                        <div
                                            key={bar.label}
                                            className="flex items-center gap-3 px-4 py-2 rounded-full bg-white/95 border border-emerald-200/80 shadow-sm text-xs"
                                        >
                                            <span className="font-bold text-slate-700">{bar.label}</span>
                                            <span className="font-extrabold text-emerald-700">{bar.amt}</span>
                                        </div>
                                    ))}
                                {preview.rows &&
                                    preview.rows.map((row) => (
                                        <div
                                            key={row.title}
                                            className="flex items-center gap-3 px-4 py-2 rounded-full bg-white/95 border border-emerald-200/80 shadow-sm text-xs"
                                        >
                                            <span className="font-bold text-slate-900">{row.title}</span>
                                            <span className="text-slate-400">•</span>
                                            <span className="text-slate-500">{row.sub}</span>
                                            <span className="font-extrabold text-emerald-700">{row.val}</span>
                                        </div>
                                    ))}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Mobile / Tablet Compact Pill Switcher + Hub */}
                    <div className="lg:hidden space-y-5">
                        <div className="flex flex-wrap justify-center gap-2">
                            {ECOSYSTEM_STRIP_ITEMS.map((tool, idx) => {
                                const Icon = ECOSYSTEM_ICON_MAP[tool.id] || Users;
                                const isActive = idx === activeIndex;
                                return (
                                    <button
                                        key={tool.id}
                                        type="button"
                                        onClick={() => setActiveIndex(idx)}
                                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-extrabold border transition-all ${
                                            isActive
                                                ? 'bg-emerald-700 text-white border-emerald-800 shadow-md'
                                                : 'bg-white text-slate-700 border-slate-200'
                                        }`}
                                    >
                                        <Icon size={14} />
                                        <span>{tool.title}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="rounded-3xl bg-white border border-emerald-200 p-5 shadow-xl space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
                                        <ActiveIcon size={18} />
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-extrabold uppercase text-emerald-700">{activeItem.subtitle}</div>
                                        <h3 className="text-base font-black text-slate-900">{activeItem.title}</h3>
                                    </div>
                                </div>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">{activeItem.description}</p>
                            <div className="flex flex-wrap gap-2">
                                {activeItem.highlights.map((chip) => (
                                    <span
                                        key={chip}
                                        className="px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800"
                                    >
                                        {chip}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

const FeatureSections = ({ onLogin, onNavigatePricing }) => {
    const dealCards = CASHFLOW_CARDS_DATA.map((card) => ({
        label: `${card.title}: ${card.subtitle}`,
        content: (
            <div className="h-full w-full bg-[var(--deal-bg,#ffffff)] text-[var(--deal-ink,#0f172a)] [container-type:size] border border-slate-200/90 shadow-lg">
                <div className="flex h-full flex-col justify-between p-[6cqw]">
                    <div>
                        <span className="inline-block px-2.5 py-1 rounded-full text-[3.2cqw] font-extrabold tracking-wider uppercase bg-emerald-500/15 text-emerald-600 mb-[2.5cqw]">
                            {card.badge}
                        </span>
                        <h3 className="text-[7.2cqw] leading-[1.08] font-black tracking-[-0.02em]">
                            {card.title}
                        </h3>
                        <p className="mt-[2cqw] text-[3.6cqw] leading-[1.35] text-[var(--deal-mute,#64748b)]">
                            {card.subtitle}
                        </p>
                    </div>
                    <div className="space-y-[1.4cqw]">
                        {card.points.map((pt) => (
                            <div key={pt} className="flex items-center gap-[2cqw] text-[3.5cqw] font-semibold">
                                <span className="w-[1.8cqw] h-[1.8cqw] rounded-full bg-emerald-500 shrink-0" />
                                <span>{pt}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        )
    }));

    return (
        <>
            {/* Section 4: CardDeal 3D Curled-Card Wind Animation — Cashflow & Ledger */}
            <div id="sec-cashflow-suite" className="bg-white">
                <CardDeal cards={dealCards} tint="#059669" tintInk="#ffffff" curl={95} length={3.2}>
                    <div className="absolute inset-0 bg-[#042419]" />
                    <div
                        className="absolute inset-x-[-20%] bottom-0 h-[110svh]"
                        style={{
                            opacity: 'calc(0.12 + var(--form) * 0.88)',
                            translate: '0 calc((1 - var(--form)) * 18svh)'
                        }}
                    >
                        <div className="absolute inset-0 bg-[radial-gradient(55%_62%_at_50%_100%,#d1fae5_0%,#34d399_18%,#059669_36%,#065f46_56%,#042419_82%,transparent_96%)]" />
                    </div>
                    <div
                        className="pointer-events-none absolute inset-0 flex items-center justify-center px-5 pb-[6svh] text-center"
                        style={{
                            opacity: 'clamp(0, 1 - (var(--p) - 0.01) * 11, 1)',
                            translate: '0 calc(clamp(0, var(--p) - 0.01, 0.1) * -120px)'
                        }}
                    >
                        <div className="max-w-3xl">
                            <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold uppercase tracking-wider mb-4">
                                Core Money Suite
                            </span>
                            <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
                                Take Complete Control of Your Personal Finances.
                            </h2>
                            <p className="mt-4 text-sm sm:text-base text-emerald-100/80">
                                Scroll to deal through Cashflow, Income &amp; Expenses, Wallets, and Planned Renewals.
                            </p>
                        </div>
                    </div>
                </CardDeal>
            </div>

            {/* Section 5: People Ledger & Split & Collect */}
            <StickySplitShowcase
                id="sec-people-split"
                badge="People & Split & Collect"
                title="Track Every Shared Rupee. Settle Without Awkwardness."
                subtitle="Maintain dedicated peer ledgers for friends and roommates, split group trips or rent fairly, and send polite reminders."
                features={[
                    {
                        title: 'Peer Give & Take Ledger',
                        desc: 'Per-person running balances and complete transaction history across contacts.'
                    },
                    {
                        title: 'Group Split & Collect',
                        desc: 'Split trip, dinner, or flat expenses equally or with custom shares.'
                    },
                    {
                        title: 'WhatsApp & Email Reminders',
                        desc: 'Nudge pending settlements cleanly with one tap.'
                    }
                ]}
                mockup={<PeopleSplitMockup />}
                bgClass="bg-white"
            />

            {/* Section 6: Segregation & Life-Event Planner (Reversed) */}
            <StickySplitShowcase
                id="sec-segregation-planner"
                reverse
                badge="Segregation & Goal Planner"
                title="Give Every Paycheck a Purpose. Plan Every Milestone."
                subtitle="Divide income into smart spending and savings buckets, set monthly budgets, and build structured plans for life events and education."
                features={[
                    {
                        title: 'Smart Salary Segregation',
                        desc: 'Allocate income across Needs, Wants, Savings, Emergency, and custom buckets.'
                    },
                    {
                        title: 'Life-Event & Education Planner',
                        desc: 'Project future education, home, wedding, and retirement funding milestones.'
                    },
                    {
                        title: 'Planned Payments & Renewals',
                        desc: 'Stay ahead of EMIs, bills, and subscription renewals with expiry alerts.'
                    }
                ]}
                mockup={<SegregationPlannerMockup />}
                bgClass="bg-slate-50/70"
            />

            {/* Section 7: Falc Calculators & Visual Reports */}
            <StickySplitShowcase
                id="sec-falc-reports"
                badge="Falc Calculators & Reports"
                title="Project Faster. Analyze Smarter."
                subtitle="Run instant EMI, SIP, FD, PPF, and Indian Income Tax projections, and explore categorized Bar, Line, and Pie reports."
                features={[
                    {
                        title: '5-Category Falc Calculator Suite',
                        desc: 'Loan & Debt, Savings & Investment, Tax & Salary, Financial Planning, and Daily Finance.'
                    },
                    {
                        title: 'Multi-FY Indian Tax Engine',
                        desc: 'Compare tax regimes, HRA, and deductions across supported financial years.'
                    },
                    {
                        title: 'Exportable Visual Reports',
                        desc: 'Income statements, category expenses, and tax deduction summaries.'
                    }
                ]}
                mockup={<FalcReportsMockup />}
                bgClass="bg-white"
            />

            {/* Section 8: Investments, Connected Loyalty & Personal CA */}
            <StickySplitShowcase
                id="sec-ecosystem-tools"
                reverse
                badge="Wealth, Loyalty & Bit-Tool"
                title="Investments, Store Loyalty & Your Personal CA in Sync."
                subtitle="Monitor Mutual Funds, SIPs, and Crypto alongside loyalty points from CLIKS Business stores, Bit-Tool utilities, and CA collaboration."
                features={[
                    {
                        title: 'Mutual Funds, SIP & Crypto Views',
                        desc: 'Track overall portfolio performance and trading insights in one dashboard.'
                    },
                    {
                        title: 'Connected CLIKS Business Loyalty',
                        desc: 'View merchant purchases, earned loyalty points, and reward tiers automatically.'
                    },
                    {
                        title: 'Personal CA & Bit-Tool Drawer',
                        desc: 'Collaborate with your auditor and access Calculator, Notes, and Calendar anytime.'
                    }
                ]}
                mockup={<InvestmentsLoyaltyMockup />}
                bgClass="bg-slate-50/70"
            />

            {/* Section 9: Your Financial Life, Connected (Interactive Scroll Showcase) */}
            <FinancialLifeConnectedSection />

            {/* Section 10: Subscription Plans */}
            <section id="sec-pricing" className="py-20 lg:py-28 bg-white border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <SectionHeading
                        badge="Flexible Plans"
                        title="Simple Plans That Grow With Your Financial Goals."
                        subtitle="Start free with core tracking and upgrade anytime for advanced segregation, planning, reports, and cloud storage."
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {SUBSCRIPTION_TIERS.map((tier, idx) => (
                            <motion.div
                                key={tier.name}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={{ duration: 0.35, delay: idx * 0.06 }}
                                className={`rounded-3xl p-6 flex flex-col justify-between border transition-all ${
                                    tier.highlight
                                        ? 'bg-gradient-to-b from-emerald-950 to-[#0B3C2B] text-white border-emerald-700 shadow-2xl shadow-emerald-950/20'
                                        : 'bg-white text-slate-900 border-slate-200 hover:border-emerald-300 shadow-sm'
                                }`}
                            >
                                <div>
                                    <span
                                        className={`inline-block px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-4 ${
                                            tier.highlight
                                                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                                        }`}
                                    >
                                        {tier.badge}
                                    </span>
                                    <h3 className="text-xl font-black">{tier.name}</h3>
                                    <p
                                        className={`mt-2 text-xs leading-relaxed ${
                                            tier.highlight ? 'text-emerald-100/85' : 'text-slate-600'
                                        }`}
                                    >
                                        {tier.tagline}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={onNavigatePricing || onLogin}
                                    className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all ${
                                        tier.highlight
                                            ? 'bg-white text-emerald-950 hover:bg-emerald-50'
                                            : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    }`}
                                >
                                    Explore {tier.name}
                                    <ArrowRight size={13} />
                                </button>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Section 11: Why Choose CLIKS */}
            <section id="sec-why-cliks" className="py-20 lg:py-24 bg-emerald-50/50 border-t border-emerald-100/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <SectionHeading
                        badge="Why CLIKS"
                        title="Everything Connected. Nothing Complicated."
                        subtitle="Designed for Indian individuals, families, and professionals who want clarity over every rupee."
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {WHY_CHOOSE_BENEFITS.map((benefit, idx) => (
                            <motion.div
                                key={benefit}
                                initial={{ opacity: 0, y: 14 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={{ duration: 0.3, delay: idx * 0.03 }}
                                className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-emerald-100 shadow-xs"
                            >
                                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                    <CheckCircle2 size={16} />
                                </div>
                                <span className="text-xs sm:text-sm font-bold text-slate-800">{benefit}</span>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>
        </>
    );
};

export default FeatureSections;
