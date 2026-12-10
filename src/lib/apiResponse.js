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
