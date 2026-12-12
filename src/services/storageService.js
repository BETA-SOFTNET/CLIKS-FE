import { apiClient } from '../api/client';
import { unwrapApiUpdate } from '../lib/apiResponse';

export const STORAGE_CHANGED_EVENT = 'cliks:storage-changed';

export async function withStorageRefresh(request) {
    const token = localStorage.getItem('books_auth_token');
    const data = unwrapApiUpdate(await request());
    if (token && localStorage.getItem('books_auth_token') === token) {
        window.dispatchEvent(new Event(STORAGE_CHANGED_EVENT));
    }
    return data;
}

function requireIndividualSession() {
    if (!localStorage.getItem('books_auth_token')) throw new Error('Sign in to access Individual storage.');
}

export const storageService = {
    getStorageUsage: async (signal) => {
        requireIndividualSession();
        return unwrapApiUpdate(await apiClient.get('/storage', { signal }));
    },
    uploadFile: async (file, module) => {
        requireIndividualSession();
        const form = new FormData();
        if (file instanceof FormData) {
            for (const [key, value] of file) {
                if (key !== 'userEmail') form.append(key, value);
            }
        } else if (file instanceof Blob) {
            form.append('file', file);
            if (module) form.append('module', module);
        } else {
            throw new Error('Choose a file to upload.');
        }
        return withStorageRefresh(() => apiClient.post('/storage/upload', form));
    },
    deleteFile: async (id) => {
        requireIndividualSession();
        return withStorageRefresh(() => apiClient.delete(`/storage/files/${encodeURIComponent(id)}`));
    },
};

export default storageService;
