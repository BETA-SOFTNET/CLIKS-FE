import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context';
import { useRegion } from '../context/RegionContext';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingHero from '../components/landing/LandingHero';
import ProductCardsSection from '../components/landing/ProductCardsSection';
import FeatureSections from '../components/landing/FeatureSections';
import LandingFooter from '../components/landing/LandingFooter';

const Landing = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { isAuthenticated } = useAuth();
    const { buildOAuthState, regionSlug, geoResolved, syncDisplayCountryFromSlug } = useRegion();
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        if (isAuthenticated) {
            navigate('/books/dashboard', { replace: true });
            return;
        }
        const urlParams = new URLSearchParams(location.search);
        if (!urlParams.get('code') && geoResolved) {
            if (location.pathname === '/' && regionSlug) {
                navigate(`/${regionSlug}${location.search}`, { replace: true });
            } else if (location.pathname !== '/') {
                syncDisplayCountryFromSlug(location.pathname);
            }
        }
    }, [isAuthenticated, navigate, location.pathname, location.search, geoResolved, regionSlug, syncDisplayCountryFromSlug]);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 36);
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const refCode = urlParams.get('ref') || urlParams.get('referral');
        if (refCode && refCode.trim()) {
            const clean = refCode.trim().toUpperCase();
            localStorage.setItem('cliks_referral_code', clean);
            sessionStorage.setItem('cliks_pending_ref', clean);
        }
    }, []);

    const handleLogin = (e) => {
        if (e) e.preventDefault();
        const urlParams = new URLSearchParams(window.location.search);
        const refCode =
            urlParams.get('ref') || urlParams.get('referral') || localStorage.getItem('cliks_referral_code');
        if (refCode && refCode.trim()) {
            const clean = refCode.trim().toUpperCase();
            localStorage.setItem('cliks_referral_code', clean);
            sessionStorage.setItem('cliks_pending_ref', clean);
        }
        const CLIENT_ID = 'cliks-app';
        const redirectUri = encodeURIComponent(window.location.origin + '/auth');
        const BNX_AUTH_URL = 'https://www.b2auth.com';
        const state = encodeURIComponent(buildOAuthState('cliks-auth-state'));
        window.location.href = `${BNX_AUTH_URL}/?client_id=${CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}`;
    };

    const scrollToSection = (sectionId) => {
        const el = document.getElementById(sectionId);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    return (
        <div
            className="min-h-screen bg-white text-slate-900 overflow-x-clip relative"
            style={{ fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif" }}
        >
            {/* Section 1: Sticky Split Navigation + BETA Ecosystem & Modules Mega Menu */}
            <LandingNavbar
                scrolled={scrolled}
                onLogin={handleLogin}
                scrollToSection={scrollToSection}
            />

            <main>
                {/* Section 2: Hero + Parallax Personal Finance Dashboard Mockup */}
                <LandingHero onLogin={handleLogin} scrollToSection={scrollToSection} />

                {/* Section 3: 10-Step Scroll-Driven Line-Art Module Stepper */}
                <ProductCardsSection scrollToSection={scrollToSection} />

                {/* Sections 4–11: CardDeal, Sticky Split Showcases, Connected Ecosystem, Plans & Benefits */}
                <FeatureSections
                    onLogin={handleLogin}
                    onNavigatePricing={() => navigate('/subscription')}
                />
            </main>

            {/* Sections 12–13: Final CTA & Footer */}
            <LandingFooter onLogin={handleLogin} scrollToSection={scrollToSection} />
        </div>
    );
};

export default Landing;
