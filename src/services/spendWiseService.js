import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * SpendWise Product Ownership & Actual Expense Tracking Service
 */
export const spendWiseService = {
    getProducts: async () => unwrapApiData(await apiClient.get('/spendwise/products')),
    getProductById: async (id) => unwrapApiData(await apiClient.get(`/spendwise/products/${id}`)),
    createProduct: async (data) => unwrapApiData(await apiClient.post('/spendwise/products', data)),
    updateProduct: async (id, data) => unwrapApiData(await apiClient.put(`/spendwise/products/${id}`, data)),
    deleteProduct: async (id) => unwrapApiData(await apiClient.delete(`/spendwise/products/${id}`)),

    createCost: async (productId, data) =>
        unwrapApiData(await apiClient.post(`/spendwise/products/${productId}/costs`, data)),
    updateCost: async (productId, costId, data) =>
        unwrapApiData(await apiClient.put(`/spendwise/products/${productId}/costs/${costId}`, data)),
    deleteCost: async (productId, costId) =>
        unwrapApiData(await apiClient.delete(`/spendwise/products/${productId}/costs/${costId}`)),
};

export default spendWiseService;
