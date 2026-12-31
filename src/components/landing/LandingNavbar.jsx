import React, { useState, useRef, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Menu, X, ArrowRight, Sparkles } from 'lucide-react';
import logoPng from '../../assets/cliks.png';
import b2authLogo from '../../assets/b2auth-favicon.png';
import bitToolLogo from '../../assets/BIT-TOOL-4.png';
import bnxlogo from '../../assets/bnx-remove.png';
import clikslogo from '../../assets/cliks.png';
import cliksbusinesslogo from '../../assets/cliks6.png';
import { CLIKS_MODULES } from './landingData';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';
import RegionLanguageSelector from './RegionLanguageSelector';

const BETA_PUBLIC_APPS = [
    {
        name: 'BNXmail',
        description: 'Real time mail, always in sync.',
        icon: bnxlogo,
        url: 'https://www.bnxmail.com/'
    },
    {
        name: 'B2Auth',
        description: 'MFA & SSO Gateway',
        icon: b2authLogo,
        url: 'https://www.b2auth.com/'
    },
    {
        name: 'Bit-Tool',
        description: 'Daily Utility Assistant',
        icon: bitToolLogo,
        url: 'https://bit-tool.com/'
    },
    {
        name: 'Cliks',
        description: 'Manage your Money',
        icon: clikslogo,
        isCurrent: true
    }
];

const BETA_BUSINESS_APPS = [
    {
        name: 'CliksBusiness',
        description: 'One Stop Financial Solution',
        icon: cliksbusinesslogo,
        url: 'https://cliksbusiness.beta-softnet.com/'
    }
];

const FEATURED_MODULE_IDS = ['dashboard', 'people', 'segregation', 'falc'];

const LandingNavbar = ({ scrolled, onLogin, scrollToSection }) => {
    const [activeMenu, setActiveMenu] = useState(null); // 'beta' | 'modules' | null
    const [betaCategory, setBetaCategory] = useState('BASE'); // 'BASE' | 'COMING_SOON'
    const [mobileOpen, setMobileOpen] = useState(false);
    const navRef = useRef(null);

    const featuredModules = CLIKS_MODULES.filter((p) => FEATURED_MODULE_IDS.includes(p.id));
    const { language } = useRegion();
    const copy = getLandingCopy(language).nav;

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (navRef.current && !navRef.current.contains(e.target)) {
                setActiveMenu(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSectionClick = (sectionId) => {
        setActiveMenu(null);
        setMobileOpen(false);
        scrollToSection(sectionId);
    };

    const betaLinks = [
        { label: copy.experience, target: 'sec-why-cliks' },
        { label: copy.support, target: 'sec-final-cta' }
    ];

    const cliksLinks = [
        { label: copy.pricing, target: 'sec-pricing' },
        { label: copy.contactUs, target: 'sec-final-cta' }
    ];

    return (
        <header
            className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
                scrolled
                    ? 'bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-md shadow-emerald-950/5'
                    : 'bg-white/85 backdrop-blur-md border-b border-slate-100/80'
            }`}
            ref={navRef}
        >
            <div className="w-full px-4 sm:px-6 lg:px-10 h-16 lg:h-[72px] flex items-center justify-between gap-4">
                {/* LEFT SIDE: BETA Ecosystem */}
                <div className="flex items-center gap-5 lg:gap-7">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMenu(null);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="flex items-center gap-2.5 text-left group shrink-0"
                    >
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-950 flex items-center justify-center shadow-sm shadow-emerald-900/20 group-hover:scale-105 transition-transform">
                            <img src={logoPng} alt="CLIKS" className="w-6 h-6 object-contain brightness-0 invert" />
                        </div>
                        <div className="leading-tight">
                            <span className="block text-[15px] font-extrabold tracking-tight text-slate-900">
                                CLIKS
                            </span>
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                BETA Ecosystem
                            </span>
                        </div>
                    </button>

                    <div className="hidden lg:block h-5 w-px bg-slate-200" />

                    {/* BETA Side Nav (3 items: Products, Experience, Support) */}
                    <nav className="hidden lg:flex items-center gap-1">
                        <button
                            type="button"
                            onClick={() => setActiveMenu(activeMenu === 'beta' ? null : 'beta')}
                            className={`flex items-center gap-1 px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors ${
                                activeMenu === 'beta'
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'text-slate-700 hover:text-blue-700 hover:bg-slate-50'
                            }`}
                        >
                            {copy.products}
                            <ChevronDown
                                size={14}
                                className={`transition-transform duration-200 ${activeMenu === 'beta' ? 'rotate-180' : ''}`}
                            />
                        </button>

                        {betaLinks.map((item) => (
                            <button
                                key={item.label}
                                type="button"
                                onClick={() => handleSectionClick(item.target)}
                                className="px-3 py-2 rounded-lg text-[13px] font-semibold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/70 transition-colors"
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>
                </div>

                {/* RIGHT SIDE: CLIKS (3 nav links + Login + Start Free Trial) */}
                <div className="hidden lg:flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setActiveMenu(activeMenu === 'modules' ? null : 'modules')}
                        className={`flex items-center gap-1 px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors ${
                            activeMenu === 'modules'
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/70'
                        }`}
                    >
                        {copy.modules}
                        <ChevronDown
                            size={14}
                            className={`transition-transform duration-200 ${activeMenu === 'modules' ? 'rotate-180' : ''}`}
                        />
                    </button>

                    {cliksLinks.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            onClick={() => handleSectionClick(item.target)}
                            className="px-3 py-2 rounded-lg text-[13px] font-semibold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/70 transition-colors"
                        >
                            {item.label}
                        </button>
                    ))}

                    <div className="h-5 w-px bg-slate-200 mx-1.5" />

                    <RegionLanguageSelector />

                    <button
                        type="button"
                        onClick={onLogin}
                        className="px-3.5 py-2 rounded-lg text-[13px] font-bold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50 transition-colors"
                    >
                        {copy.login}
                    </button>
                    <button
                        type="button"
                        onClick={onLogin}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-900 text-white text-[13px] font-bold shadow-md shadow-emerald-900/20 hover:shadow-lg hover:shadow-emerald-900/30 hover:-translate-y-0.5 transition-all"
                    >
                        {copy.startTrial}
                        <ArrowRight size={14} />
                    </button>
                </div>

                {/* Mobile Hamburger */}
                <button
                    type="button"
                    onClick={() => setMobileOpen(!mobileOpen)}
                    className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
                    aria-label="Toggle navigation menu"
                >
                    {mobileOpen ? <X size={22} /> : <Menu size={22} />}
                </button>
            </div>

            {/* BETA Ecosystem Mega Menu */}
            <AnimatePresence>
                {activeMenu === 'beta' && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18 }}
                        className="hidden lg:block absolute top-full left-4 sm:left-6 lg:left-10 pt-2 z-50"
                    >
                        <div className="w-[740px] max-w-[92vw] bg-white rounded-2xl shadow-2xl shadow-slate-900/15 border border-slate-200 overflow-hidden">
                            <div className="grid grid-cols-12 border-b border-slate-100 text-[11px] font-extrabold tracking-widest uppercase text-slate-800 bg-slate-50/70">
                                <div className="col-span-3 px-5 py-3.5 border-r border-slate-100">Category</div>
                                <div className="col-span-5 px-5 py-3.5">Public</div>
                                <div className="col-span-4 px-5 py-3.5">Business</div>
                            </div>

                            <div className="grid grid-cols-12 min-h-[280px]">
                                <div className="col-span-3 border-r border-slate-100 p-4 flex flex-col gap-3 bg-slate-50/30">
                                    <button
                                        type="button"
                                        onClick={() => setBetaCategory('BASE')}
                                        className={`w-full py-2 px-3 rounded-full text-[11px] font-extrabold uppercase tracking-wider transition-all border ${
                                            betaCategory === 'BASE'
                                                ? 'bg-white text-slate-900 border-slate-200 shadow-sm'
                                                : 'bg-transparent text-slate-500 border-transparent hover:bg-white/60'
                                        }`}
                                    >
                                        BASE
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBetaCategory('COMING_SOON')}
                                        className={`w-full py-2 px-3 rounded-full text-[10px] font-extrabold uppercase tracking-wider transition-all border ${
                                            betaCategory === 'COMING_SOON'
                                                ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                                                : 'bg-amber-50 text-amber-700 border-amber-200/80 hover:bg-amber-100'
                                        }`}
                                    >
                                        COMING SOON
                                    </button>
                                </div>

                                <div className="col-span-9 flex flex-col justify-between">
                                    {betaCategory === 'BASE' ? (
                                        <div className="grid grid-cols-9 flex-1">
                                            <div className="col-span-5 p-4 space-y-2.5 border-r border-slate-100">
                                                {BETA_PUBLIC_APPS.map((app) =>
                                                    app.isCurrent ? (
                                                        <div
                                                            key={app.name}
                                                            className="flex items-center gap-3.5 p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60"
                                                        >
                                                            <img src={app.icon} alt={app.name} className="w-9 h-9 rounded-lg object-contain shrink-0" />
                                                            <div>
                                                                <p className="text-[13px] font-extrabold text-slate-900 leading-tight">{app.name}</p>
                                                                <p className="text-[11px] text-slate-500 mt-0.5">{app.description}</p>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <a
                                                            key={app.name}
                                                            href={app.url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-3.5 p-2.5 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition-all group"
                                                        >
                                                            <img src={app.icon} alt={app.name} className="w-9 h-9 rounded-lg object-contain shrink-0" />
                                                            <div>
                                                                <p className="text-[13px] font-extrabold text-slate-900 group-hover:text-blue-700 leading-tight">
                                                                    {app.name}
                                                                </p>
                                                                <p className="text-[11px] text-slate-500 mt-0.5">{app.description}</p>
                                                            </div>
                                                        </a>
                                                    )
                                                )}
                                            </div>

                                            <div className="col-span-4 p-4 space-y-2.5">
                                                {BETA_BUSINESS_APPS.map((app) => (
                                                    <a
                                                        key={app.name}
                                                        href={app.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="flex items-center gap-3.5 p-2.5 rounded-xl border border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/40 transition-all group"
                                                    >
                                                        <img src={app.icon} alt={app.name} className="w-9 h-9 rounded-lg object-contain shrink-0" />
                                                        <div>
                                                            <p className="text-[13px] font-extrabold text-slate-900 group-hover:text-emerald-800 leading-tight">
                                                                {app.name}
                                                            </p>
                                                            <p className="text-[11px] text-slate-500 mt-0.5">{app.description}</p>
                                                        </div>
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex-1 p-6 flex items-center justify-center">
                                            <div className="w-full h-full min-h-[210px] rounded-2xl border border-dashed border-slate-200 bg-gradient-to-br from-amber-50/40 via-white to-slate-50 flex flex-col items-center justify-center text-center p-6">
                                                <Sparkles size={26} className="text-amber-500 mb-3" />
                                                <p className="text-lg font-black tracking-widest uppercase text-slate-800">
                                                    COMING SOON
                                                </p>
                                                <p className="text-[11px] font-bold tracking-widest uppercase text-slate-400 mt-1">
                                                    BETA LABS RELEASE
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    <div className="border-t border-slate-100 py-2.5 px-5 text-center bg-slate-50/50">
                                        <span className="text-[10px] font-extrabold tracking-[0.2em] uppercase text-slate-700">
                                            BETA ECOSYSTEM
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* CLIKS Modules Mega Menu */}
            <AnimatePresence>
                {activeMenu === 'modules' && (
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18 }}
                        className="hidden lg:block absolute top-full right-4 sm:right-6 lg:right-10 pt-2 z-50"
                    >
                        <div className="w-[540px] bg-white rounded-2xl shadow-2xl shadow-emerald-950/12 border border-emerald-100 p-5">
                            <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-slate-100">
                                <div>
                                    <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                                        CLIKS Core Modules
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        Jump to featured tools or explore the full suite
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleSectionClick('sec-products')}
                                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900"
                                >
                                    Explore All Modules <ArrowRight size={13} />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                {featuredModules.map((product) => {
                                    const Icon = product.icon;
                                    return (
                                        <button
                                            key={product.id}
                                            type="button"
                                            onClick={() => handleSectionClick(product.targetSection)}
                                            className="flex items-start gap-3 p-3 rounded-xl text-left border border-slate-100 hover:bg-emerald-50/70 hover:border-emerald-200 transition-all group"
                                        >
                                            <div
                                                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border"
                                                style={{
                                                    backgroundColor: `${product.accentHex}14`,
                                                    borderColor: `${product.accentHex}30`,
                                                    color: product.accentHex
                                                }}
                                            >
                                                <Icon size={17} />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-extrabold text-slate-900 group-hover:text-emerald-800">
                                                    {product.name}
                                                </p>
                                                <p className="text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2">
                                                    {product.tagline}
                                                </p>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Mobile Drawer */}
            <AnimatePresence>
                {mobileOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="lg:hidden bg-white border-t border-slate-100 overflow-hidden"
                    >
                        <div className="px-4 py-4 space-y-4 max-h-[82vh] overflow-y-auto">
                            <div>
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700 mb-2">
                                    BETA Ecosystem
                                </p>
                                <div className="grid grid-cols-2 gap-1.5 mb-2">
                                    {BETA_PUBLIC_APPS.map((app) =>
                                        app.isCurrent ? (
                                            <div
                                                key={app.name}
                                                className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900"
                                            >
                                                <img src={app.icon} alt={app.name} className="w-5 h-5 object-contain" />
                                                {app.name}
                                            </div>
                                        ) : (
                                            <a
                                                key={app.name}
                                                href={app.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 text-xs font-bold text-slate-800"
                                            >
                                                <img src={app.icon} alt={app.name} className="w-5 h-5 object-contain" />
                                                {app.name}
                                            </a>
                                        )
                                    )}
                                </div>
                                <div className="flex gap-2">
                                    {betaLinks.map((item) => (
                                        <button
                                            key={item.label}
                                            type="button"
                                            onClick={() => handleSectionClick(item.target)}
                                            className="flex-1 py-2 px-3 rounded-lg bg-slate-50 text-xs font-semibold text-slate-700"
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="border-t border-slate-100 pt-3">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                                        CLIKS Money
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => handleSectionClick('sec-products')}
                                        className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1"
                                    >
                                        Explore All Modules <ArrowRight size={11} />
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 mb-2">
                                    {featuredModules.map((p) => {
                                        const Icon = p.icon;
                                        return (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={() => handleSectionClick(p.targetSection)}
                                                className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50/50 text-left text-xs font-semibold text-slate-800"
                                            >
                                                <Icon size={14} style={{ color: p.accentHex }} />
                                                <span>{p.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="flex gap-2">
                                    {cliksLinks.map((item) => (
                                        <button
                                            key={item.label}
                                            type="button"
                                            onClick={() => handleSectionClick(item.target)}
                                            className="flex-1 py-2 px-3 rounded-lg bg-slate-50 text-xs font-semibold text-slate-700"
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex gap-2">
                                <button
                                    type="button"
                                    onClick={onLogin}
                                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                                >
                                    Login
                                </button>
                                <button
                                    type="button"
                                    onClick={onLogin}
                                    className="flex-1 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold"
                                >
                                    Start Free Trial
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </header>
    );
};

export default LandingNavbar;
