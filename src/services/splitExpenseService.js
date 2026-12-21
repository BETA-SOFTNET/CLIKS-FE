import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';
import { withStorageRefresh } from './storageService';

/**
 * Split Expense / Split & Collect Service
 */
export const splitExpenseService = {
    getSplits: async () => await apiClient.get('/split-expenses').then(unwrapApiData),
    getSummary: async () => await apiClient.get('/split-expenses/summary').then(unwrapApiData),
    settleFriend: async (name) => await apiClient.patch('/split-expenses/settle-friend', { name }).then(unwrapApiData),
    getSplitById: async (id) => await apiClient.get(`/split-expenses/${id}`).then(unwrapApiData),
    createSplit: async (data) => await apiClient.post('/split-expenses', data).then(unwrapApiData),
    updateSplit: async (id, data) => await apiClient.patch(`/split-expenses/${id}`, data).then(unwrapApiData),
    updatePairs: async (splitId, pairs) => await apiClient.put(`/split-expenses/${splitId}/pairs`, { pairs }).then(unwrapApiData),
    deleteSplit: async (id) => await apiClient.delete(`/split-expenses/${id}`).then(unwrapApiData),

    // Invitations & Roles
    respondInvite: async (splitId, data) => await apiClient.patch(`/split-expenses/${splitId}/respond-invite`, data).then(unwrapApiData),
    updateMemberRole: async (splitId, data) => await apiClient.patch(`/split-expenses/${splitId}/member-role`, data).then(unwrapApiData),
    inviteMember: async (splitId, data) => await apiClient.post(`/split-expenses/${splitId}/invite`, data).then(unwrapApiData),

    // Participants
    getParticipants: async (splitId) => await apiClient.get(`/split-expenses/${splitId}/participants`).then(unwrapApiData),
    addParticipant: async (splitId, data) => await apiClient.post(`/split-expenses/${splitId}/participants`, data).then(unwrapApiData),
    updateParticipant: async (splitId, participantId, data) => await apiClient.patch(`/split-expenses/${splitId}/participants/${participantId}`, data).then(unwrapApiData),
    deleteParticipant: async (splitId, participantId) => await apiClient.delete(`/split-expenses/${splitId}/participants/${encodeURIComponent(participantId)}`).then(unwrapApiData),
    settleParticipant: async (splitId, participantId) => await apiClient.patch(`/split-expenses/${splitId}/participants/${encodeURIComponent(participantId)}/settle`).then(unwrapApiData),
    
    // Expenses
    addExpense: async (splitId, data) => await apiClient.post(`/split-expenses/${splitId}/expenses`, data).then(unwrapApiData),
    deleteExpense: async (splitId, expenseId) => await apiClient.delete(`/split-expenses/${splitId}/expenses/${expenseId}`).then(unwrapApiData),
    updateExpense: async (splitId, expenseId, data) => await apiClient.patch(`/split-expenses/${splitId}/expenses/${expenseId}`, data).then(unwrapApiData),
    uploadAttachment: async (fileData) => {
        let payload = fileData;
        if (typeof File !== 'undefined' && fileData instanceof File) {
            payload = new FormData();
            payload.append('file', fileData);
        }
        return await withStorageRefresh(() => apiClient.post('/split-expenses/upload', payload));
    },
};

export default splitExpenseService;
