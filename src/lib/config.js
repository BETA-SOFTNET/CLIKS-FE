/**
 * Application Configuration
 * Centralizes environment variable access and validation.
 */

export const config = {
    api: {
        baseUrl: import.meta.env.VITE_API_BASE_URL || '', // An empty value uses the frontend origin.
        timeout: 30000,
    },
    features: {
        devTools: import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_TOOLS === 'true',
    },
    env: {
        isDev: import.meta.env.DEV,
        isProd: import.meta.env.PROD,
        mode: import.meta.env.MODE,
    }
};
