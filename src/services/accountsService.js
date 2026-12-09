import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Accounts Service
 */
export const accountsService = {
    /**
     * Get all accounts
     */
    getAccounts: async () => {
        return unwrapApiData(await apiClient.get('/accounts'));
    },

    /**
     * Get account details by ID
     */
    getAccountById: async (id) => {
        return unwrapApiData(await apiClient.get(`/accounts/${id}`));
    },

    /**
     * Create a new account
     */
    createAccount: async (accountData) => {
        return unwrapApiData(await apiClient.post('/accounts', accountData));
    },

    /**
     * Update an account
     */
    updateAccount: async (id, accountData) => {
        return unwrapApiData(await apiClient.put(`/accounts/${id}`, accountData));
    },

    /**
     * Delete an account
     */
    deleteAccount: async (id) => {
        return unwrapApiData(await apiClient.delete(`/accounts/${id}`));
    }
};

export default accountsService;
