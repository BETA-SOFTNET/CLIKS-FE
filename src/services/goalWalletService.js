import { apiClient } from '../api/client';
import { extractFinancialRows } from '../lib/bookEntry';

/**
 * Goal Wallet Service (Personal Purpose Wallet)
 */
export const goalWalletService = {
    getWallets: async (params) => extractFinancialRows(await apiClient.get('/goal-wallets', { params }), 'wallets'),
    getWalletById: async (id) => await apiClient.get(`/goal-wallets/${id}`).then(res => res.data?.data || res.data),
    getWallet: async (id) => await apiClient.get(`/goal-wallets/${id}`).then(res => res.data?.data || res.data),
    createWallet: async (data) => await apiClient.post('/goal-wallets', data).then(res => res?.data?.data ?? res?.data ?? res),
    updateWallet: async (id, data) => {
        const payload = {
            ...data,
            target_amount: Number(data.target_amount ?? data.targetCap ?? 0)
        };
        try {
            return await apiClient.patch(`/goal-wallets/${id}`, payload).then(res => res.data?.data || res.data);
        } catch (e) {
            try {
                return await apiClient.put(`/goal-wallets/${id}`, payload).then(res => res.data?.data || res.data);
            } catch (err) {
                return await apiClient.put(`/segregation/wallets/${id}`, payload).then(res => res.data?.data || res.data);
            }
        }
    },
    addMoney: async (id, amount) => await apiClient.post(`/goal-wallets/${id}/add-money`, { amount }).then(res => res.data?.data || res.data),
    claimWallet: async (id) => await apiClient.post(`/goal-wallets/${id}/claim`).then(res => res.data?.data || res.data),
    deleteWallet: async (id) => await apiClient.delete(`/goal-wallets/${id}`).then(res => res.data?.data || res.data),
};

export function isWalletClaimed(wallet) {
    const saved = Number(wallet?.current_amount);
    const target = Number(wallet?.target_amount);
    const status = String(wallet?.status ?? '').toLowerCase();
    return Boolean(wallet?.isClaimed || ['completed', 'claimed', 'fully claimed'].includes(status) ||
        (target > 0 && saved >= target));
}

export default goalWalletService;
