import React from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react';
import logoPng from '../../assets/cliks.png';
import { CLIKS_MODULES } from './landingData';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';

const LandingFooter = ({ onLogin, scrollToSection }) => {
    const { isEurope, language } = useRegion();
    const copy = getLandingCopy(language).footer;
    return (
        <>
            {/* Final CTA */}
            <section
                id="sec-final-cta"
                className="relative py-20 lg:py-28 overflow-hidden bg-gradient-to-br from-[#042419] via-[#0B3C2B] to-[#0B1528] text-white"
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 right-0 w-[500px] h-[500px] rounded-full bg-emerald-400/15 blur-3xl"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 left-0 w-[440px] h-[440px] rounded-full bg-teal-400/10 blur-3xl"
                />

                <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.5 }}
                    >
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold uppercase tracking-wider mb-5">
                            <ShieldCheck size={14} /> {isEurope ? copy.ctaBadgeEU : copy.ctaBadgeIN}
                        </span>
                        <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
                            {copy.ctaTitle}
                        </h2>
                        <p className="mt-5 text-base sm:text-lg text-emerald-100/85 max-w-2xl mx-auto leading-relaxed">
                            {copy.ctaSubtitle}
                        </p>

                        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                            <motion.button
                                whileHover={{ scale: 1.03, y: -2 }}
                                whileTap={{ scale: 0.98 }}
                                type="button"
                                onClick={onLogin}
                                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-white text-emerald-950 text-sm font-black shadow-xl shadow-black/25 hover:bg-emerald-50 transition-all"
                            >
                                {copy.ctaPrimary}
                                <ArrowRight size={16} />
                            </motion.button>
                            <motion.a
                                whileHover={{ scale: 1.02 }}
                                href="mailto:support@cliksbusiness.com?subject=CLIKS%20Money%20Support"
                                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-bold hover:bg-white/15 transition-all"
                            >
                                <Mail size={16} />
                                {copy.ctaSecondary}
                            </motion.a>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-slate-950 text-slate-300 pt-16 pb-10 border-t border-slate-900">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-slate-800/80">
                        {/* Brand */}
                        <div className="lg:col-span-4">
                            <div className="flex items-center gap-2.5 mb-4">
                                <div className="w-9 h-9 rounded-xl bg-emerald-700 flex items-center justify-center">
                                    <img
                                        src={logoPng}
                                        alt="CLIKS"
                                        className="w-6 h-6 object-contain brightness-0 invert"
                                    />
                                </div>
                                <div>
                                    <span className="block text-base font-black text-white">CLIKS Money</span>
                                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                                        Manage Your Money
                                    </span>
                                </div>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
                                An all-in-one personal finance platform combining expense tracking, salary segregation,
                                group splits, peer ledgers, life-event planning, Falc calculators, and visual reports.
                            </p>
                            <div className="mt-5 flex items-center gap-2 text-xs text-slate-400">
                                <Mail size={14} className="text-emerald-400" />
                                <a href="mailto:support@cliksbusiness.com" className="hover:text-white transition-colors">
                                    support@cliksbusiness.com
                                </a>
                            </div>
                        </div>

                        {/* Modules */}
                        <div className="lg:col-span-4">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Core Modules
                            </h4>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                                {CLIKS_MODULES.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => scrollToSection(p.targetSection)}
                                        className="text-left text-slate-400 hover:text-emerald-300 transition-colors"
                                    >
                                        {p.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Platform */}
                        <div className="lg:col-span-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Platform
                            </h4>
                            <ul className="space-y-2 text-xs">
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-cashflow-suite')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Cashflow &amp; Ledger
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-people-split')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        People &amp; Split
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-segregation-planner')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Segregation &amp; Planner
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-falc-reports')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Falc &amp; Reports
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-pricing')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Plans &amp; Pricing
                                    </button>
                                </li>
                            </ul>
                        </div>

                        {/* Legal & Access */}
                        <div className="lg:col-span-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Company &amp; Legal
                            </h4>
                            <ul className="space-y-2 text-xs">
                                <li>
                                    <button
                                        type="button"
                                        onClick={onLogin}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        B2Auth Login
                                    </button>
                                </li>
                                <li>
                                    <Link to="/privacy-policy" className="text-slate-400 hover:text-emerald-300">
                                        Privacy Policy
                                    </Link>
                                </li>
                                <li>
                                    <Link to="/terms-and-conditions" className="text-slate-400 hover:text-emerald-300">
                                        Terms and Conditions
                                    </Link>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@cliksbusiness.com"
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Contact Us
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                        <span>© {new Date().getFullYear()} CLIKS. All rights reserved.</span>
                        <span>
                            {isEurope ? copy.builtForEU : copy.builtForIN} • Powered by{' '}
                            <a
                                href="https://beta-softnet.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-400 hover:text-blue-300 font-bold underline decoration-blue-400/50 underline-offset-4 transition-colors"
                            >
                                BETA
                            </a>
                        </span>
                    </div>
                </div>
            </footer>
        </>
    );
};

export default LandingFooter;
