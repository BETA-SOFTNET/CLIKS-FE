import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
    CreditCard,
    Check,
    Zap,
    ShieldCheck,
    ShieldAlert,
    Award,
    Crown,
    History,
    ArrowUpRight,
    ArrowLeft,
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Download,
    Calendar,
    Sparkles,
    Minus,
    Plus,
    Lock,
    CheckCircle2
} from 'lucide-react';
import { load } from '@cashfreepayments/cashfree-js';
import { apiClient } from '../api/client';
import { caService } from '../services';
import { profileService } from '../services/profileService';
import { getBooksSubscriptionDetails } from '../utils/subscriptionUtils';
import '../App.css';
import './subscription-responsive.css';
import { formatCurrency } from '../lib/formatCurrency';
import { useAuth } from '../context';
import { useRegion } from '../context/RegionContext';

import { individualPlans, individualMatrixCategories, matchIndividualPlan } from '../config/individualSubscription';
import { resolveSubscriptionWorkspace } from '../lib/workspaceContext';

const displayPlan = name => name === 'Starter' ? 'Free' : name;

function IndividualPlans({ selectedTier, onUpgrade, disabled, processing }) {
    const location = useLocation();
    const activeWorkspace = resolveSubscriptionWorkspace(location);
    const strip = useRef(null);
    const [edges, setEdges] = useState({ start: true, end: true });

    useEffect(() => {
        const row = strip.current;
        const update = () => setEdges({
            start: row.scrollLeft <= 1,
            end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 1,
        });
        update();
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
        observer?.observe(row);
        row.addEventListener('scroll', update);
        return () => {
            observer?.disconnect();
            row.removeEventListener('scroll', update);
        };
    }, []);

    const scrollPlans = direction => {
        const row = strip.current;
        const step = row.children[1].offsetLeft - row.children[0].offsetLeft;
        row.scrollBy({ left: direction * step });
    };

    return (
        <>
            <div className="individual-heading">
                <h3 data-tour="subscription-plans-heading">Individual Plans</h3>
                <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.32rem 0.85rem',
                    borderRadius: '999px',
                    background: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
                    fontSize: '0.78rem',
                    fontWeight: '750',
                    marginLeft: 'auto',
                    whiteSpace: 'nowrap'
                }}>
                    All prices are exclusive of 18% GST
                </span>
                {!(edges.start && edges.end) && (
                    <div>
                        <button type="button" aria-label="Previous plan" disabled={edges.start} onClick={() => scrollPlans(-1)}>
                            <ChevronLeft size={18} />
                        </button>
                        <button type="button" aria-label="Next plan" disabled={edges.end} onClick={() => scrollPlans(1)}>
                            <ChevronRight size={18} />
                        </button>
                    </div>
                )}
            </div>
            <div ref={strip} className="sub-pricing-grid individual-plans" role="region" aria-label="Individual plans" tabIndex={0}>
                {individualPlans.map(plan => {
                    const current = plan.name === selectedTier;
                    const PERSONAL_RANK = { 'essential free': 1, 'free': 1, 'book plus': 2, 'standard': 2, 'fin-pro growth': 3, 'growth': 3, 'fin-pro elite': 4, 'elite': 4 };
                    const pRank = PERSONAL_RANK[String(plan.name || '').trim().toLowerCase()] || 0;
                    const curRank = PERSONAL_RANK[String(selectedTier || '').trim().toLowerCase()] || 0;
                    const isDowngradeBlocked = !current && curRank > 0 && pRank > 0 && pRank < curRank;
                    return (
                        <article key={plan.name} aria-label={displayPlan(plan.name)} aria-current={current || undefined}
                            className="plan-card individual-plan" style={{
                                '--plan-color': plan.color,
                                ...(isDowngradeBlocked ? { background: '#F1F5F9', borderColor: '#CBD5E1', filter: 'grayscale(100%)', opacity: 0.72, cursor: 'not-allowed' } : {})
                            }}>
                            <span className="individual-badge">{plan.badge}</span>
                            <h4>{displayPlan(plan.name)}</h4>
                            <p>{plan.desc}</p>
                            {!plan.referenceMonthly && plan.monthly === 0 ? (
                                <div className="individual-price individual-price-free">
                                    <span className="individual-free-forever-badge">
                                        <Sparkles size={13} aria-hidden="true" />
                                        <span>Free Forever</span>
                                    </span>
                                    <div className="individual-free-price-row">
                                        <strong>{formatCurrency(plan.monthly)}</strong>
                                        <span>/ mo</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="individual-price">
                                    {plan.referenceMonthly
                                        ? <s>{formatCurrency(plan.referenceMonthly)}/mo</s>
                                        : <b>Free Forever</b>}
                                    <div><strong>{formatCurrency(plan.monthly)}</strong> / mo</div>
                                    <span>Billed annually at {formatCurrency(plan.priceAnnually)} / yr</span>
                                </div>
                            )}
                            {current ? (
                                <span className="individual-action">Current Plan</span>
                            ) : plan.priceAnnually ? (
                                <button type="button" className="individual-action upgrade-btn"
                                    disabled={disabled} onClick={() => onUpgrade(plan, 'basic')}>
                                    {processing ? 'Connecting...' : 'Upgrade Plan'} <ArrowRight size={16} />
                                </button>
                            ) : <span aria-hidden="true" />}
                            <section>
                                <h5>What's Included</h5>
                                <ul>
                                    {plan.highlights.map(feature => (
                                        <li key={feature}>
                                            <Check size={14} strokeWidth={3} aria-hidden="true" />
                                            {feature.includes('Financial Calculators') ? (
                                                <details>
                                                    <summary>{feature}</summary>
                                                    <ul>{plan.calculators.map(item => <li key={item}>{item}</li>)}</ul>
                                                </details>
                                            ) : <span>{feature}</span>}
                                        </li>
                                    ))}
                                </ul>
                                <Link
                                    to={`/subscription/all-plans?workspace=${activeWorkspace}`}
                                    state={{ workspace: activeWorkspace }}
                                    className="individual-more-link"
                                >
                                    and a lot more
                                </Link>
                            </section>
                        </article>
                    );
                })}
            </div>
        </>
    );
}

function MatrixCellValue({ value }) {
    if (value === 'Available') {
        return (
            <span className="cmp-pill-available">
                <CheckCircle2 size={13} strokeWidth={2.5} aria-hidden="true" />
                <span>Available</span>
            </span>
        );
    }
    if (value === 'Locked') {
        return (
            <span className="cmp-pill-locked">
                <Lock size={12} strokeWidth={2.5} aria-hidden="true" />
                <span>Locked</span>
            </span>
        );
    }
    if (value === 'Unlimited') {
        return (
            <span className="cmp-pill-unlimited">
                <Sparkles size={12} aria-hidden="true" />
                <span>Unlimited</span>
            </span>
        );
    }
    return <span className="cmp-cell-val">{value}</span>;
}

function IndividualComparisonMatrix() {
    return (
        <section className="cmp-table-container individual-matrix-section" aria-labelledby="individual-matrix-heading">
            <div className="cmp-matrix-header">
                <div className="cmp-header-icon-wrap">
                    <ShieldCheck size={24} aria-hidden="true" />
                </div>
                <div>
                    <h3 id="individual-matrix-heading" className="cmp-title">
                        Full Subscription Features &amp; Limit Allocation Matrix
                    </h3>
                    <p className="cmp-desc">
                        Comprehensive breakdown across {individualMatrixCategories.length} categories ({individualMatrixCategories.reduce((sum, cat) => sum + cat.rows.length, 0)} platform features) for CLIKS Individual.
                    </p>
                </div>
                <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.4rem 0.9rem',
                    borderRadius: '999px',
                    background: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
                    fontSize: '0.78rem',
                    fontWeight: '750',
                    marginLeft: 'auto',
                    whiteSpace: 'nowrap'
                }}>
                    Exclusive of 18% GST
                </span>
            </div>

            <div className="cmp-table-inner-wrap">
                <div className="cliks-table-scroll">
                    <table className="cmp-table individual-matrix-table">
                        <thead>
                            <tr>
                                <th scope="col" className="cmp-th-feature">
                                    <div className="cmp-th-feature-title">Platform Features</div>
                                    <div className="cmp-th-feature-sub">Compare exact quotas &amp; parameters</div>
                                </th>
                                {individualPlans.map(plan => (
                                    <th
                                        key={plan.name}
                                        scope="col"
                                        className="cmp-th-plan"
                                        style={{ background: plan.color }}
                                    >
                                        <div className="cmp-th-plan-name">{displayPlan(plan.name)}</div>
                                        <div className="cmp-th-plan-annual">
                                            {formatCurrency(plan.priceAnnually)}
                                            <span> / yr</span>
                                        </div>
                                        <div className="cmp-th-plan-monthly">
                                            {formatCurrency(plan.monthly)} / mo
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {individualMatrixCategories.map(category => {
                                const CategoryIcon = category.icon;
                                return (
                                    <React.Fragment key={category.id}>
                                        <tr className="cmp-cat-header individual-matrix-category">
                                            <th colSpan={5} scope="colgroup">
                                                <div className="cmp-cat-header-inner">
                                                    <span className="cmp-cat-icon-box">
                                                        <CategoryIcon size={15} strokeWidth={2.2} aria-hidden="true" />
                                                    </span>
                                                    <span className="cmp-cat-title">{category.title}</span>
                                                    <span className="cmp-cat-count">
                                                        {category.rows.length} {category.rows.length === 1 ? 'Feature' : 'Features'}
                                                    </span>
                                                </div>
                                            </th>
                                        </tr>
                                        {category.rows.map((row, fIdx) => (
                                            <tr
                                                key={`${category.id}-${row.feature}`}
                                                className={`cmp-row individual-matrix-row ${fIdx % 2 === 0 ? 'cmp-row-even' : 'cmp-row-odd'}`}
                                            >
                                                <th scope="row" className="cmp-feature-name">
                                                    <div className="cmp-feature-name-inner">
                                                        <span className="cmp-feature-bullet" aria-hidden="true" />
                                                        <span>{row.feature}</span>
                                                    </div>
                                                </th>
                                                {individualPlans.map(plan => (
                                                    <td key={plan.name} className="cmp-value-cell">
                                                        <MatrixCellValue value={row.values[plan.name]} />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}

const SHOW_SUBSCRIPTION_CATEGORY_TABS = false;

const Subscription = () => {
    const navigate = useNavigate();
    const { user, changePlan } = useAuth();
    const { isEU, currency: regionCurrency } = useRegion();
    const currency = isEU ? regionCurrency : { code: 'INR' };
    const { data: profileRes, refetch, isLoading } = useQuery({
        queryKey: ['profile', user?.id ?? user?.email],
        queryFn: () => profileService.getProfile(),
        retry: false
    });
    const effectiveUser = profileRes?.data || profileRes || user;
    // The shared Books helper excludes standalone FIN-PRO tiers. The matrix also
    // uses FIN-PRO GROWTH as an alias for the combined Individual plan.
    const tierAlias = matchIndividualPlan(effectiveUser?.tier);
    const booksSub = getBooksSubscriptionDetails(tierAlias
        ? { ...effectiveUser, tier: tierAlias.name }
        : effectiveUser);
    let parsedSubs = effectiveUser?.active_subscriptions;
    if (typeof parsedSubs === 'string') {
        try { parsedSubs = JSON.parse(parsedSubs); } catch { parsedSubs = null; }
    }
    const businessSub = parsedSubs?.business || null;
    const storedFinProPlan = parsedSubs?.fin_pro?.plan || effectiveUser?.finpro_plan;
    const legacyFinProPlans = {
        'FIN-PRO Standard': 'Fin-Pro Solo',
        'FIN-PRO Premium': 'Fin-Pro Firm',
        'FIN-PRO Enterprise': 'Fin-Pro Firm'
    };
    const initialFinProPlan = legacyFinProPlans[storedFinProPlan] || storedFinProPlan || null;
    const [activeCategory, setActiveCategory] = useState('basic');
    const [betaSubCategory, setBetaSubCategory] = useState('investor');
    const expiry = businessSub?.expiryDate || businessSub?.valid_until || effectiveUser?.subscription_expiry;
    const expired = expiry && new Date(expiry).getTime() <= Date.now();
    const inactive = /^(expired|inactive|cancelled|canceled|pending)$/i.test(businessSub?.status);
    const activePlan = booksSub.isActive && !expired && !inactive ? booksSub.planName : null;
    const individualPlan = matchIndividualPlan(activePlan);
    const selectedTier = individualPlan?.name ?? activePlan;
    const activeFinProPlan = initialFinProPlan;
    const [firmTeamMembers, setFirmTeamMembers] = useState(3);
    const [isProcessing, setIsProcessing] = useState(false);
    const [alignToFinancialYear, setAlignToFinancialYear] = useState(false);
    const [showIcaiGuardModal, setShowIcaiGuardModal] = useState(false);
    const [pendingCheckout, setPendingCheckout] = useState(null);
    const processing = useRef(false);

    const getActiveModulePlan = (category) => {
        if (category === 'ca') return activeFinProPlan;
        if (category === 'betaclub_investor') return parsedSubs?.investor?.plan ?? effectiveUser?.investor_plan;
        if (category === 'betaclub_product') return parsedSubs?.poster?.plan ?? effectiveUser?.poster_plan;
        return selectedTier;
    };
    const awaitingVerification = pendingCheckout && getActiveModulePlan(pendingCheckout.category) !== pendingCheckout.plan;
    const checkoutDisabled = isLoading || isProcessing || Boolean(awaitingVerification);

    const handleUpgrade = async (tier, categoryKey, teamMemberCount = firmTeamMembers) => {
        if (checkoutDisabled || processing.current || tier.name === getActiveModulePlan(categoryKey)) return;
        processing.current = true;
        setIsProcessing(true);
        setPendingCheckout(null);
        let checkoutOpened = false;
        const pending = { category: categoryKey, plan: tier.name };
        try {
            if (categoryKey === 'ca' || tier.name.startsWith('Fin-Pro')) {
                const icai = await caService.getIcaiVerification().catch(() => null);
                if ((icai?.data ?? icai)?.status !== 'VERIFIED') {
                    setShowIcaiGuardModal(true);
                    return;
                }
            }

            const extraTeamMembers = tier.includedTeamMembers
                ? Math.max(0, teamMemberCount - tier.includedTeamMembers)
                : 0;
            const baseAmount = (tier.priceMonthly ?? tier.priceAnnually)
                + extraTeamMembers * (tier.additionalMemberMonthlyPrice || 0);

            const targetCat = categoryKey === 'ca' || categoryKey === 'fin_pro' ? 'fin_pro' : 'business';
            const prorationRes = await apiClient.post('/profile/subscription/preview-switch', {
                category: targetCat,
                newPlanName: tier.name,
                newPlanPrice: baseAmount,
                billingCycle: alignToFinancialYear ? 'fy_annual' : (tier.priceMonthly && !tier.priceAnnually ? 'monthly' : 'yearly')
            }).catch(() => null);
            const proration = prorationRes?.data?.data || prorationRes?.data || prorationRes || null;
            const isFyActive = alignToFinancialYear && proration?.isFyAligned;
            const effectiveBase = (proration?.isProratedUpgrade || isFyActive) ? Number(proration.payableExclGst) : baseAmount;
            const amount = Math.round(effectiveBase * 1.18 * 100) / 100;
            if (isEU) {
                const stripeRes = await apiClient.post('/payments/create-stripe-session', {
                    amount,
                    currency: (currency?.code || 'EUR').toLowerCase(),
                    planName: tier.name,
                    successUrl: `${window.location.origin}/subscription?provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
                    cancelUrl: `${window.location.origin}/subscription?cancelled=true`,
                    customerEmail: user?.email
                });
                const checkoutUrl = stripeRes?.data?.checkoutUrl || stripeRes?.checkoutUrl;
                if (!checkoutUrl) throw new Error('Stripe checkout URL unavailable.');
                window.location.href = checkoutUrl;
                return;
            }
            const order = await apiClient.post('/payments/create-order', {
                amount,
                orderId: `SUB_${Date.now()}_${Math.floor(Math.random() * 999)}`,
                currency: currency?.code || 'INR',
            });
            if (categoryKey === 'basic' && (Number(order?.data?.order_amount) !== amount ||
                order?.data?.order_currency !== currency.code)) {
                alert('The payment amount or currency could not be confirmed. Checkout was stopped.');
                return;
            }
            const session = order?.data?.payment_session_id;
            if (typeof session !== 'string' || !session) throw new Error('Payment session unavailable.');

            const mode = order.data.mode || order.data.cf_environment || (window.location.hostname.includes('cliksbusiness.com') || window.location.hostname.includes('cliks.beta-softnet.com') ? 'production' : 'sandbox');
            const cashfree = await load({ mode });
            checkoutOpened = true;
            const result = await cashfree.checkout({ paymentSessionId: session, redirectTarget: '_modal' });
            console.log('[1-CLIKS Subscription] Cashfree checkout result:', result);
            if (result?.error) {
                alert("Gateway Interrupted: " + (result.error.message || 'Checkout was interrupted.'));
                return;
            }
            if (changePlan) {
                console.log('[1-CLIKS Subscription] Calling changePlan:', tier.name, categoryKey);
                await changePlan(tier.name, categoryKey);
            } else {
                const now = new Date();
                const durationDays = ((proration?.isProratedUpgrade && proration?.keepsOriginalExpiry) || (isFyActive && proration?.newExpiryDate))
                    ? Math.max(1, Number(proration.remainingDays || proration.totalCycleDays) || 365)
                    : 365;
                const startDate = ((proration?.isProratedUpgrade || isFyActive) && proration?.startDate)
                    ? proration.startDate
                    : now.toISOString();
                const expiresAt = (((proration?.isProratedUpgrade && proration?.keepsOriginalExpiry) || isFyActive) && proration?.newExpiryDate)
                    ? proration.newExpiryDate
                    : new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString();
                const subEntry = {
                    active: true,
                    plan: tier.name,
                    planBasePrice: baseAmount,
                    startDate,
                    expiryDate: expiresAt,
                    valid_until: expiresAt,
                    expires_at: expiresAt,
                    updated_at: now.toISOString()
                };
                const updatedSubs = {
                    ...(user?.active_subscriptions || {}),
                    business: categoryKey === 'fin_pro' ? (user?.active_subscriptions?.business || {}) : subEntry,
                    fin_pro: categoryKey === 'fin_pro' ? subEntry : (user?.active_subscriptions?.fin_pro || {}),
                    personal: subEntry,
                    books: subEntry
                };
                console.log('[1-CLIKS Subscription] Updating /profile with:', updatedSubs);
                const profRes = await apiClient.put('/profile', {
                    active_subscriptions: updatedSubs,
                    tier: tier.name,
                    subscription_days_remaining: durationDays
                }).catch((err) => {
                    console.error('[1-CLIKS Subscription] /profile PUT error:', err);
                    return null;
                });
                console.log('[1-CLIKS Subscription] /profile PUT response:', profRes);
            }
            setPendingCheckout(pending);
            const refetchRes = await refetch();
            console.log('[1-CLIKS Subscription] refetch() result:', refetchRes?.data);
            window.location.reload();
        } catch {
            if (checkoutOpened) {
                setPendingCheckout(pending);
                await refetch();
            } else {
                alert('Cashfree checkout could not be started. Please try again.');
            }
        } finally {
            processing.current = false;
            setIsProcessing(false);
        }
    };

    const allTiers = {
        basic: [
            {
                name: 'Basic Plan',
                priceAnnually: 249,
                originalPrice: 499,
                desc: 'Simple, ad-free experience to get you started.',
                icon: ShieldCheck,
                color: '#0E4F2E',
                badge: 'Starter',
                validity: 'Up to 12 Days',
                features: [
                    'No Ads',
                    'Validity: Up to 12 Days',
                ]
            }
        ],
        ca: [
            {
                name: 'Fin-Pro Solo',
                priceMonthly: 799,
                originalPrice: 1199,
                desc: 'Perfect for solo practitioners and independent auditors.',
                icon: ShieldCheck,
                color: '#4F46E5',
                badge: 'SOLO',
                features: [
                    'Manage up to 25 Active Client Ledgers',
                    'Standard Multi-Client GST/ITR Reporting',
                    'Direct Auditing & Daybook Verification Logs',
                    'Automated Exporting to CSV/Excel formats',
                    'Priority Email Support'
                ]
            },
            {
                name: 'Fin-Pro Firm',
                priceMonthly: 1499,
                originalPrice: 2499,
                includedTeamMembers: 3,
                additionalMemberMonthlyPrice: 299,
                desc: 'Designed for scaling accounting firms and collaborative auditing teams.',
                icon: Zap,
                color: '#3B82F6',
                badge: 'FIRM',
                features: [
                    'Manage Unlimited Active Client Ledgers',
                    'Custom White-Labeled Client Report Generation',
                    '3 team members included by default',
                    'Additional members at just ₹299/month each',
                    'Live Chat Support & Direct API Sandbox Access'
                ]
            }
        ],
        betaclub_investor: [
            {
                name: 'Beta Angel',
                priceAnnually: 4999,
                originalPrice: 7999,
                desc: 'Access curated startup directories and begin early-stage venture backing.',
                icon: ShieldCheck,
                color: '#7C3AED',
                badge: 'Early Stage',
                features: [
                    'Access to curated startup and deal directories',
                    'Filter pitches by industry, funding goal, and equity share',
                    'Direct contact channels with verified founders (up to 15/mo)',
                    'Access to standard investor mastermind forums',
                    'Real-time notifications for newly listed ventures'
                ]
            },
            {
                name: 'Beta Venture Partner',
                priceAnnually: 9999,
                originalPrice: 14999,
                desc: 'Designed for professional angels, syndicate participants, and active investors.',
                icon: Zap,
                color: '#6D28D9',
                badge: 'Professional Dealflow',
                features: [
                    'All features of Beta Angel tier',
                    'Direct contact details for unlimited startup listings',
                    'Interactive deal rooms & shared pitch folders',
                    'Monthly co-investment circulars & VC partner access',
                    '1-on-1 deal flow consultations with steering team'
                ]
            },
            {
                name: 'Beta Syndicate Lead',
                priceAnnually: 24999,
                originalPrice: 39999,
                desc: 'Ultimate sovereign tier for syndicates, institutional offices, and active VC networks.',
                icon: Crown,
                color: '#5B21B6',
                badge: 'VIP Sovereign',
                features: [
                    'All features of Beta Venture Partner tier',
                    'Direct syndicate matching & co-investment structures',
                    'VIP reserved seat at the Annual Founder\'s & Investor Gala',
                    'Priority invitations to physical Family Office roundtables',
                    'Dedicated investment analyst assistance & custom market research'
                ]
            }
        ],
        betaclub_product: [
            {
                name: 'Beta Innovator',
                priceAnnually: 1999,
                originalPrice: 2999,
                desc: 'Early access for founders seeking foundational product testing & community reach.',
                icon: ShieldCheck,
                color: '#EC4899',
                badge: 'Spark Launch',
                features: [
                    'Early access to new platform updates & beta tools',
                    'Standard community mastermind forum access',
                    'List 1 active roadmap/pitch in the Deal Marketplace',
                    '10% direct discount on partner integration modules',
                    'Standard investor-ready pitch templates & checklists'
                ]
            },
            {
                name: 'Beta Founder Premium',
                priceAnnually: 4999,
                originalPrice: 7999,
                desc: 'High-impact visibility, top placement, and verified badge for active venture teams.',
                icon: Zap,
                color: '#DB2777',
                badge: 'Venture Exposure',
                features: [
                    'All features of Beta Innovator tier',
                    'List up to 3 active roadmaps/pitches in the Marketplace',
                    'Top search placement inside the investor directory',
                    'Verified checkmark badge after deck review',
                    'Direct feedback channel to product steering team',
                    '20% lifetime discount on partner integrations'
                ]
            },
            {
                name: 'Beta Founding Partner',
                priceAnnually: 14999,
                originalPrice: 24999,
                desc: 'Sovereign founder tier with steering seat, lifetime fee freeze, and VIP gala entry.',
                icon: Crown,
                color: '#BE185D',
                badge: 'Founder Legacy',
                features: [
                    'All features of Beta Founder Premium tier',
                    'Unlimited active roadmaps/pitches in the Marketplace',
                    'Featured homepage and dashboard spotlight placement',
                    'VIP reserved seat at the Annual Founder\'s Gala',
                    'Direct voting seat on feature steering committee',
                    'Private Pitch-to-VC roundtable access pipelines',
                    'Lifetime subscription fee freeze guarantee'
                ]
            }
        ]
    };

    const invoices = (() => {
        const list = [];
        const seen = new Set();
        const subEntries = [
            parsedSubs?.personal,
            parsedSubs?.books,
            parsedSubs?.business,
            parsedSubs?.fin_pro
        ].filter(Boolean);
        for (const sub of subEntries) {
            if (!sub.active || !sub.plan) continue;
            const pLower = String(sub.plan).toLowerCase();
            if (pLower.includes('free') || pLower.includes('trial')) continue;
            const key = `${sub.plan}-${sub.startDate || ''}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const matchedTier = [...(allTiers.basic || []), ...(allTiers.ca || [])].find(
                t => t.name.toLowerCase() === pLower
            );
            const fallbackPrices = {
                standard: 1188, 'book plus': 1188,
                growth: 2388, 'fin-pro growth': 2388,
                elite: 3588, 'fin-pro elite': 3588
            };
            const resolvedAmount = sub.amount || matchedTier?.priceAnnually || matchedTier?.annualPrice || matchedTier?.price || matchedTier?.priceMonthly || fallbackPrices[pLower] || 0;
            list.push({
                id: `INV-${String(effectiveUser?.id || '00').padStart(3, '0')}-${(sub.startDate || '').slice(0, 10).replace(/-/g, '') || 'ACTIVE'}`,
                date: sub.startDate ? new Date(sub.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Active',
                tier: sub.plan,
                method: 'Cashfree',
                status: 'Paid',
                amount: resolvedAmount
            });
        }
        return list;
    })();

    const getRenewalDetails = () => {
        if (!selectedTier) {
            return {
                price: null,
                desc: 'No BOOKS subscription is active. Choose a plan below to get started.',
                gradient: 'linear-gradient(135deg, #0E4F2E 0%, #064E3B 100%)',
                color: '#0E4F2E',
                billingPeriod: null
            };
        }

        if (individualPlan) {
            return {
                price: booksSub.price ?? individualPlan.priceAnnually,
                desc: 'Your Individual subscription is active.',
                gradient: 'linear-gradient(135deg, #0E4F2E 0%, #064E3B 100%)',
                color: '#0E4F2E',
                billingPeriod: 'year',
            };
        }

        let foundTier = null;
        for (const cat of Object.keys(allTiers)) {
            const match = allTiers[cat].find(t => t.name === selectedTier);
            if (match) {
                foundTier = { ...match, category: cat };
                break;
            }
        }
        if (!foundTier) {
            return {
                price: businessSub?.price ?? 249,
                desc: `Your workspace is running the Books ${selectedTier}.`,
                gradient: 'linear-gradient(135deg, #0E4F2E 0%, #064E3B 100%)',
                color: '#0E4F2E',
                billingPeriod: 'year'
            };
        }

        let desc = '';
        let gradient = '';
        if (foundTier.category === 'basic') {
            desc = `Your workspace is running the Books plan with no ads, valid for up to 12 days.`;
            gradient = 'linear-gradient(135deg, #0E4F2E 0%, #064E3B 100%)';
        } else if (foundTier.category === 'business') {
            desc = `Your workspace is configured with high-performance ERP pipelines under the Business ${foundTier.name} tier.`;
            gradient = 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)';
        } else if (foundTier.category === 'ca') {
            desc = `Your workspace is configured with comprehensive auditor pipelines under the ${foundTier.name} plan.`;
            gradient = 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)';
        } else if (foundTier.category === 'betaclub_investor') {
            desc = `Your workspace is configured with exclusive investor network pipelines under the Partner Launch Desk (Investor) ${foundTier.name} tier.`;
            gradient = 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)';
        } else {
            desc = `Your workspace is configured with high-exposure roadmap channels under the Partner Launch Desk (Products & Ideas) ${foundTier.name} tier.`;
            gradient = 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)';
        }

        const extraTeamMembers = foundTier.includedTeamMembers
            ? Math.max(0, firmTeamMembers - foundTier.includedTeamMembers)
            : 0;

        return {
            price: (foundTier.priceMonthly ?? foundTier.priceAnnually)
                + extraTeamMembers * (foundTier.additionalMemberMonthlyPrice || 0),
            desc: desc,
            gradient: gradient,
            color: foundTier.category === 'ca' ? '#1B6B3A' : foundTier.color,
            billingPeriod: foundTier.priceMonthly ? 'month' : 'year'
        };
    };

    const renewal = getRenewalDetails();

    return (
        <div className="cliks-page sub-page-container" style={{ paddingBottom: 0, height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box' }}>
            <style>{`
                .sub-tab-btn {
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .sub-tab-btn:hover {
                    transform: translateY(-1px) scale(1.03);
                    opacity: 0.95;
                }
            `}</style>

            {/* Header */}
            <div className="sub-header-wrapper" style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.359rem' }}>
                <div className="sub-header-text">
                    <div className="cliks-page-title-row">
                        <div className="cliks-header-icon">
                            <CreditCard size={22} />
                        </div>
                        <h1 data-tour="subscription-heading" className="cliks-page-title">Subscription & Billing</h1>
                    </div>
                    <p className="cliks-page-subtitle">Manage your subscription, features and billing history.</p>
                </div>

                {/* Billing Badge + Back to Dashboard */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '0.5rem 0.9rem',
                            borderRadius: '12px',
                            border: '1px solid #CBD5E1',
                            background: '#FFFFFF',
                            color: '#0F172A',
                            fontSize: '0.8rem',
                            fontWeight: '750',
                            cursor: 'pointer'
                        }}
                    >
                        <ArrowLeft size={15} /> Back to Dashboard
                    </button>
                    <div className="sub-badge-wrapper" style={{ display: 'flex', background: '#DCF2E4', padding: '0.544rem 1.133rem', borderRadius: '14px', alignItems: 'center', gap: '0.453rem' }}>
                        <span style={{ color: '#064E3B', fontWeight: '800', fontSize: '0.77rem' }}>
                            {renewal.billingPeriod
                                ? `${renewal.billingPeriod === 'month' ? 'Monthly' : 'Annual'} Billing Cycle`
                                : 'No Active Plan'}
                        </span>
                        {selectedTier && (
                            <span style={{ background: '#1B6B3A', color: 'white', fontSize: '0.589rem', padding: '0.136rem 0.363rem', borderRadius: '6px', fontWeight: '800' }}>ACTIVE</span>
                        )}
                    </div>
                </div>
            </div>

            {/* Scrollable Main Content Wrapper */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '1.812rem' }}>

                {awaitingVerification && (
                    <p role="status">
                        Payment is awaiting backend verification.{' '}
                        <button type="button" onClick={() => refetch()}>Check subscription status</button>
                    </p>
                )}
                {/* Current Tier Widget */}
                <div className="sub-plan-status-card" style={{
                    background: renewal.gradient,
                    borderRadius: '16px',
                    padding: '1.133rem 1.812rem',
                    color: 'white',
                    marginBottom: '1.812rem',
                    position: 'relative',
                    overflow: 'hidden',
                    boxShadow: `0 12px 20px -8px ${renewal.color}30`,
                    transition: 'all 0.5s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1.359rem'
                }}>
                    <div style={{ position: 'absolute', right: '-50px', top: '-50px', width: '200px', height: '200px', background: 'rgba(255,255,255,0.03)', borderRadius: '50%', pointerEvents: 'none' }} />

                    <div className="sub-plan-status-left" style={{ display: 'flex', alignItems: 'center', gap: '1.359rem', flexWrap: 'wrap' }}>
                        <div style={{ background: 'rgba(255,255,255,0.15)', width: '48px', height: '48px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Sparkles size={20} />
                        </div>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', marginBottom: '0.227rem' }}>
                                <span style={{ fontSize: '0.68rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em', opacity: 0.9 }}>
                                    {selectedTier ? 'Active Plan:' : 'Plan Status:'}
                                </span>
                                <h2 style={{ fontSize: '1.359rem', fontWeight: '900', margin: 0, lineHeight: 1.2 }}>
                                    {selectedTier === 'Basic Plan' ? 'Books' : displayPlan(selectedTier) || 'No Active Plan'}
                                </h2>
                            </div>
                            <p style={{ color: '#DCF2E4', fontWeight: '500', fontSize: '0.77rem', margin: 0, opacity: 0.95 }}>{renewal.desc}</p>
                        </div>
                    </div>

                    <div className="sub-plan-renewal-box" style={{
                        background: 'rgba(255, 255, 255, 0.1)',
                        padding: '0.68rem 1.359rem',
                        borderRadius: '16px',
                        border: '1px solid rgba(255,255,255,0.12)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1.359rem',
                        flexWrap: 'wrap'
                    }}>
                        <div style={{ textAlign: 'left' }}>
                            <p style={{ fontSize: '0.589rem', fontWeight: '800', color: '#DCF2E4', textTransform: 'uppercase', margin: 0, letterSpacing: '0.05em' }}>Next Renewal</p>
                            <h3 style={{ fontSize: '0.997rem', fontWeight: '900', margin: 0 }}>
                                {selectedTier ? booksSub.renewalDate : 'Not Scheduled'}
                            </h3>
                        </div>
                        <div style={{ width: '1px', height: '24px', background: 'rgba(255,255,255,0.2)' }} />
                        <div style={{ textAlign: 'left' }}>
                            <p style={{ fontSize: '0.589rem', fontWeight: '800', color: '#DCF2E4', textTransform: 'uppercase', margin: 0, letterSpacing: '0.05em' }}>Renewal Amount</p>
                            <p style={{ fontSize: '0.997rem', fontWeight: '900', margin: 0 }}>
                                {formatCurrency(renewal.price ?? 0)}
                                {renewal.price != null && (
                                    <span style={{ fontSize: '0.68rem', fontWeight: '500', opacity: 0.8 }}>
                                        {' '}+ GST / {renewal.billingPeriod}
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Custom Modern Tabs (temporarily hidden while only BOOKS is visible) */}
                {SHOW_SUBSCRIPTION_CATEGORY_TABS && (
                    <div className="sub-tabs-wrapper" style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.812rem' }}>
                        <div className="sub-tabs-inner" style={{
                            display: 'flex',
                            background: 'rgba(220, 242, 228, 0.7)',
                            backdropFilter: 'blur(8px)',
                            padding: '0.363rem',
                            borderRadius: '16px',
                            border: '1px solid rgba(27, 107, 58, 0.15)',
                            boxShadow: '0 8px 32px 0 rgba(27, 107, 58, 0.04)',
                            gap: '0.227rem',
                            flexWrap: 'wrap',
                            justifyContent: 'center'
                        }}>
                            {[
                                { id: 'basic', label: 'Books', icon: ShieldCheck, color: '#0E4F2E' },
                                { id: 'ca', label: 'FIN-PRO', icon: Award, color: '#1E3A8A' },
                                // Temporarily hidden: { id: 'betaclub', label: 'Partner Launch Desk', icon: Crown, color: '#7C3AED' }
                            ].map((tab) => {
                                const isTabActive = activeCategory === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        data-tour={`subscription-category-${tab.id}`}
                                        className="sub-tab-btn"
                                        onClick={() => setActiveCategory(tab.id)}
                                        style={{
                                            padding: '0.68rem 1.812rem',
                                            borderRadius: '20px',
                                            border: 'none',
                                            background: isTabActive
                                                ? `linear-gradient(135deg, ${tab.color} 0%, #0c0f1d 160%)`
                                                : 'transparent',
                                            color: isTabActive ? 'white' : '#475569',
                                            fontSize: '0.816rem',
                                            fontWeight: '800',
                                            cursor: 'pointer',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.05em',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.453rem',
                                            transform: isTabActive ? 'scale(1.04)' : 'scale(1)',
                                            boxShadow: isTabActive ? `0 10px 15px -3px ${tab.color}40` : 'none'
                                        }}
                                    >
                                        <tab.icon size={16} />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Nested sub-selector for Partner Launch Desk */}
                {activeCategory === 'betaclub' && (
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        gap: '1.812rem',
                        marginBottom: '2.719rem',
                        flexWrap: 'wrap'
                    }}>
                        <div
                            onClick={() => setBetaSubCategory('investor')}
                            style={{
                                background: betaSubCategory === 'investor' ? 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)' : 'white',
                                color: betaSubCategory === 'investor' ? 'white' : '#1E293B',
                                border: betaSubCategory === 'investor' ? 'none' : '1px solid #E2E8F0',
                                padding: '1.133rem 1.812rem',
                                borderRadius: '16px',
                                cursor: 'pointer',
                                width: '280px',
                                textAlign: 'center',
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                boxShadow: betaSubCategory === 'investor' ? '0 15px 30px rgba(124, 58, 237, 0.25)' : 'none',
                                transform: betaSubCategory === 'investor' ? 'scale(1.05) translateY(-4px)' : 'scale(1)'
                            }}
                        >
                            <h4 style={{ margin: 0, fontSize: '1.133rem', fontWeight: '850', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.453rem' }}>
                                <Crown size={20} /> Investor Club
                            </h4>
                        </div>

                        <div
                            onClick={() => setBetaSubCategory('product')}
                            style={{
                                background: betaSubCategory === 'product' ? 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' : 'white',
                                color: betaSubCategory === 'product' ? 'white' : '#1E293B',
                                border: betaSubCategory === 'product' ? 'none' : '1px solid #E2E8F0',
                                padding: '1.133rem 1.812rem',
                                borderRadius: '16px',
                                cursor: 'pointer',
                                width: '280px',
                                textAlign: 'center',
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                boxShadow: betaSubCategory === 'product' ? '0 15px 30px rgba(236, 72, 153, 0.25)' : 'none',
                                transform: betaSubCategory === 'product' ? 'scale(1.05) translateY(-4px)' : 'scale(1)'
                            }}
                        >
                            <h4 style={{ margin: 0, fontSize: '1.133rem', fontWeight: '850', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.453rem' }}>
                                <Zap size={20} /> Products & Ideas
                            </h4>
                        </div>
                    </div>
                )}

                {/* Optional Financial Year Billing Cycle Opt-in */}
                <label style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '12px 16px',
                    borderRadius: '14px',
                    background: alignToFinancialYear ? '#ECFDF5' : '#FFFFFF',
                    border: alignToFinancialYear ? '1.5px solid #10B981' : '1px solid #E2E8F0',
                    cursor: 'pointer',
                    marginBottom: '1.25rem',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                }}>
                    <input
                        type="checkbox"
                        checked={alignToFinancialYear}
                        onChange={(e) => setAlignToFinancialYear(e.target.checked)}
                        style={{ marginTop: '3px', width: '17px', height: '17px', accentColor: '#059669', cursor: 'pointer' }}
                    />
                    <div style={{ fontSize: '0.82rem', lineHeight: 1.45, color: '#334155' }}>
                        <div style={{ fontWeight: '800', color: '#064E3B' }}>
                            Align Billing Cycle to Indian Financial Year (April 1 – March 31)
                        </div>
                        <div style={{ color: '#64748B', fontWeight: '500', marginTop: '2px' }}>
                            Optional: Check this box if you want your subscription to include prorated days from today until the upcoming April 1 plus 1 full Financial Year (April 1 to next April 1). Leave unchecked for a normal 1-year subscription.
                        </div>
                    </div>
                </label>

                {/* Pricing Tiers Selection Grid */}
                {activeCategory !== 'basic' && (
                    <h3 data-tour="subscription-plans-heading" style={{ fontSize: '1.359rem', fontWeight: '850', color: '#064E3B', marginBottom: '1.133rem' }}>
                        Choose the Right Plan for Your Business
                    </h3>
                )}
                {activeCategory === 'basic' ? (
                    <>
                        <IndividualPlans selectedTier={selectedTier} onUpgrade={handleUpgrade}
                            disabled={checkoutDisabled} processing={isProcessing} />
                        <p className="individual-preview">Original prices and annual savings are provisional.</p>
                    </>
                ) : (
                <div className="sub-pricing-grid" style={{
                    display: 'grid',
                    gridTemplateColumns: activeCategory === 'ca'
                            ? 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))'
                            : 'repeat(3, 1fr)',
                    gap: activeCategory === 'ca' ? '0.906rem' : '1.359rem',
                    marginBottom: '2.719rem',
                    justifyContent: activeCategory === 'ca' ? 'center' : 'stretch',
                    maxWidth: activeCategory === 'ca' ? '600px' : 'none',
                    marginLeft: activeCategory === 'ca' ? 'auto' : 0,
                    marginRight: activeCategory === 'ca' ? 'auto' : 0
                }}>
                    {allTiers[activeCategory === 'betaclub' ? (betaSubCategory === 'investor' ? 'betaclub_investor' : 'betaclub_product') : activeCategory].map((tier, idx) => {
                        const extraTeamMembers = tier.includedTeamMembers
                            ? Math.max(0, firmTeamMembers - tier.includedTeamMembers)
                            : 0;
                        const price = (tier.priceMonthly ?? tier.priceAnnually)
                            + extraTeamMembers * (tier.additionalMemberMonthlyPrice || 0);
                        const originalPrice = tier.originalPrice == null
                            ? null
                            : tier.originalPrice + extraTeamMembers * (tier.additionalMemberMonthlyPrice || 0);
                        const billingPeriod = tier.priceMonthly ? 'month' : 'year';
                        const currentCategoryKey = activeCategory === 'betaclub' ? (betaSubCategory === 'investor' ? 'betaclub_investor' : 'betaclub_product') : activeCategory;
                        const isActive = tier.name === getActiveModulePlan(currentCategoryKey);
                        const PERSONAL_RANK = { 'essential free': 1, 'free': 1, 'book plus': 2, 'standard': 2, 'fin-pro growth': 3, 'growth': 3, 'fin-pro elite': 4, 'elite': 4 };
                        const curActiveName = getActiveModulePlan(currentCategoryKey);
                        const curRank = PERSONAL_RANK[String(curActiveName || '').trim().toLowerCase()] || 0;
                        const tRank = PERSONAL_RANK[String(tier.name || '').trim().toLowerCase()] || 0;
                        const isDowngradeBlocked = !isActive && curRank > 0 && tRank > 0 && tRank < curRank;
                        return (
                            <div
                                key={idx}
                                className="plan-card"
                                style={{
                                    background: isDowngradeBlocked ? '#F1F5F9' : 'white',
                                    borderRadius: '16px',
                                    border: isDowngradeBlocked ? '1px solid #CBD5E1' : (isActive ? `3px solid #0f766e` : '1px solid #E2E8F0'),
                                    padding: activeCategory === 'ca' ? '1.359rem' : '1.586rem 1.812rem',
                                    position: 'relative',
                                    transform: isActive ? 'translateY(-6px)' : 'none',
                                    filter: isDowngradeBlocked ? 'grayscale(100%)' : 'none',
                                    opacity: isDowngradeBlocked ? 0.72 : 1,
                                    cursor: isDowngradeBlocked ? 'not-allowed' : 'default',
                                    boxShadow: isActive ? `0 20px 25px -5px rgba(15, 118, 110, 0.2)` : 'none'
                                }}
                            >
                                {isActive && (
                                    <span style={{ position: 'absolute', top: '1.133rem', right: '1.133rem', background: '#0f766e', color: 'white', fontSize: '0.634rem', fontWeight: '800', padding: '0.363rem 0.725rem', borderRadius: '10px', textTransform: 'uppercase' }}>
                                        {tier.badge}
                                    </span>
                                )}
                                <h4 style={{ fontSize: '1.223rem', fontWeight: '850', color: '#1E293B', marginBottom: '0.453rem' }}>
                                    {currentCategoryKey === 'basic' && tier.name === 'Basic Plan' ? 'Books' : tier.name}
                                </h4>
                                <p style={{ fontSize: '0.77rem', color: '#64748B', fontWeight: '500', marginBottom: '1.133rem', minHeight: '34px' }}>{tier.desc}</p>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.181rem', marginBottom: '1.133rem' }}>
                                    {originalPrice != null && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.453rem' }}>
                                            <span style={{ fontSize: '1.133rem', fontWeight: '700', color: '#94A3B8', textDecoration: 'line-through' }}>{formatCurrency(originalPrice)}</span>
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.227rem' }}>
                                        <span style={{ fontSize: '2.039rem', fontWeight: '900', color: '#1E293B' }}>{formatCurrency(price)}</span>
                                        <span style={{ color: '#64748B', fontWeight: '600', fontSize: '0.816rem' }}>/ {billingPeriod}</span>
                                    </div>
                                    {tier.priceMonthly ? (
                                        <span style={{ fontSize: '0.77rem', fontWeight: '600', color: '#64748B' }}>
                                            (Billed every month)
                                        </span>
                                    ) : null}
                                </div>

                                {tier.includedTeamMembers && (
                                    <div style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.453rem',
                                        padding: '0.77rem 0.997rem',
                                        marginBottom: '0.906rem',
                                        border: '1px solid #E2E8F0',
                                        borderRadius: '20px',
                                        background: '#F8FAFC',
                                        color: '#475569',
                                        fontSize: '0.77rem',
                                        fontWeight: '700'
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.68rem' }}>
                                            <span>Total Team Members:</span>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.544rem' }}>
                                                <button
                                                    type="button"
                                                    aria-label="Decrease team members"
                                                    disabled={firmTeamMembers <= 1}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setFirmTeamMembers(count => Math.max(1, count - 1));
                                                    }}
                                                    style={{
                                                        width: '36px',
                                                        height: '36px',
                                                        borderRadius: '50%',
                                                        border: '1px solid #CBD5E1',
                                                        background: '#FFFFFF',
                                                        color: firmTeamMembers <= 1 ? '#CBD5E1' : '#475569',
                                                        cursor: firmTeamMembers <= 1 ? 'not-allowed' : 'pointer',
                                                        display: 'grid',
                                                        placeItems: 'center',
                                                        padding: 0
                                                    }}
                                                >
                                                    <Minus size={14} />
                                                </button>
                                                <span aria-live="polite" style={{ minWidth: '16px', textAlign: 'center', color: '#475569', fontSize: '0.906rem' }}>
                                                    {firmTeamMembers}
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label="Increase team members"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setFirmTeamMembers(count => count + 1);
                                                    }}
                                                    style={{
                                                        width: '36px',
                                                        height: '36px',
                                                        borderRadius: '50%',
                                                        border: '1px solid #CBD5E1',
                                                        background: '#FFFFFF',
                                                        color: '#475569',
                                                        cursor: 'pointer',
                                                        display: 'grid',
                                                        placeItems: 'center',
                                                        padding: 0
                                                    }}
                                                >
                                                    <Plus size={14} />
                                                </button>
                                            </div>
                                        </div>
                                        {extraTeamMembers > 0 && (
                                            <span style={{ alignSelf: 'flex-end', color: '#3366FF', fontSize: '0.68rem', fontWeight: '700' }}>
                                                +{extraTeamMembers} extra {extraTeamMembers === 1 ? 'member' : 'members'} ({formatCurrency(tier.additionalMemberMonthlyPrice)}/mo each)
                                            </span>
                                        )}
                                    </div>
                                )}

                                {isActive ? (
                                    <button
                                        disabled
                                        style={{
                                            width: '100%',
                                            padding: '0.77rem',
                                            borderRadius: '9999px',
                                            border: 'none',
                                            background: '#0f766e',
                                            color: '#FFFFFF',
                                            fontWeight: '700',
                                            fontSize: '0.793rem',
                                            letterSpacing: '0.025em',
                                            textAlign: 'center',
                                            cursor: 'default',
                                            marginBottom: '1.133rem',
                                            boxShadow: '0 4px 12px rgba(15, 118, 110, 0.25)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >
                                        Currently Active Plan
                                    </button>
                                ) : activeCategory === 'betaclub' ? (
                                    <button
                                        type="button"
                                        disabled
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                        }}
                                        className="w-full py-2.5 px-4 border border-purple-400 text-purple-600 bg-white rounded-xl text-sm font-semibold cursor-default select-none transition-none shadow-none"
                                        style={{
                                            width: '100%',
                                            padding: '0.77rem',
                                            borderRadius: '16px',
                                            border: `1px solid ${tier.color || '#a855f7'}`,
                                            background: 'white',
                                            color: tier.color || '#7c3aed',
                                            fontWeight: '800',
                                            cursor: 'default',
                                            pointerEvents: 'none',
                                            userSelect: 'none',
                                            marginBottom: '1.133rem'
                                        }}
                                    >
                                        Upgrade Plan
                                    </button>
                                ) : (() => {
                                    const PERSONAL_RANK = { 'essential free': 1, 'free': 1, 'book plus': 2, 'standard': 2, 'fin-pro growth': 3, 'growth': 3, 'fin-pro elite': 4, 'elite': 4 };
                                    const getRank = (n) => PERSONAL_RANK[String(n || '').trim().toLowerCase()] || 0;
                                    const bundledPlan = user?.bundled_personal_plan;
                                    const effectivePlan = user?.effective_personal_plan;
                                    const isBundledTier = Boolean(bundledPlan && tier.name && String(tier.name).toLowerCase().includes(String(bundledPlan).toLowerCase().replace('fin-pro ', '')));
                                    const isLowerOrSame = Boolean(effectivePlan && getRank(tier.name) > 0 && getRank(tier.name) <= getRank(effectivePlan));
                                    return (
                                    <>
                                        {isBundledTier && (
                                            <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#065F46', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '8px', padding: '0.3rem 0.6rem', marginBottom: '0.6rem', textAlign: 'center' }}>
                                                Included with your Cliks Business plan
                                            </div>
                                        )}
                                        <button
                                            className="upgrade-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (!isLowerOrSame) handleUpgrade(tier, currentCategoryKey, firmTeamMembers);
                                            }}
                                            disabled={checkoutDisabled || isLowerOrSame}
                                            style={{
                                                width: '100%',
                                                padding: '0.77rem',
                                                borderRadius: '16px',
                                                border: `1px solid ${isLowerOrSame ? '#CBD5E1' : tier.color}`,
                                                background: isLowerOrSame ? '#F1F5F9' : (isProcessing ? '#94A3B8' : 'white'),
                                                color: isLowerOrSame ? '#64748B' : tier.color,
                                                fontWeight: '800',
                                                cursor: (checkoutDisabled || isLowerOrSame) ? 'not-allowed' : 'pointer',
                                                marginBottom: '1.133rem'
                                            }}
                                        >
                                            {isBundledTier ? 'Included with Business Plan' : (isLowerOrSame ? 'Included in Current Plan' : (isProcessing ? 'Connecting...' : 'Upgrade Plan'))}
                                        </button>
                                    </>
                                    );
                                })()}

                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '1.133rem' }}>
                                    <p style={{ fontSize: '0.725rem', fontWeight: '800', color: '#1E293B', textTransform: 'uppercase', marginBottom: '0.68rem', letterSpacing: '0.05em' }}>What's Included</p>
                                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.77rem' }}>
                                        {tier.features.map((feature, i) => (
                                            <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.453rem', fontSize: '0.77rem', color: '#475569', fontWeight: '500' }}>
                                                <Check size={16} style={{ color: tier.color, flexShrink: 0, marginTop: '0.136rem' }} />
                                                <span>{feature}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        );
                    })}
                </div>

                )}

                {/* Invoices History list */}
                <div style={{ background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', padding: '2.266rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.453rem', marginBottom: '1.812rem' }}>
                        <History size={20} style={{ color: '#1B6B3A' }} />
                        <h3 style={{ fontSize: '1.133rem', fontWeight: '800', color: '#064E3B', margin: 0 }}>Billing & Statement History</h3>
                    </div>
                    <div className="cliks-table-scroll" style={{ border: '1px solid #E2E8F0', borderRadius: '16px' }}>
                        <table className="cliks-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead style={{ background: '#F8FAFC' }}>
                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                    <th style={{ padding: '0.625rem 0.906rem', fontSize: '0.652rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Invoice ID</th>
                                    <th style={{ padding: '0.625rem 0.906rem', fontSize: '0.652rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Billing Date</th>
                                    <th style={{ padding: '0.625rem 0.906rem', fontSize: '0.652rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Tier Details</th>
                                    <th style={{ padding: '0.625rem 0.906rem', fontSize: '0.652rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Payment Mode</th>
                                    <th style={{ padding: '0.625rem 0.906rem', fontSize: '0.652rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', whiteSpace: 'nowrap', textAlign: 'center' }}>Status</th>
                                    <th style={{ padding: '0.625rem 0.906rem', fontSize: '0.652rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', whiteSpace: 'nowrap', textAlign: 'right' }}>Amount Paid</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoices.length > 0 ? (
                                    invoices.map((inv, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                            <td className="cell-nowrap" style={{ padding: '0.625rem 0.906rem', fontWeight: '800', color: '#064E3B', whiteSpace: 'nowrap' }} title={inv.id}>{inv.id}</td>
                                            <td className="cell-nowrap" style={{ padding: '0.625rem 0.906rem', fontSize: '0.77rem', color: '#64748B', fontWeight: '500', whiteSpace: 'nowrap' }}>{inv.date}</td>
                                            <td style={{ padding: '0.625rem 0.906rem', fontWeight: '700', color: '#1E293B', maxWidth: '200px' }} title={inv.tier}>
                                                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{inv.tier}</div>
                                            </td>
                                            <td className="cell-nowrap" style={{ padding: '0.625rem 0.906rem', fontSize: '0.725rem', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}><span className="badge-nowrap" style={{ background: '#F1F5F9', padding: '0.227rem 0.5rem', borderRadius: '8px' }}>{inv.method}</span></td>
                                            <td className="cell-nowrap" style={{ padding: '0.625rem 0.906rem', textAlign: 'center', whiteSpace: 'nowrap' }}><span className="badge-nowrap" style={{ padding: '0.272rem 0.625rem', borderRadius: '10px', background: '#F0FDF4', color: '#1B6B3A', fontSize: '0.725rem', fontWeight: '750' }}>{inv.status}</span></td>
                                            <td className="cell-num" style={{ padding: '0.625rem 0.906rem', textAlign: 'right', fontWeight: '850', color: '#1E293B', whiteSpace: 'nowrap' }}>{formatCurrency(inv.amount)}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={6} style={{ padding: '1.812rem 1.133rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>
                                            No billing history available.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* ðŸ›¡ ICAI Verification Guard Modal */}
                <style>{`
                .icai-modal-card {
                    background: #ffffff;
                    border: 1px solid #E2E8F0;
                    color: #0F172A;
                }
                .icai-modal-card h3 {
                    color: #0F172A;
                }
                .icai-modal-card p {
                    color: #64748B;
                }
                .icai-modal-info {
                    background: #F8FAFC;
                    border-top: 1px solid #F1F5F9;
                    border-bottom: 1px solid #F1F5F9;
                    color: #475569;
                }
                .icai-modal-cancel-btn {
                    background: #F1F5F9;
                    color: #475569;
                    border: 1px solid #CBD5E1;
                }
                [data-theme='dark'] .icai-modal-card,
                .dark-theme .icai-modal-card,
                .dark .icai-modal-card {
                    background: #141E33 !important;
                    border-color: #1E293B !important;
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .icai-modal-card h3,
                .dark-theme .icai-modal-card h3,
                .dark .icai-modal-card h3 {
                    color: #F8FAFC !important;
                }
                [data-theme='dark'] .icai-modal-card p,
                .dark-theme .icai-modal-card p,
                .dark .icai-modal-card p {
                    color: #94A3B8 !important;
                }
                [data-theme='dark'] .icai-modal-info,
                .dark-theme .icai-modal-info,
                .dark .icai-modal-info {
                    background: #0F172A !important;
                    border-color: #1E293B !important;
                    color: #CBD5E1 !important;
                }
                [data-theme='dark'] .icai-modal-cancel-btn,
                .dark-theme .icai-modal-cancel-btn,
                .dark .icai-modal-cancel-btn {
                    background: #1E293B !important;
                    border-color: #334155 !important;
                    color: #CBD5E1 !important;
                }
            `}</style>

                {/* ICAI Verification Guard Modal */}
                {showIcaiGuardModal && (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(15, 23, 42, 0.75)',
                        backdropFilter: 'blur(4px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 999999,
                        padding: '20px'
                    }}>
                        <div className="icai-modal-card" style={{
                            borderRadius: '16px',
                            width: '100%',
                            maxWidth: '520px',
                            overflow: 'hidden',
                            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
                        }}>
                            <div style={{
                                padding: '28px 28px 20px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                textAlign: 'center'
                            }}>
                                <div style={{
                                    width: '64px',
                                    height: '64px',
                                    borderRadius: '20px',
                                    background: '#FEF3C7',
                                    color: '#D97706',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: '16px',
                                    border: '1px solid #FDE68A'
                                }}>
                                    <ShieldAlert size={34} />
                                </div>
                                <h3 style={{ fontSize: '20px', fontWeight: '850', margin: 0, letterSpacing: '-0.02em' }}>
                                    Institutional ICAI Verification Required
                                </h3>
                                <p style={{ fontSize: '14px', marginTop: '10px', lineHeight: '1.6' }}>
                                    You must verify your official ICAI credentials before subscribing to the <strong>FIN-PRO Advisory Suite</strong>. This ensures compliance with institutional CA standards.
                                </p>
                            </div>

                            <div className="icai-modal-info" style={{
                                padding: '16px 28px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px'
                            }}>
                                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#059669', flexShrink: 0 }} />
                                <span style={{ fontSize: '12.5px', fontWeight: '600' }}>
                                    Verification takes only a minute and unlocks multi-client auditing, direct workpapers, and client billing.
                                </span>
                            </div>

                            <div style={{
                                padding: '20px 28px',
                                display: 'flex',
                                gap: '12px',
                                justifyContent: 'flex-end'
                            }}>
                                <button
                                    type="button"
                                    className="icai-modal-cancel-btn"
                                    onClick={() => setShowIcaiGuardModal(false)}
                                    style={{
                                        padding: '11px 20px',
                                        borderRadius: '12px',
                                        fontSize: '13.5px',
                                        fontWeight: '700',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Not Now
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowIcaiGuardModal(false);
                                        navigate('/ca?verify_icai=true');
                                    }}
                                    style={{
                                        padding: '11px 24px',
                                        borderRadius: '12px',
                                        background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                        color: '#FFFFFF',
                                        border: 'none',
                                        fontSize: '13.5px',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 6px -1px rgba(5, 150, 105, 0.25)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px'
                                    }}
                                >
                                    <span>Proceed to ICAI Verification</span>
                                    <ArrowUpRight size={16} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Subscription;
