import { apiClient } from '../api/client';
import { profileService } from './profileService';

/**
 * Authentication Service
 */
export const authService = {
    register: (payload) => apiClient.post('/auth/register', payload),

    /**
     * SSO Login using BNX Token
     */
    ssoLogin: async (bnxToken, code = null) => {
        return apiClient.post('/auth/sso', {
            bnxToken,
            code,
            clientId: 'cliks-app',
            appType: 'PERSONAL',
        });
    },

    /**
     * Get current user profile
     */
    getProfile: profileService.getProfile
};

export default authService;
