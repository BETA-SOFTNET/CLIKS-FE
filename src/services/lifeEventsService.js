import { apiClient } from '../api/client';
import { unwrapApiUpdate } from '../lib/apiResponse';

/**
 * Life Events Service
 * Handles CRUD for life events, budget items, savings contributions, and linked payments.
 */
export const lifeEventsService = {
    // Life Events
    getLifeEvents: async (params) => unwrapApiUpdate(await apiClient.get('/life-events', { params })),
    getLifeEventById: async (id) => unwrapApiUpdate(await apiClient.get(`/life-events/${id}`)),
    createLifeEvent: async (data) => unwrapApiUpdate(await apiClient.post('/life-events', data)),
    updateLifeEvent: async (id, data) => unwrapApiUpdate(await apiClient.put(`/life-events/${id}`, data)),
    deleteLifeEvent: async (id) => unwrapApiUpdate(await apiClient.delete(`/life-events/${id}`)),

    // Budget Items
    createBudgetItem: async (eventId, data) =>
        unwrapApiUpdate(await apiClient.post(`/life-events/${eventId}/budget-items`, data)),
    updateBudgetItem: async (eventId, itemId, data) =>
        unwrapApiUpdate(await apiClient.put(`/life-events/${eventId}/budget-items/${itemId}`, data)),
    deleteBudgetItem: async (eventId, itemId) =>
        unwrapApiUpdate(await apiClient.delete(`/life-events/${eventId}/budget-items/${itemId}`)),

    // Savings Contributions
    createContribution: async (eventId, data) =>
        unwrapApiUpdate(await apiClient.post(`/life-events/${eventId}/contributions`, data)),
    updateContribution: async (eventId, contributionId, data) =>
        unwrapApiUpdate(await apiClient.put(`/life-events/${eventId}/contributions/${contributionId}`, data)),
    deleteContribution: async (eventId, contributionId) =>
        unwrapApiUpdate(await apiClient.delete(`/life-events/${eventId}/contributions/${contributionId}`)),

    // Event Payments
    createEventPayment: async (eventId, data) =>
        unwrapApiUpdate(await apiClient.post(`/life-events/${eventId}/payments`, data)),
};

export default lifeEventsService;
