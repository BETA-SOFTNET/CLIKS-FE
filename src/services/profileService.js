import { apiClient } from '../api/client';
import { unwrapApiUpdate } from '../lib/apiResponse';

import { normalizeAccountProfile } from '../lib/accountProfile';

/**
 * Profile Service
 */
export const profileService = {
    getProfile: async ({ signal } = {}) => {
        const profile = normalizeAccountProfile(await apiClient.get('/profile', { signal }));
        if (!profile) throw new Error('The server did not return a profile.');
        return profile;
    },
    updateProfile: async (data) => {
        return unwrapApiUpdate(await apiClient.patch('/profile', data));
    },
    changePassword: async (data) => {
        return unwrapApiUpdate(await apiClient.post('/profile/change-password', data));
    },
};

export default profileService;
