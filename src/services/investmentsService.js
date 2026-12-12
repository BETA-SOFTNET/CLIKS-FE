import { apiClient } from '../api/client';
import { unwrapApiData, confirmApiResponse } from '../lib/apiResponse';

/**
 * Investments Service
 */
export const investmentsService = {
    getInvestments: async (params = {}) => {
        return unwrapApiData(confirmApiResponse(await apiClient.get('/investments', { params })));
    },
    createInvestment: async (data) => {
        return unwrapApiData(await apiClient.post('/investments', data));
    },
    updateInvestment: async (id, data) => {
        return unwrapApiData(await apiClient.put(`/investments/${id}`, data));
    },
    deleteInvestment: async (id) => {
        return unwrapApiData(await apiClient.delete(`/investments/${id}`));
    }
};

export default investmentsService;
