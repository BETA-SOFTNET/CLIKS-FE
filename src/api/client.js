/**
 * API Client
 * 
 * Centralized HTTP client for all API requests.
 * Provides consistent error handling, headers, and base URL configuration.
 */

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

import { config, getRegionalBaseUrl, getActiveRegionFromCookie } from '../lib/config';

let lastLoggedApiBase = null;

const DEFAULT_HEADERS = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
};

const DEFAULT_TIMEOUT = config.api.timeout;

// ---------------------------------------------------------------------------
// Error Handling
// ---------------------------------------------------------------------------

import { ApiError, normalizeError } from './errors';

// ---------------------------------------------------------------------------
// Request Builder
// ---------------------------------------------------------------------------

/**
 * Build the full URL for an API request.
 */
export function buildUrl(endpoint, params = null) {
    let baseUrl = getRegionalBaseUrl();
    if (!baseUrl) {
        if (import.meta.env.DEV && typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
            baseUrl = 'http://localhost:3000/api/v1';
        } else if (typeof window !== 'undefined') {
            baseUrl = `${window.location.origin}/api/v1`;
        } else {
            throw new Error('An API base URL is required outside the browser.');
        }
    }
    
    // Ensure base URL includes /api/v1
    if (!baseUrl.includes('/api/v1')) {
        baseUrl = baseUrl.endsWith('/') ? `${baseUrl}api/v1` : `${baseUrl}/api/v1`;
    }
    
    // Final slash for URL constructor
    baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

    if (lastLoggedApiBase !== baseUrl && typeof console !== 'undefined') {
        lastLoggedApiBase = baseUrl;
        const activeRegion = getActiveRegionFromCookie();
        const source = config.api.regionMap[activeRegion]
            ? `VITE_REGION_API_MAP (${activeRegion})`
            : 'VITE_API_BASE_URL';
        console.info(`[API Config] Active API Base URL: ${baseUrl.replace(/\/+$/, '')} | Source: ${source}`);
    }

    // Remove leading slash from endpoint if present. 
    // If endpoint has a leading slash, new URL(endpoint, baseUrl) resets to the root of the domain.
    const path = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
    const url = new URL(path, baseUrl);

    if (params) {
        // Detect and ignore React Query context objects
        const isReactQueryContext = params.queryKey && (params.signal instanceof AbortSignal || params.meta);
        
        if (!isReactQueryContext) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== null) {
                    url.searchParams.append(key, String(value));
                }
            });
        }
    }

    return url.toString();
}

/**
 * Build headers for a request.
 * Merges default headers with custom headers and injects Auth token if present.
 */
function buildHeaders(customHeaders = {}) {
    const headers = {
        ...DEFAULT_HEADERS,
        ...customHeaders,
    };

    // Inject token from localStorage
    const token = localStorage.getItem('books_auth_token') || localStorage.getItem('bnx_auth_token');
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
}

// ---------------------------------------------------------------------------
// Core Request Function
// ---------------------------------------------------------------------------

let unauthorizedDispatchTimer = null;

/**
 * Execute an API request.
 * 
 * @param {string} endpoint - API endpoint (e.g., '/users/123')
 * @param {Object} options - Request options
 * @param {string} options.method - HTTP method (GET, POST, PUT, DELETE, PATCH)
 * @param {Object} options.body - Request body (will be JSON stringified)
 * @param {Object} options.headers - Custom headers
 * @param {Object} options.params - URL query parameters
 * @param {number} options.timeout - Request timeout in milliseconds
 * @param {'blob'} options.responseType - Return the response body as a Blob when requested
 * @param {AbortSignal} options.signal - AbortController signal for cancellation
 * @returns {Promise<any>} - Parsed response data
 * @throws {ApiError} - Normalized error
 */
async function request(endpoint, options = {}) {
    const {
        method = 'GET',
        body = null,
        headers = {},
        params = null,
        timeout = DEFAULT_TIMEOUT,
        signal = null,
        responseType = null,
    } = options;

    const url = buildUrl(endpoint, params);
    const requestHeaders = buildHeaders(headers);
    const authHeaderVal = requestHeaders['Authorization'] || requestHeaders['authorization'] || '';
    const sentToken = authHeaderVal.startsWith('Bearer ') ? authHeaderVal.slice(7).trim() : null;

    // Setup timeout via AbortController
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    // Merge external signal with timeout signal
    const combinedSignal = signal
        ? AbortSignal.any([signal, controller.signal])
        : controller.signal;

    const fetchOptions = {
        method,
        headers: requestHeaders,
        signal: combinedSignal,
        credentials: 'same-origin', // Include cookies for same-origin requests
    };

    // Let the browser set the multipart boundary for file uploads.
    if (body && method !== 'GET') {
        if (typeof FormData !== 'undefined' && body instanceof FormData) {
            for (const key of Object.keys(requestHeaders)) {
                if (key.toLowerCase() === 'content-type') delete requestHeaders[key];
            }
            fetchOptions.body = body;
        } else {
            fetchOptions.body = JSON.stringify(body);
        }
    }

    let response;

    try {
        response = await fetch(url, fetchOptions);
    } catch (error) {
        clearTimeout(timeoutId);
        throw await normalizeError(error);
    }
    clearTimeout(timeoutId);

    // Handle error responses (304 is technically not 'ok' but is a success for caching)
    if (!response.ok && response.status !== 304) {
        if (response.status === 401 && typeof window !== 'undefined') {
            const isSilentEndpoint = endpoint.includes('/presence/') || 
                                     endpoint.includes('/logout') || 
                                     endpoint.includes('/auth/login') ||
                                     endpoint.includes('/auth/sso') ||
                                     endpoint.includes('/auth/register');
            const activeToken = localStorage.getItem('books_auth_token');
            const isCurrentSessionToken = Boolean(sentToken && activeToken && sentToken === activeToken);
            if (!isSilentEndpoint && isCurrentSessionToken && !unauthorizedDispatchTimer) {
                unauthorizedDispatchTimer = setTimeout(() => {
                    unauthorizedDispatchTimer = null;
                }, 2000);
                window.dispatchEvent(new CustomEvent('auth:unauthorized', { detail: { status: 401, endpoint } }));
            }
        }
        throw await normalizeError(null, response);
    }

    // Handle empty responses (204 No Content)
    if (response.status === 204) {
        return null;
    }

    // Parse JSON response
    try {
        if (responseType === 'blob') return await response.blob();
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            return await response.json();
        }
        return await response.text();
    } catch {
        throw new ApiError(
            'Failed to parse server response',
            response.status,
            'PARSE_ERROR'
        );
    }
}

// ---------------------------------------------------------------------------
// HTTP Method Shortcuts
// ---------------------------------------------------------------------------

/**
 * API Client instance with convenient HTTP method shortcuts.
 */
export const apiClient = {
    /**
     * GET request
     * @param {string} endpoint
     * @param {Object} options - { params, headers, timeout, signal }
     */
    get: (endpoint, options = {}) =>
        request(endpoint, { ...options, method: 'GET' }),

    /**
     * POST request
     * @param {string} endpoint
     * @param {Object} body - Request body
     * @param {Object} options - { headers, timeout, signal }
     */
    post: (endpoint, body = null, options = {}) =>
        request(endpoint, { ...options, method: 'POST', body }),

    /**
     * PUT request
     * @param {string} endpoint
     * @param {Object} body - Request body
     * @param {Object} options - { headers, timeout, signal }
     */
    put: (endpoint, body = null, options = {}) =>
        request(endpoint, { ...options, method: 'PUT', body }),

    /**
     * PATCH request
     * @param {string} endpoint
     * @param {Object} body - Request body
     * @param {Object} options - { headers, timeout, signal }
     */
    patch: (endpoint, body = null, options = {}) =>
        request(endpoint, { ...options, method: 'PATCH', body }),

    /**
     * DELETE request
     * @param {string} endpoint
     * @param {Object} options - { params, headers, timeout, signal }
     */
    delete: (endpoint, options = {}) =>
        request(endpoint, { ...options, method: 'DELETE' }),
};

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export default apiClient;
