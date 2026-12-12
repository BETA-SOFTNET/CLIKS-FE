import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { 
    Gift, 
    CheckCircle2, 
    ArrowRight, 
    ShieldCheck, 
    User, 
    Mail, 
    Lock, 
    Building2, 
    Eye, 
    EyeOff,
    AlertCircle
} from 'lucide-react';
import { useAuth } from '../context';
import logoPng from '../assets/cliks.png';
import '../App.css';

const Join = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { isAuthenticated, user, register } = useAuth();

    // 1. Capture referral parameter from URL
    const urlParams = new URLSearchParams(location.search);
    const refFromUrl = urlParams.get('ref') || urlParams.get('referral') || urlParams.get('code') || '';

    const [fullName, setFullName] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [referralCode, setReferralCode] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // a) Immediately store referral code in localStorage on mount so it is not lost
    useEffect(() => {
        if (refFromUrl && refFromUrl.trim()) {
            const clean = refFromUrl.trim().toUpperCase();
            localStorage.setItem('cliks_referral_code', clean);
            sessionStorage.setItem('cliks_pending_ref', clean);
            setReferralCode(clean);
        } else {
            // b) Automatically populate the "Referral Code" field from storage if previously saved
            const stored = localStorage.getItem('cliks_referral_code') || sessionStorage.getItem('cliks_pending_ref') || '';
            if (stored) {
                setReferralCode(stored);
            }
        }
    }, [refFromUrl]);

    // c) If user clicking the link is already logged in on that browser, navigate cleanly to dashboard
    useEffect(() => {
        if ((isAuthenticated || user) && !isSubmitting) {
            navigate('/books/dashboard', { replace: true });
        }
    }, [isAuthenticated, user, isSubmitting, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');

        if (!fullName.trim()) {
            setErrorMsg('Please enter your full name.');
            return;
        }
        if (!email.trim() || !email.includes('@')) {
            setErrorMsg('Please provide a valid email address.');
            return;
        }
        if (!password || password.length < 4) {
            setErrorMsg('Password must be at least 4 characters.');
            return;
        }

        setIsSubmitting(true);

        try {
            const payload = {
                fullName: fullName.trim(),
                ...(companyName.trim() ? { businessName: companyName.trim() } : {}),
                email: email.trim().toLowerCase(),
                password,
                ...((referralCode.trim() || refFromUrl) ? { referralCode: referralCode.trim() || refFromUrl } : {}),
            };

            const { authenticated } = await register(payload);
            if (authenticated) {
                navigate('/books/dashboard', { replace: true });
            } else {
                setSuccessMsg('Account created successfully. Sign in to open your profile.');
            }
            setIsSubmitting(false);
        } catch (err) {
            console.error('[Join] Registration failed:', err?.message);
            const msg = err.response?.data?.message || err.message || 'Registration failed. Please try again.';
            setErrorMsg(msg);
            setIsSubmitting(false);
        }
    };

    const handleSsoSignup = () => {
        if (referralCode.trim()) {
            const clean = referralCode.trim().toUpperCase();
            localStorage.setItem('cliks_referral_code', clean);
            sessionStorage.setItem('cliks_pending_ref', clean);
        }
        const CLIENT_ID    = 'cliks-app';
        const redirectUri  = encodeURIComponent(window.location.origin + '/auth');
        const BNX_AUTH_URL = 'https://www.b2auth.com';
        const state        = 'cliks-auth-state';
        window.location.href =
            `${BNX_AUTH_URL}/?client_id=${CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}`;
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #064E3B 0%, #065F46 50%, #047857 100%)',
            padding: '1.812rem 1.359rem',
            fontFamily: "'Inter', sans-serif",
            position: 'relative',
            overflow: 'hidden'
        }}>
            {/* Ambient background glows */}
            <div style={{
                position: 'absolute',
                top: '-15%',
                right: '-10%',
                width: '450px',
                height: '450px',
                background: 'radial-gradient(circle, rgba(16,185,129,0.25) 0%, transparent 70%)',
                borderRadius: '50%',
                filter: 'blur(50px)',
                pointerEvents: 'none'
            }} />

            <div style={{
                background: '#FFFFFF',
                width: '100%',
                maxWidth: '520px',
                borderRadius: '20px',
                padding: '2.266rem 2.039rem',
                boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.4)',
                position: 'relative',
                zIndex: 10
            }}>
                {/* Header branding */}
                <div style={{ textAlign: 'center', marginBottom: '1.586rem' }}>
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '60px',
                        height: '60px',
                        background: '#ECFDF5',
                        borderRadius: '20px',
                        marginBottom: '0.906rem',
                        boxShadow: '0 10px 20px rgba(16,185,129,0.15)'
                    }}>
                        <img src={logoPng} alt="Cliks Logo" style={{ width: '38px', height: '38px' }} />
                    </div>
                    <h1 style={{ fontSize: '1.586rem', fontWeight: '900', color: '#0F172A', margin: '0 0 0.363rem 0', letterSpacing: '-0.02em' }}>
                        Join Cliks
                    </h1>
                    <p style={{ color: '#64748B', fontSize: '0.816rem', margin: 0, fontWeight: '500' }}>
                        Smart finance management, automated ledger, and compliance suite.
                    </p>
                </div>

                {/* Referral Applied Notification Badge */}
                {referralCode && (
                    <div style={{
                        background: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
                        border: '1px solid #A7F3D0',
                        borderRadius: '16px',
                        padding: '0.77rem 0.997rem',
                        marginBottom: '1.359rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.68rem',
                        boxShadow: '0 4px 12px rgba(16,185,129,0.1)'
                    }}>
                        <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '10px',
                            background: '#10B981',
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                        }}>
                            <Gift size={20} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '0.707rem', fontWeight: '850', color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Referral Invite Applied
                            </div>
                            <div style={{ fontSize: '0.793rem', fontWeight: '700', color: '#047857' }}>
                                Code: <strong>{referralCode}</strong> • +200 Welcome Bonus Points
                            </div>
                        </div>
                    </div>
                )}

                {/* Error Banner */}
                {errorMsg && (
                    <div style={{
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        color: '#991B1B',
                        padding: '0.68rem 0.906rem',
                        borderRadius: '12px',
                        fontSize: '0.77rem',
                        fontWeight: '600',
                        marginBottom: '1.133rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.453rem'
                    }}>
                        <AlertCircle size={16} style={{ flexShrink: 0 }} />
                        <span>{errorMsg}</span>
                    </div>
                )}

                {/* Success Banner */}
                {successMsg && (
                    <div style={{
                        background: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        color: '#065F46',
                        padding: '0.68rem 0.906rem',
                        borderRadius: '12px',
                        fontSize: '0.77rem',
                        fontWeight: '700',
                        marginBottom: '1.133rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.453rem'
                    }}>
                        <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                        <span>{successMsg}</span>
                    </div>
                )}

                {/* Registration Form */}
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.906rem' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.725rem', fontWeight: '750', color: '#334155', marginBottom: '0.363rem' }}>
                            Full Name *
                        </label>
                        <div style={{ position: 'relative' }}>
                            <User size={18} style={{ position: 'absolute', left: '0.906rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="text"
                                required
                                placeholder="e.g. Rajesh Kumar"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.725rem 0.906rem 0.725rem 2.492rem',
                                    borderRadius: '14px',
                                    border: '1.5px solid #E2E8F0',
                                    fontSize: '0.816rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.725rem', fontWeight: '750', color: '#334155', marginBottom: '0.363rem' }}>
                            Work Email *
                        </label>
                        <div style={{ position: 'relative' }}>
                            <Mail size={18} style={{ position: 'absolute', left: '0.906rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="email"
                                required
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.725rem 0.906rem 0.725rem 2.492rem',
                                    borderRadius: '14px',
                                    border: '1.5px solid #E2E8F0',
                                    fontSize: '0.816rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', fontSize: '0.725rem', fontWeight: '750', color: '#334155', marginBottom: '0.363rem' }}>
                            Password *
                        </label>
                        <div style={{ position: 'relative' }}>
                            <Lock size={18} style={{ position: 'absolute', left: '0.906rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type={showPassword ? 'text' : 'password'}
                                required
                                placeholder="Create a password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.725rem 2.492rem 0.725rem 2.492rem',
                                    borderRadius: '14px',
                                    border: '1.5px solid #E2E8F0',
                                    fontSize: '0.816rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                style={{
                                    position: 'absolute',
                                    right: '0.906rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#94A3B8'
                                }}
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="registration-business-name" style={{ display: 'block', fontSize: '0.725rem', fontWeight: '750', color: '#334155', marginBottom: '0.363rem' }}>
                            Business Name (optional)
                        </label>
                        <div style={{ position: 'relative' }}>
                            <Building2 size={18} style={{ position: 'absolute', left: '0.906rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input
                                id="registration-business-name"
                                type="text"
                                autoComplete="organization"
                                value={companyName}
                                onChange={(e) => setCompanyName(e.target.value)}
                                style={{ width: '100%', padding: '0.725rem 0.906rem 0.725rem 2.492rem', borderRadius: '14px', border: '1.5px solid #E2E8F0', fontSize: '0.816rem', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.363rem' }}>
                            <label style={{ fontSize: '0.725rem', fontWeight: '750', color: '#334155' }}>
                                Referral Code
                            </label>
                            <span style={{ fontSize: '0.652rem', fontWeight: '800', color: '#059669', background: '#ECFDF5', padding: '0.136rem 0.453rem', borderRadius: '6px' }}>
                                +200 Welcome Pts
                            </span>
                        </div>
                        <div style={{ position: 'relative' }}>
                            <Gift size={18} style={{ position: 'absolute', left: '0.906rem', top: '50%', transform: 'translateY(-50%)', color: referralCode ? '#059669' : '#94A3B8' }} />
                            <input 
                                type="text"
                                placeholder="CLIKS-BIZ-XXXXX"
                                value={referralCode}
                                onChange={(e) => {
                                    const val = e.target.value.toUpperCase();
                                    setReferralCode(val);
                                    if (val) localStorage.setItem('cliks_referral_code', val);
                                }}
                                style={{
                                    width: '100%',
                                    padding: '0.725rem 0.906rem 0.725rem 2.492rem',
                                    borderRadius: '14px',
                                    border: referralCode ? '1.5px solid #10B981' : '1.5px solid #E2E8F0',
                                    background: referralCode ? '#F0FDF4' : '#FFFFFF',
                                    fontWeight: '800',
                                    color: referralCode ? '#065F46' : '#1E293B',
                                    fontSize: '0.816rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        style={{
                            marginTop: '0.453rem',
                            padding: '0.861rem 1.359rem',
                            borderRadius: '14px',
                            border: 'none',
                            background: 'linear-gradient(135deg, #064E3B 0%, #1B6B3A 100%)',
                            color: '#FFFFFF',
                            fontWeight: '800',
                            fontSize: '0.861rem',
                            cursor: isSubmitting ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.453rem',
                            boxShadow: '0 10px 25px -5px rgba(6, 78, 59, 0.3)',
                            opacity: isSubmitting ? 0.7 : 1
                        }}
                    >
                        {isSubmitting ? 'Creating Account...' : (
                            <>
                                Create Account <ArrowRight size={18} />
                            </>
                        )}
                    </button>
                </form>

                {/* SSO Alternative */}
                <div style={{ marginTop: '1.359rem', textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', margin: '0.906rem 0' }}>
                        <div style={{ flex: 1, height: '1px', background: '#E2E8F0' }} />
                        <span style={{ fontSize: '0.68rem', fontWeight: '750', color: '#94A3B8', textTransform: 'uppercase' }}>OR</span>
                        <div style={{ flex: 1, height: '1px', background: '#E2E8F0' }} />
                    </div>

                    <button
                        type="button"
                        onClick={handleSsoSignup}
                        style={{
                            width: '100%',
                            padding: '0.77rem 1.133rem',
                            borderRadius: '14px',
                            border: '1px solid #CBD5E1',
                            background: '#FFFFFF',
                            color: '#334155',
                            fontWeight: '750',
                            fontSize: '0.816rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.544rem'
                        }}
                    >
                        <ShieldCheck size={18} color="#1B6B3A" /> Continue with BNX Single Sign-On
                    </button>
                </div>

                <div style={{ marginTop: '1.586rem', textAlign: 'center', fontSize: '0.77rem', color: '#64748B', fontWeight: '600' }}>
                    Already have an account?{' '}
                    <Link to="/" style={{ color: '#1B6B3A', fontWeight: '800', textDecoration: 'none' }}>
                        Sign In
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default Join;
