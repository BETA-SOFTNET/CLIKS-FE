import { apiClient } from '../api/client';
import { unwrapApiData, unwrapApiUpdate } from '../lib/apiResponse';

/**
 * Settings Service
 * (Mapped to profile endpoints)
 */
export const settingsService = {
    getSettings: async () => unwrapApiData(await apiClient.get('/profile')),
    updateSettings: async (data) => unwrapApiUpdate(await apiClient.patch('/profile', data)),
};

export default settingsService;
