import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

export const businessSegregationService = {
    getSegregations: async () => {
        return unwrapApiData(await apiClient.get('/business-segregation'));
    },
    createSegregation: async (data) => {
        return unwrapApiData(await apiClient.post('/business-segregation', data));
    },
    deleteSegregation: async (id) => {
        return unwrapApiData(await apiClient.delete(`/business-segregation/${id}`));
    }
};

export default businessSegregationService;
