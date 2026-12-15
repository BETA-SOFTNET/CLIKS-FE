import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { load } from '@cashfreepayments/cashfree-js';
import { apiClient } from '../api/client';
import { caService } from '../services';
import { profileService } from '../services/profileService';
import { getBooksSubscriptionDetails } from '../utils/subscriptionUtils';
import { useAuth } from '../context';
import { matchIndividualPlan } from '../config/individualSubscription';

export function useSubscriptionCheckout() {
    const { user } = useAuth();
    const currency = { code: 'INR' };
    const { data: profileRes, refetch, isLoading } = useQuery({
        queryKey: ['profile', user?.id ?? user?.email],
        queryFn: () => profileService.getProfile(),
        retry: false
    });
    const effectiveUser = profileRes?.data || profileRes || user;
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
    const expiry = businessSub?.expiryDate || businessSub?.valid_until || effectiveUser?.subscription_expiry;
    const expired = expiry && new Date(expiry).getTime() <= Date.now();
    const inactive = /^(expired|inactive|cancelled|canceled|pending)$/i.test(businessSub?.status);
    const activePlan = booksSub.isActive && !expired && !inactive ? booksSub.planName : null;
    const individualPlan = matchIndividualPlan(activePlan);
    const selectedTier = individualPlan?.name ?? activePlan;
    const activeFinProPlan = initialFinProPlan;

    const [isProcessing, setIsProcessing] = useState(false);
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

    const handleUpgrade = async (tier, categoryKey, teamMemberCount = 3) => {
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
            const amount = (tier.priceMonthly ?? tier.priceAnnually)
                + extraTeamMembers * (tier.additionalMemberMonthlyPrice || 0);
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
            if (result?.error) {
                alert("Gateway Interrupted: " + (result.error.message || 'Checkout was interrupted.'));
                return;
            }
            setPendingCheckout(pending);
            await refetch();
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

    return {
        user,
        effectiveUser,
        selectedTier,
        activeFinProPlan,
        parsedSubs,
        isProcessing,
        showIcaiGuardModal,
        setShowIcaiGuardModal,
        awaitingVerification,
        checkoutDisabled,
        getActiveModulePlan,
        handleUpgrade,
        refetch,
    };
}
