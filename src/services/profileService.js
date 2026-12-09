import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Profile Service
 */
export const profileService = {
    getProfile: async () => {
        return unwrapApiData(await apiClient.get('/profile'));
    },
    updateProfile: async (data) => {
        return unwrapApiData(await apiClient.patch('/profile', data));
    },
    changePassword: async (data) => {
        return unwrapApiData(await apiClient.post('/profile/change-password', data));
    },
};

export default profileService;
