import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Life Events Service
 * Handles CRUD for life events, budget items, savings contributions, and linked payments.
 */
export const lifeEventsService = {
    // Life Events
    getLifeEvents: async (params) => unwrapApiData(await apiClient.get('/life-events', { params })),
    getLifeEventById: async (id) => unwrapApiData(await apiClient.get(`/life-events/${id}`)),
    createLifeEvent: async (data) => unwrapApiData(await apiClient.post('/life-events', data)),
    updateLifeEvent: async (id, data) => unwrapApiData(await apiClient.put(`/life-events/${id}`, data)),
    deleteLifeEvent: async (id) => unwrapApiData(await apiClient.delete(`/life-events/${id}`)),

    // Budget Items
    createBudgetItem: async (eventId, data) =>
        unwrapApiData(await apiClient.post(`/life-events/${eventId}/budget-items`, data)),
    updateBudgetItem: async (eventId, itemId, data) =>
        unwrapApiData(await apiClient.put(`/life-events/${eventId}/budget-items/${itemId}`, data)),
    deleteBudgetItem: async (eventId, itemId) =>
        unwrapApiData(await apiClient.delete(`/life-events/${eventId}/budget-items/${itemId}`)),

    // Savings Contributions
    createContribution: async (eventId, data) =>
        unwrapApiData(await apiClient.post(`/life-events/${eventId}/contributions`, data)),
    updateContribution: async (eventId, contributionId, data) =>
        unwrapApiData(await apiClient.put(`/life-events/${eventId}/contributions/${contributionId}`, data)),
    deleteContribution: async (eventId, contributionId) =>
        unwrapApiData(await apiClient.delete(`/life-events/${eventId}/contributions/${contributionId}`)),

    // Event Payments
    createEventPayment: async (eventId, data) =>
        unwrapApiData(await apiClient.post(`/life-events/${eventId}/payments`, data)),
};

export default lifeEventsService;
