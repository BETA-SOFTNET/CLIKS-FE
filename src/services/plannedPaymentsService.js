import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Planned Payments Service
 */
export const plannedPaymentsService = {
    getPlannedPayments: async () => {
        return unwrapApiData(await apiClient.get('/planned-payments'));
    },
    createPlannedPayment: async (data) => {
        return unwrapApiData(await apiClient.post('/planned-payments', data));
    },
    updatePlannedPayment: async (id, data) => {
        return unwrapApiData(await apiClient.put(`/planned-payments/${id}`, data));
    },
    deletePlannedPayment: async (id) => {
        return unwrapApiData(await apiClient.delete(`/planned-payments/${id}`));
    },

    // Extended wrappers matching the business app payment planner service structure
    getPayments: async (params) => unwrapApiData(await apiClient.get('/planned-payments', { params })),
    getPayment: async (id) => unwrapApiData(await apiClient.get(`/planned-payments/${id}`)),
    createPayment: async (data) => unwrapApiData(await apiClient.post('/planned-payments', data)),
    updatePayment: async (id, data) => unwrapApiData(await apiClient.patch(`/planned-payments/${id}`, data)),
    markAsPaid: async (id) => unwrapApiData(await apiClient.patch(`/planned-payments/${id}/mark-paid`)),
    deletePayment: async (id) => unwrapApiData(await apiClient.delete(`/planned-payments/${id}`)),
};

export default plannedPaymentsService;
