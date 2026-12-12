import { confirmApiResponse } from '../lib/apiResponse';
import { apiClient } from '../api/client';

/**
 * Home Service
 */
export const homeService = {
    getHomeStats: async () => {
        const res = confirmApiResponse(await apiClient.get('/home'));
        return res?.data ?? res;
    },
    getBooksDashboardData: async () => {
        const res = await apiClient.get('/home/books');
        return res?.data ?? res;
    },
    getWidgets: async () => {
        const res = await apiClient.get('/home/widgets');
        return res?.data ?? res;
    },
    updateWidgets: async (widgets) => {
        const res = await apiClient.post('/home/widgets', { widgets });
        return res?.data ?? res;
    }
};

export default homeService;
