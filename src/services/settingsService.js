import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Settings Service
 * (Mapped to profile endpoints)
 */
export const settingsService = {
    getSettings: async () => unwrapApiData(await apiClient.get('/profile')),
    updateSettings: async (data) => unwrapApiData(await apiClient.patch('/profile', data)),
};

export default settingsService;
