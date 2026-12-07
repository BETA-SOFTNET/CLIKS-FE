import { apiClient } from '../api/client';
import { renewalPrototypeStorage } from './renewalPrototypeStorage';

/**
 * Renewal Tracker Service Layer.
 *
 * Planned Backend API Contract (currently disabled until backend endpoints are deployed):
 * - GET    /api/v1/renewals
 * - POST   /api/v1/renewals
 * - PATCH  /api/v1/renewals/:id
 * - DELETE /api/v1/renewals/:id
 * - POST   /api/v1/renewals/:id/mark-renewed
 * - GET    /api/v1/renewals/:id/history
 * - POST   /api/v1/renewals/alerts/dismiss
 *
 * When VITE_ENABLE_RENEWALS_API !== 'true', all calls delegate cleanly to
 * the isolated prototype storage adapter without issuing unsupported requests.
 */

const isBackendRenewalsEnabled = () =>
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_ENABLE_RENEWALS_API === 'true';

const notifyRenewalsChanged = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('renewals-updated'));
    }
};

export const renewalService = {
    isPrototypeMode: () => !isBackendRenewalsEnabled(),

    async getRenewals(uid) {
        if (isBackendRenewalsEnabled()) {
            const res = await apiClient.get('/renewals');
            return Array.isArray(res) ? res : (res?.data || res?.renewals || []);
        }
        return renewalPrototypeStorage.list(uid);
    },

    async createRenewal(data, uid) {
        if (isBackendRenewalsEnabled()) {
            const res = await apiClient.post('/renewals', data);
            notifyRenewalsChanged();
            return res?.data || res;
        }
        const created = renewalPrototypeStorage.create(data, uid);
        notifyRenewalsChanged();
        return created;
    },

    async updateRenewal(id, data, uid) {
        if (isBackendRenewalsEnabled()) {
            const res = await apiClient.patch(`/renewals/${id}`, data);
            notifyRenewalsChanged();
            return res?.data || res;
        }
        const updated = renewalPrototypeStorage.update(id, data, uid);
        notifyRenewalsChanged();
        return updated;
    },

    async deleteRenewal(id, uid) {
        if (isBackendRenewalsEnabled()) {
            const res = await apiClient.delete(`/renewals/${id}`);
            notifyRenewalsChanged();
            return res?.data || res;
        }
        const result = renewalPrototypeStorage.remove(id, uid);
        notifyRenewalsChanged();
        return result;
    },

    async markAsRenewed(id, payload, uid) {
        if (isBackendRenewalsEnabled()) {
            const res = await apiClient.post(`/renewals/${id}/mark-renewed`, payload);
            notifyRenewalsChanged();
            return res?.data || res;
        }
        const updated = renewalPrototypeStorage.markRenewed(id, payload, uid);
        notifyRenewalsChanged();
        return updated;
    },

    async getDismissedAlerts(uid) {
        if (isBackendRenewalsEnabled()) {
            const res = await apiClient.get('/renewals/alerts/dismissed');
            return Array.isArray(res) ? res : (res?.data || []);
        }
        return renewalPrototypeStorage.getDismissedAlerts(uid);
    },

    async dismissAlert(alertKey, uid) {
        if (isBackendRenewalsEnabled()) {
            await apiClient.post('/renewals/alerts/dismiss', { alert_key: alertKey });
            notifyRenewalsChanged();
            return;
        }
        const next = renewalPrototypeStorage.dismissAlert(alertKey, uid);
        notifyRenewalsChanged();
        return next;
    },
};

export default renewalService;
