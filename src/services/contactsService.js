import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Contacts Service
 */
export const contactsService = {
    getContacts: async () => unwrapApiData(await apiClient.get('/contacts')),
    createContact: async (data) => unwrapApiData(await apiClient.post('/contacts', data)),
    updateContact: async (id, data) => unwrapApiData(await apiClient.put(`/contacts/${id}`, data)),
    deleteContact: async (id) => unwrapApiData(await apiClient.delete(`/contacts/${id}`)),
};

export default contactsService;
