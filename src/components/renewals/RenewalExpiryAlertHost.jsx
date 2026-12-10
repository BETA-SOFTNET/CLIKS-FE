import React, { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context';
import { renewalService } from '../../services/renewalService';
import { buildActiveRenewalAlerts } from '../../lib/renewalUtils';
import RenewalAlertsBanner from './RenewalAlertsBanner';
import '../../pages/renewals.css';

export default function RenewalExpiryAlertHost() {
    const { user } = useAuth();
    const uid = user?.id || user?._id || 'guest';
    const location = useLocation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const isOnRenewalsPage = location.pathname.startsWith('/books/renewals') || location.pathname === '/renewals';

    const { data: renewals = [] } = useQuery({
        queryKey: ['renewals', uid],
        queryFn: () => renewalService.getRenewals(uid),
        enabled: !!user && !isOnRenewalsPage,
        staleTime: 60_000,
    });

    const { data: dismissedKeys = [] } = useQuery({
        queryKey: ['renewals-dismissed', uid],
        queryFn: () => renewalService.getDismissedAlerts(uid),
        enabled: !!user && !isOnRenewalsPage,
        staleTime: 60_000,
    });

    useEffect(() => {
        const refresh = () => {
            queryClient.invalidateQueries({ queryKey: ['renewals', uid] });
            queryClient.invalidateQueries({ queryKey: ['renewals-dismissed', uid] });
        };
        window.addEventListener('renewals-updated', refresh);
        return () => window.removeEventListener('renewals-updated', refresh);
    }, [queryClient, uid]);

    const dismissMutation = useMutation({
        mutationFn: (alertKey) => renewalService.dismissAlert(alertKey, uid),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['renewals-dismissed', uid] });
        },
    });

    const activeAlerts = useMemo(
        () => buildActiveRenewalAlerts(renewals, dismissedKeys),
        [renewals, dismissedKeys]
    );

    if (!user || isOnRenewalsPage || activeAlerts.length === 0) {
        return null;
    }

    return (
        <div className="renewal-global-alert-wrap">
            <RenewalAlertsBanner
                alerts={activeAlerts}
                compact
                onDismissAlert={(key) => dismissMutation.mutate(key)}
                onOpenRenewal={() => navigate('/books/renewals')}
                onNavigateAll={() => navigate('/books/renewals')}
            />
        </div>
    );
}
