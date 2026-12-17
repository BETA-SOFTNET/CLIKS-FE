import React from 'react';
import { Lock, ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isFeatureAllowed } from '../utils/subscriptionUtils';

export default function FeatureGate({ feature, requiredPlanName = 'Book Plus', children }) {
    const navigate = useNavigate();
    const { user } = useAuth();
    const activePlan = user?.active_subscriptions?.personal?.plan || user?.active_subscriptions?.business?.plan || user?.tier || 'Essential Free';

    if (isFeatureAllowed(activePlan, feature)) {
        return children;
    }

    return (
        <div style={{ padding: '3rem 1.5rem', maxWidth: '560px', margin: '3rem auto', textAlign: 'center', background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.06)' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: '#FEF2F2', color: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem auto' }}>
                <Lock size={26} />
            </div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.5rem 0' }}>
                Upgrade to {requiredPlanName}
            </h2>
            <p style={{ fontSize: '0.9rem', color: '#64748B', margin: '0 0 1.5rem 0', lineHeight: 1.6 }}>
                This feature is not included in your current <strong>{activePlan}</strong> plan. Upgrade to <strong>{requiredPlanName}</strong> or higher to unlock full access.
            </p>
            <button
                type="button"
                onClick={() => navigate('/subscription')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.75rem 1.5rem', borderRadius: '12px', border: 'none', background: '#1B6B3A', color: 'white', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer' }}
            >
                View Plans &amp; Upgrade <ArrowUpRight size={16} />
            </button>
        </div>
    );
}
