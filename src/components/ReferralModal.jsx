import { createPortal } from 'react-dom';
import ReferralCodeButton from './ReferralCodeButton';
import React, { useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { 
    Gift, 
    X, 
    Copy, 
    Check, 
    Crown,
    ExternalLink,
    Sparkles
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import referralService, { STAGE_REWARDS } from '../services/referralService';
import '../App.css';
import ReferralMailCard from './ReferralMailCard';

const ReferralModal = ({ isOpen, onClose }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const module = /^\/(payments|finance|home)(\/|$)/.test(pathname) || pathname === '/' ? 'payments'
        : /^\/(social|public)(\/|$)/.test(pathname) ? 'social' : 'books';
    const [copied, setCopied] = useState(false);
    const referralCode = referralService.getUserReferralCode();
    const referralLink = referralService.getReferralLink();

    const copyToClipboard = () => {
        navigator.clipboard.writeText(referralLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    React.useEffect(() => {
        if (!isOpen) return;
        const containers = document.querySelectorAll('html, body, .main-content-area, .content-scrollable');
        const previous = Array.from(containers, node => node.style.overflow);
        containers.forEach(node => { node.style.overflow = 'hidden'; });
        return () => containers.forEach((node, index) => { node.style.overflow = previous[index]; });
    }, [isOpen]);

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <Motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.7)',
                        backdropFilter: 'blur(12px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 2000,
                        padding: '.75rem',
                        boxSizing: 'border-box',
                        fontFamily: "'Inter', sans-serif"
                    }}
                    onClick={onClose}
                >
                    <Motion.div role="dialog" aria-modal="true" aria-label="Refer & Earn"
                        initial={{ scale: 0.9, y: 20, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        exit={{ scale: 0.95, y: 10, opacity: 0 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        style={{
                            background: '#FFFFFF',
                            width: '100%',
                            maxWidth: '520px',
                            maxHeight: '100%',
                            overscrollBehavior: 'contain',
                            overflowY: 'auto',
                            boxSizing: 'border-box',
                            borderRadius: '20px',
                            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            position: 'relative'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Close Button */}
                        <button 
                            onClick={onClose}
                            style={{
                                position: 'absolute',
                                top: '1.133rem',
                                right: '1.133rem',
                                width: '36px',
                                height: '36px',
                                borderRadius: '50%',
                                border: 'none',
                                background: 'rgba(255, 255, 255, 0.2)',
                                color: '#FFFFFF',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                zIndex: 10,
                                backdropFilter: 'blur(4px)',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'}
                        >
                            <X size={18} />
                        </button>

                        {/* Top Header Banner */}
                        <div style={{
                            background: 'linear-gradient(135deg, #064E3B 0%, #0F766E 100%)',
                            padding: '1rem 1.25rem',
                            textAlign: 'center',
                            position: 'relative',
                            color: '#FFFFFF'
                        }}>
                            <div style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '20px',
                                background: 'linear-gradient(135deg, #FCD34D 0%, #F59E0B 100%)',
                                color: '#78350F',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto .5rem',
                                boxShadow: '0 12px 24px rgba(245, 158, 11, 0.3)',
                            }}>
                                <Gift size={30} />
                            </div>
                            <h2 style={{ fontSize: '1.586rem', fontWeight: '900', margin: '0 0 0.363rem 0', letterSpacing: '-0.02em' }}>Refer. Grow. Earn Premium.</h2>
                            <p style={{ opacity: 0.95, fontSize: '0.816rem', fontWeight: '500', lineHeight: '1.5', margin: 0 }}>
                                Refer a business owner → They join Cliks → They become active → You both earn rewards.
                            </p>
                        </div>

                        {/* Modal Body */}
                        <div style={{ padding: '1rem clamp(.85rem, 4vw, 1.4rem) 1.2rem' }}>
                            
                            {/* Link Input Section */}
                            <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.453rem' }}>
                                YOUR UNIQUE REFERRAL LINK
                            </label>

                            <div style={{
                                background: '#F8FAFC',
                                borderRadius: '16px',
                                border: '1.5px dashed #CBD5E1',
                                padding: '0.544rem 0.68rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.453rem',
                                marginBottom: '.75rem',
                                boxSizing: 'border-box',
                                width: '100%',
                                maxWidth: '100%',
                                minWidth: 0
                            }}>
                                <span className="cliks-referral-url">{referralLink}</span>
                                <Motion.button
                                    whileTap={{ scale: 0.95 }}
                                    onClick={copyToClipboard}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.363rem',
                                        padding: '0.544rem 0.77rem',
                                        borderRadius: '12px',
                                        border: 'none',
                                        cursor: 'pointer',
                                        background: copied ? '#059669' : '#1F2937',
                                        color: 'white',
                                        fontWeight: '800',
                                        fontSize: '0.725rem',
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0
                                    }}
                                >
                                    {copied ? <><Check size={15} /> Copied!</> : <><Copy size={15} /> Copy Link</>}
                                </Motion.button>
                            </div>

                            <div className="cliks-referral-share">
                                <ReferralCodeButton code={referralCode} showCode />
                                <ReferralMailCard />
                            </div>

                            <div className="cliks-referral-bonus">
                                <img src="/ReferralGift.svg" alt="" />
                                <Crown size={17} fill="#ffdb62" aria-hidden="true" />
                                <div>
                                    <h3>Premium Upgrade Bonus</h3>
                                    Earn <strong>{STAGE_REWARDS.PREMIUM.label}</strong> if they upgrade to Premium.
                                </div>
                            </div>

                            <div className="bg-emerald-50/80 border border-emerald-100 rounded-2xl p-2.5 mb-3">
                                <p className="text-xs font-semibold text-emerald-900 flex items-center gap-2">
                                    <Gift size={16} className="shrink-0" aria-hidden="true" />
                                    <span>You earn <strong>{STAGE_REWARDS.ACTIVE.label}</strong> when your referral becomes active.</span>
                                </p>
                            </div>

                            {/* Dashboard Navigation CTA */}
                            <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '.75rem', display: 'flex', gap: '0.68rem' }}>
                                <button 
                                    onClick={() => {
                                        onClose();
                                        navigate(`/${module}/referral`);
                                    }}
                                    style={{
                                        flex: 1,
                                        padding: '0.77rem',
                                        borderRadius: '14px',
                                        border: 'none',
                                        background: 'linear-gradient(135deg, #064E3B 0%, #047857 100%)',
                                        color: 'white',
                                        fontWeight: '850',
                                        fontSize: '0.816rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.453rem',
                                        boxShadow: '0 8px 16px rgba(6, 78, 59, 0.15)'
                                    }}
                                >
                                    <Sparkles size={16} color="#FCD34D" />
                                    <span>View Referral Dashboard</span>
                                    <ExternalLink size={14} />
                                </button>
                            </div>

                        </div>
                    </Motion.div>
                </Motion.div>
            )}
        </AnimatePresence>, document.body
    );
};

export default ReferralModal;
