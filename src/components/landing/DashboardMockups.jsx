import React from 'react';
import {
    Users,
    Split,
    Layers,
    Target,
    Calculator,
    BarChart3,
    TrendingUp,
    ShoppingBag,
    CheckCircle2,
    ShieldCheck,
    Bell
} from 'lucide-react';

export const PeopleSplitMockup = () => (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-emerald-950/8 overflow-hidden">
        <div className="px-4 py-3 bg-emerald-950 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
                <Users size={15} className="text-emerald-300" />
                <span className="text-xs font-bold">People &amp; Split Ledger</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
                Auto-Settled
            </span>
        </div>
        <div className="p-4 space-y-3 bg-slate-50/70">
            <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-black">
                        AR
                    </div>
                    <div>
                        <p className="text-xs font-extrabold text-slate-900">Arjun Rao</p>
                        <p className="text-[10px] text-slate-500">Goa Trip + Dinner Split</p>
                    </div>
                </div>
                <div className="text-right">
                    <p className="text-xs font-black text-emerald-700">+₹4,200</p>
                    <p className="text-[10px] text-slate-400">You get</p>
                </div>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-black">
                        PK
                    </div>
                    <div>
                        <p className="text-xs font-extrabold text-slate-900">Priya Krishnan</p>
                        <p className="text-[10px] text-slate-500">Flat Rent &amp; Wi-Fi</p>
                    </div>
                </div>
                <div className="text-right">
                    <p className="text-xs font-black text-rose-600">-₹6,500</p>
                    <p className="text-[10px] text-slate-400">You owe</p>
                </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-900 text-[11px] font-bold">
                    <Bell size={13} className="text-emerald-700" />
                    WhatsApp &amp; Email Reminder Ready
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold">
                    Remind
                </span>
            </div>
        </div>
    </div>
);

export const SegregationPlannerMockup = () => (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-emerald-950/8 overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
                <Layers size={15} className="text-amber-300" />
                <span className="text-xs font-bold">Salary Segregation &amp; Goals</span>
            </div>
            <span className="text-[10px] font-bold text-emerald-300">₹1,20,000 / mo</span>
        </div>
        <div className="p-4 space-y-3 bg-slate-50/70">
            {[
                { name: 'Needs & Household', alloc: '₹60,000', pct: 50, bar: 'bg-emerald-600' },
                { name: 'Wants & Lifestyle', alloc: '₹24,000', pct: 20, bar: 'bg-amber-500' },
                { name: 'Savings & Emergency', alloc: '₹24,000', pct: 20, bar: 'bg-teal-600' },
                { name: 'Education & Life Plan', alloc: '₹12,000', pct: 10, bar: 'bg-rose-500' }
            ].map((b) => (
                <div key={b.name} className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <div className="flex justify-between text-[11px] font-bold text-slate-800 mb-1.5">
                        <span>{b.name}</span>
                        <span className="text-emerald-700">
                            {b.alloc} ({b.pct}%)
                        </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${b.bar}`} style={{ width: `${b.pct * 1.6}%` }} />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

export const FalcReportsMockup = () => (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-emerald-950/8 overflow-hidden">
        <div className="px-4 py-3 bg-emerald-950 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
                <Calculator size={15} className="text-violet-300" />
                <span className="text-xs font-bold">Falc SIP &amp; Tax Engine</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold text-emerald-200">
                FY 2025–26
            </span>
        </div>
        <div className="p-4 space-y-3 bg-slate-50/70">
            <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Monthly SIP</p>
                    <p className="text-sm font-black text-slate-900 mt-0.5">₹15,000</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Est. Return</p>
                    <p className="text-sm font-black text-emerald-700 mt-0.5">12.0%</p>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-900 text-white">
                    <p className="text-[10px] text-emerald-200 font-bold uppercase">10Y Corpus</p>
                    <p className="text-sm font-black mt-0.5">₹34.8L</p>
                </div>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                        <BarChart3 size={13} className="text-emerald-700" />
                        Category Expense Breakdown
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Bar / Line / Pie</span>
                </div>
                <div className="space-y-1.5">
                    {[
                        { label: 'Housing & Rent', val: '38%', w: '76%' },
                        { label: 'Groceries & Food', val: '24%', w: '48%' },
                        { label: 'Travel & Utilities', val: '18%', w: '36%' }
                    ].map((row) => (
                        <div key={row.label} className="flex items-center gap-2 text-[10px]">
                            <span className="w-28 text-slate-600 font-semibold truncate">{row.label}</span>
                            <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div className="h-full rounded-full bg-emerald-600" style={{ width: row.w }} />
                            </div>
                            <span className="font-bold text-slate-800 w-7 text-right">{row.val}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

export const InvestmentsLoyaltyMockup = () => (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xl shadow-emerald-950/8 overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
                <TrendingUp size={15} className="text-emerald-300" />
                <span className="text-xs font-bold">Investments, Loyalty &amp; CA</span>
            </div>
            <span className="text-[10px] font-bold text-amber-300">Gold Tier</span>
        </div>
        <div className="p-4 space-y-3 bg-slate-50/70">
            <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Mutual Funds &amp; SIP</p>
                    <p className="text-base font-black text-slate-900 mt-1">₹8,42,000</p>
                    <p className="text-[10px] font-bold text-emerald-700 mt-0.5">+14.6% XIRR</p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Store Loyalty</p>
                    <p className="text-base font-black text-slate-900 mt-1">1,840 Pts</p>
                    <p className="text-[10px] font-bold text-amber-600 mt-0.5">CLIKS Business Sync</p>
                </div>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-emerald-700" />
                    <div>
                        <p className="text-[11px] font-extrabold text-slate-900">Personal CA &amp; Bit-Tool</p>
                        <p className="text-[10px] text-slate-500">Tax deductions &amp; cloud vault ready</p>
                    </div>
                </div>
                <CheckCircle2 size={15} className="text-emerald-600" />
            </div>
        </div>
    </div>
);
