/**
 * Safely unwrap standard backend API envelopes ({ success, data, meta })
 * without assuming Axios-style nested wrappers or masking null/error responses.
 */
export function unwrapApiData(res) {
    if (res == null || typeof res !== 'object' || Array.isArray(res)) {
        return res;
    }
    if (typeof Blob !== 'undefined' && res instanceof Blob) {
        return res;
    }
    if (Object.hasOwn(res, 'data')) {
        const inner = res.data;
        if (
            inner &&
            typeof inner === 'object' &&
            !Array.isArray(inner) &&
            Object.hasOwn(inner, 'data') &&
            inner.success !== undefined
        ) {
            return inner.data;
        }
        return inner;
    }
    return res;
}

export function confirmApiResponse(response) {
    const failed = [response, response?.data].find(value => value?.success === false);
    if (failed) throw new Error(failed.message || 'The server rejected the update.');
    return response;
}

export function unwrapApiUpdate(response) {
    return unwrapApiData(confirmApiResponse(response));
}
