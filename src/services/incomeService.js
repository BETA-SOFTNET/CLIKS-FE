import { confirmApiResponse } from '../lib/apiResponse';
import { apiClient } from '../api/client';
import { extractBookEntries } from '../lib/bookEntry';

function toIncomePayload(data = {}) {
    const source = data.source ?? data.title ?? data.name ?? '';
    const paymentMode = data.payment_mode ?? data.payment_method;
    return {
        ...data,
        source,
        frequency: data.frequency ?? (data.recurring ? 'monthly' : 'one-time'),
        ...(paymentMode ? { payment_mode: paymentMode, payment_method: paymentMode } : {}),
    };
}

/**
 * Income Service
 */
export const incomeService = {
    getIncome: async () => {
        return extractBookEntries(await apiClient.get('/income'), 'income');
    },
    createIncome: async (data) => {
        return confirmApiResponse(await apiClient.post('/income', toIncomePayload(data)));
    },
    updateIncome: async (id, data) => {
        return confirmApiResponse(await apiClient.put(`/income/${id}`, toIncomePayload(data)));
    },
    deleteIncome: async (id) => {
        return confirmApiResponse(await apiClient.delete(`/income/${id}`));
    }
};

export default incomeService;
