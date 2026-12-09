import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Budgets Service
 */
export const budgetsService = {
    getBudgets: async () => {
        return unwrapApiData(await apiClient.get('/budgets'));
    },
    createBudget: async (data) => {
        return unwrapApiData(await apiClient.post('/budgets', data));
    },
    updateBudget: async (id, data) => {
        return unwrapApiData(await apiClient.put(`/budgets/${id}`, data));
    },
    deleteBudget: async (id) => {
        return unwrapApiData(await apiClient.delete(`/budgets/${id}`));
    }
};

export default budgetsService;
