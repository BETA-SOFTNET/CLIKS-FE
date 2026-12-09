import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * People Service
 */
export const peopleService = {
    getPeople: async (params) => await apiClient.get('/people', { params }).then(res => {
        const body = res?.data;
        const data = body?.data ?? body ?? res;
        const meta = body?.meta ?? res?.meta;
        return meta && Array.isArray(data) ? { data, meta } : data;
    }),
    getPersonById: async (id) => await apiClient.get(`/people/${id}`).then(unwrapApiData),
    createPerson: async (data) => await apiClient.post('/people', data).then(unwrapApiData),
    updatePerson: async (id, data) => await apiClient.patch(`/people/${id}`, data).then(unwrapApiData),
    deletePerson: async (id) => await apiClient.delete(`/people/${id}`).then(unwrapApiData),

    // Connection Requests Workflow
    getIncomingRequests: async () => await apiClient.get('/people/requests/incoming').then(unwrapApiData),
    respondToRequest: async (requestId, action) => await apiClient.patch(`/people/requests/${requestId}/respond`, { action }).then(unwrapApiData),

    // Financial Groups Workflow
    getGroups: async () => await apiClient.get('/people/groups').then(unwrapApiData),
    createGroup: async (data) => await apiClient.post('/people/groups', data).then(unwrapApiData),
    getGroupDetails: async (id) => await apiClient.get(`/people/groups/${id}`).then(unwrapApiData),
    updateGroup: async (id, data) => await apiClient.put(`/people/groups/${id}`, data).then(unwrapApiData),
    deleteGroup: async (id) => await apiClient.delete(`/people/groups/${id}`).then(unwrapApiData),
    inviteGroupMember: async (groupId, data) => await apiClient.post(`/people/groups/${groupId}/members`, data).then(unwrapApiData),
    removeGroupMember: async (groupId, memberId) => await apiClient.delete(`/people/groups/${groupId}/members/${memberId}`).then(unwrapApiData),
    getGroupIncomingRequests: async () => await apiClient.get('/people/groups/requests/incoming').then(unwrapApiData),
    respondToGroupRequest: async (membershipId, action) => await apiClient.post(`/people/groups/requests/${membershipId}/respond`, { action }).then(unwrapApiData),
    addGroupTransaction: async (groupId, data) => await apiClient.post(`/people/groups/${groupId}/transactions`, data).then(unwrapApiData),
    deleteGroupTransaction: async (groupId, txId) => await apiClient.delete(`/people/groups/${groupId}/transactions/${txId}`).then(unwrapApiData),
    setMemberPrivateNote: async (groupId, memberId, data) => await apiClient.post(`/people/groups/${groupId}/members/${memberId}/private-note`, data).then(unwrapApiData),
    deleteMemberPrivateNote: async (groupId, memberId) => await apiClient.delete(`/people/groups/${groupId}/members/${memberId}/private-note`).then(unwrapApiData),

    // Global aggregated views
    getAllTransactions: async () => await apiClient.get('/people/transactions').then(unwrapApiData),
    getAllReminders: async () => await apiClient.get('/people/reminders').then(unwrapApiData),
    getAllRecords: async () => await apiClient.get('/people/records').then(unwrapApiData),

    // Nested Transactions
    getTransactions: async (personId) => await apiClient.get(`/people/${personId}/transactions`).then(unwrapApiData),
    createTransaction: async (personId, data) => await apiClient.post(`/people/${personId}/transactions`, data).then(unwrapApiData),
    updateTransaction: async (personId, transactionId, data) => await apiClient.patch(`/people/${personId}/transactions/${transactionId}`, data).then(unwrapApiData),
    deleteTransaction: async (personId, transactionId) => await apiClient.delete(`/people/${personId}/transactions/${transactionId}`).then(unwrapApiData),

    // Nested Reminders & Repayment Alerts
    getReminders: async (personId) => await apiClient.get(`/people/${personId}/reminders`).then(unwrapApiData),
    createReminder: async (personIdOrData, maybeData) => {
        let payload;
        if (typeof personIdOrData === 'object' && personIdOrData !== null) {
            payload = personIdOrData;
        } else {
            payload = { ...maybeData, person_id: personIdOrData, contact_id: personIdOrData };
        }
        return await apiClient.post('/people/reminders', payload).then(unwrapApiData);
    },
    updateReminder: async (personId, reminderId, data) => await apiClient.patch(`/people/${personId}/reminders/${reminderId}`, data).then(unwrapApiData),
    deleteReminder: async (personIdOrId, reminderId) => {
        const targetId = reminderId !== undefined ? reminderId : (typeof personIdOrId === 'object' ? personIdOrId.id : personIdOrId);
        return await apiClient.delete(`/people/reminders/${targetId}`).then(unwrapApiData);
    },

    // Nested Records
    getRecords: async (personId) => await apiClient.get(`/people/${personId}/records`).then(unwrapApiData),
    createRecord: async (personId, data) => await apiClient.post(`/people/${personId}/records`, data).then(unwrapApiData),
    updateRecord: async (personId, recordId, data) => await apiClient.patch(`/people/${personId}/records/${recordId}`, data).then(unwrapApiData),
    deleteRecord: async (personId, recordId) => await apiClient.delete(`/people/${personId}/records/${recordId}`).then(unwrapApiData),
};

export default peopleService;
