import React, { useRef } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';
import {
    ArrowRight,
    Layers,
    ShieldCheck,
    BarChart3,
    CheckCircle2,
    TrendingUp,
    TrendingDown,
    Wallet,
    Split,
    Target,
    Sparkles,
    Users
} from 'lucide-react';

const HERO_HIGHLIGHTS = [
    { icon: Layers, text: 'Smart Salary Segregation' },
    { icon: Split, text: 'Group Split & Collect' },
    { icon: Users, text: 'Peer Give & Take Ledger' },
    { icon: Target, text: 'Life-Event Goal Planner' },
    { icon: BarChart3, text: 'Falc Calculators & Reports' }
];

const LandingHero = ({ onLogin, scrollToSection }) => {
    const heroRef = useRef(null);
    const { isEurope, language, formatRegionalAmount } = useRegion();
    const copy = getLandingCopy(language).hero;
    const { scrollYProgress } = useScroll({
        target: heroRef,
        offset: ['start start', 'end start']
    });

    const mockupY = useTransform(scrollYProgress, [0, 1], [0, 48]);
    const mockupScale = useTransform(scrollYProgress, [0, 0.7], [1, 0.97]);
    const floatBadgeLeftY = useTransform(scrollYProgress, [0, 1], [0, -36]);
    const floatBadgeRightY = useTransform(scrollYProgress, [0, 1], [0, 32]);

    return (
        <section
            ref={heroRef}
            className="relative pt-24 pb-16 lg:pt-32 lg:pb-24 overflow-hidden bg-gradient-to-b from-emerald-50/90 via-white to-slate-50/70"
        >
            {/* Animated Ambient Emerald Glows */}
            <motion.div
                aria-hidden="true"
                animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.5, 0.35] }}
                transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[920px] h-[440px] rounded-full bg-gradient-to-r from-emerald-200/45 via-teal-200/35 to-amber-100/40 blur-3xl"
            />

            {/* Subtle Grid Pattern */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.035]"
                style={{
                    backgroundImage: 'radial-gradient(#064E3B 1px, transparent 1px)',
                    backgroundSize: '28px 28px'
                }}
            />

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Centered Hero Copy */}
                <motion.div
                    initial={{ opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                    className="max-w-4xl mx-auto text-center"
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.4, delay: 0.08 }}
                        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-950 text-emerald-100 text-xs font-bold mb-6 shadow-md shadow-emerald-950/15"
                    >
                        <Sparkles size={13} className="text-amber-300" />
                        {isEurope ? copy.badgeEU : copy.badgeIN}
                    </motion.div>

                    <h1 className="text-3xl sm:text-5xl lg:text-[3.55rem] font-black tracking-tight text-slate-900 leading-[1.1]">
                        {copy.titlePrefix}{' '}
                        <span className="bg-gradient-to-r from-emerald-800 via-emerald-600 to-teal-600 bg-clip-text text-transparent">
                            {copy.titleHighlight}
                        </span>
                    </h1>

                    <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl mx-auto">
                        {copy.subtitle}
                    </p>

                    {/* Highlight Chips */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                        {HERO_HIGHLIGHTS.map((item) => {
                            const Icon = item.icon;
                            return (
                                <span
                                    key={item.text}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-emerald-200/80 text-xs font-semibold text-slate-700 shadow-xs"
                                >
                                    <Icon size={13} className="text-emerald-700" />
                                    {item.text}
                                </span>
                            );
                        })}
                    </div>

                    {/* CTAs */}
                    <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                        <motion.button
                            whileHover={{ scale: 1.03, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={onLogin}
                            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-gradient-to-r from-emerald-700 via-emerald-800 to-emerald-950 text-white text-sm font-bold shadow-lg shadow-emerald-900/25 hover:shadow-xl hover:shadow-emerald-900/35 transition-all"
                        >
                            {copy.ctaPrimary}
                            <ArrowRight size={16} />
                        </motion.button>
                        <motion.button
                            whileHover={{ scale: 1.02, y: -1 }}
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={() => scrollToSection('sec-products')}
                            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-bold shadow-sm hover:border-emerald-300 hover:bg-emerald-50/40 transition-all"
                        >
                            {copy.ctaSecondary}
                        </motion.button>
                    </div>
                </motion.div>

                {/* Scroll-Driven Parallax Personal Finance Dashboard Mockup */}
                <motion.div
                    style={{ y: mockupY, scale: mockupScale }}
                    initial={{ opacity: 0, y: 34 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.15, ease: 'easeOut' }}
                    className="mt-12 lg:mt-16 relative max-w-6xl mx-auto"
                >
                    {/* Floating Left Pill */}
                    <motion.div
                        style={{ y: floatBadgeLeftY }}
                        className="hidden lg:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white border border-emerald-200 shadow-xl shadow-emerald-950/10 absolute -left-6 top-16 z-20"
                    >
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <CheckCircle2 size={16} />
                        </div>
                        <div>
                            <p className="text-[11px] font-extrabold text-slate-900">Segregation Active</p>
                            <p className="text-[10px] text-slate-500">50% Needs • 30% Wants • 20% Save</p>
                        </div>
                    </motion.div>

                    {/* Floating Right Pill */}
                    <motion.div
                        style={{ y: floatBadgeRightY }}
                        className="hidden lg:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-emerald-950 text-white border border-emerald-800 shadow-xl shadow-emerald-950/20 absolute -right-5 bottom-16 z-20"
                    >
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                            <ShieldCheck size={16} />
                        </div>
                        <div>
                            <p className="text-[11px] font-extrabold">B2Auth Protected</p>
                            <p className="text-[10px] text-emerald-200">Personal + Business Sync</p>
                        </div>
                    </motion.div>

                    {/* Browser Mockup Frame */}
                    <div className="rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-emerald-950/12 overflow-hidden">
                        {/* Window Chrome */}
                        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                            <div className="flex items-center gap-2">
                                <span className="w-3 h-3 rounded-full bg-rose-400" />
                                <span className="w-3 h-3 rounded-full bg-amber-400" />
                                <span className="w-3 h-3 rounded-full bg-emerald-400" />
                                <span className="ml-3 text-[11px] font-semibold text-slate-300 hidden sm:inline">
                                    CLIKS Money — Personal Finance Workspace
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                                    Primary Wallet &amp; Bank
                                </span>
                                <span className="px-2.5 py-1 rounded-md bg-white/10 text-[10px] font-semibold text-slate-200">
                                    FY 2025–26
                                </span>
                            </div>
                        </div>

                        {/* Dashboard Body */}
                        <div className="p-5 sm:p-7 bg-slate-50/70">
                            {/* Top 4 KPI Cards */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mb-5">
                                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                            {copy.totalIncome}
                                        </span>
                                        <TrendingUp size={15} className="text-emerald-600" />
                                    </div>
                                    <p className="mt-2 text-xl sm:text-2xl font-black text-slate-900">{formatRegionalAmount(145000)}</p>
                                    <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                                        Salary + Freelance
                                    </p>
                                </div>

                                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                            {copy.totalExpenses}
                                        </span>
                                        <TrendingDown size={15} className="text-rose-500" />
                                    </div>
                                    <p className="mt-2 text-xl sm:text-2xl font-black text-slate-900">{formatRegionalAmount(68420)}</p>
                                    <p className="mt-1 text-[11px] font-semibold text-slate-500">
                                        47.2% of monthly inflow
                                    </p>
                                </div>

                                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-950 text-white shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                                            {copy.netSavings}
                                        </span>
                                        <BarChart3 size={15} className="text-emerald-300" />
                                    </div>
                                    <p className="mt-2 text-xl sm:text-2xl font-black">{formatRegionalAmount(76580)}</p>
                                    <p className="mt-1 text-[11px] font-semibold text-emerald-300">
                                        52.8% Savings Rate
                                    </p>
                                </div>

                                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                            {copy.splitPeople}
                                        </span>
                                        <Wallet size={15} className="text-blue-600" />
                                    </div>
                                    <p className="mt-2 text-xl sm:text-2xl font-black text-slate-900">{formatRegionalAmount(12450)}</p>
                                    <p className="mt-1 text-[11px] font-semibold text-amber-700">
                                        Net to receive from 3 friends
                                    </p>
                                </div>
                            </div>

                            {/* Middle Analytics + Segregation + Transactions */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                {/* Monthly Cashflow Bar Chart */}
                                <div className="lg:col-span-5 p-4 rounded-2xl bg-white border border-slate-200/80">
                                    <div className="flex items-center justify-between mb-3">
                                        <div>
                                            <p className="text-xs font-extrabold text-slate-900">Cashflow Analytics</p>
                                            <p className="text-[11px] text-slate-400">6-Month Income vs. Expense</p>
                                        </div>
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                            Balanced
                                        </span>
                                    </div>
                                    <div className="h-36 flex items-end gap-2.5 pt-3">
                                        {[
                                            { m: 'Jul', s: 58, e: 42 },
                                            { m: 'Aug', s: 66, e: 48 },
                                            { m: 'Sep', s: 62, e: 44 },
                                            { m: 'Oct', s: 78, e: 52 },
                                            { m: 'Nov', s: 82, e: 49 },
                                            { m: 'Dec', s: 94, e: 46 }
                                        ].map((bar) => (
                                            <div key={bar.m} className="flex-1 flex flex-col items-center gap-1.5">
                                                <div className="w-full flex items-end gap-1 h-24">
                                                    <div
                                                        className="flex-1 rounded-t-md bg-emerald-600/90"
                                                        style={{ height: `${bar.s}%` }}
                                                    />
                                                    <div
                                                        className="flex-1 rounded-t-md bg-slate-300"
                                                        style={{ height: `${bar.e}%` }}
                                                    />
                                                </div>
                                                <span className="text-[10px] font-semibold text-slate-400">{bar.m}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Recent Transactions */}
                                <div className="lg:col-span-4 p-4 rounded-2xl bg-white border border-slate-200/80">
                                    <div className="flex items-center justify-between mb-3">
                                        <p className="text-xs font-extrabold text-slate-900">Recent Transactions</p>
                                        <span className="text-[10px] font-bold text-emerald-700">Live Ledger</span>
                                    </div>
                                    <div className="space-y-2.5">
                                        {[
                                            { title: 'Monthly Salary Credit', tag: 'HDFC Bank • Income', amt: '+₹1,20,000', pos: true },
                                            { title: 'Goa Trip Split (4 friends)', tag: 'Split & Collect', amt: '+₹4,200', pos: true },
                                            { title: 'SIP — Nifty 50 Index', tag: 'Planner • Auto', amt: '-₹15,000', pos: false },
                                            { title: 'Supermarket & Groceries', tag: 'Needs Bucket • UPI', amt: '-₹3,840', pos: false }
                                        ].map((tx) => (
                                            <div
                                                key={tx.title}
                                                className="flex items-center justify-between p-2 rounded-xl bg-slate-50/80 border border-slate-100"
                                            >
                                                <div className="min-w-0 pr-2">
                                                    <p className="text-[11px] font-bold text-slate-800 truncate">{tx.title}</p>
                                                    <p className="text-[10px] text-slate-400">{tx.tag}</p>
                                                </div>
                                                <span
                                                    className={`text-[11px] font-extrabold shrink-0 ${
                                                        tx.pos ? 'text-emerald-700' : 'text-slate-700'
                                                    }`}
                                                >
                                                    {tx.amt}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Segregation & Goal Summary */}
                                <div className="lg:col-span-3 p-4 rounded-2xl bg-white border border-slate-200/80 flex flex-col justify-between">
                                    <div>
                                        <p className="text-xs font-extrabold text-slate-900 mb-3">Bucket Health</p>
                                        <div className="space-y-2.5">
                                            {[
                                                { name: 'Needs & Bills', pct: 68, color: 'bg-emerald-600' },
                                                { name: 'Emergency Goal', pct: 85, color: 'bg-teal-600' },
                                                { name: 'Education Plan', pct: 52, color: 'bg-amber-500' }
                                            ].map((b) => (
                                                <div key={b.name}>
                                                    <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-1">
                                                        <span>{b.name}</span>
                                                        <span className="text-slate-500">{b.pct}%</span>
                                                    </div>
                                                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                                        <div className={`h-full rounded-full ${b.color}`} style={{ width: `${b.pct}%` }} />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-slate-400">CLIKS Loyalty</span>
                                        <span className="text-[11px] font-extrabold text-emerald-700">1,840 Pts</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>
            </div>
        </section>
    );
};

export default LandingHero;
