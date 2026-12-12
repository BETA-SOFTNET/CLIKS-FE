import { confirmApiResponse } from '../lib/apiResponse';
import { apiClient } from '../api/client';
import { extractFinancialRows, normalizeBookEntry, normalizeEntryDate } from '../lib/bookEntry';

/**
 * Transactions Service
 */
export const transactionsService = {
    getTransactions: async (params = {}) => {
        const res = await apiClient.get('/transactions', { params });
        return extractFinancialRows(res, 'transactions').map(row => {
            const type = String(row.type ?? row.transaction_type ?? row.transactionType ?? '').toLowerCase();
            if (type !== 'income' && type !== 'expense') return row;
            const entry = normalizeBookEntry(row, type);
            return {
                ...row,
                type: type === 'income' ? 'Income' : 'Expense',
                title: row.title || entry.title,
                name: row.name || entry.title,
                amount: entry.amount,
                category: entry.category,
                date: entry.date || normalizeEntryDate(row.created_at),
                notes: entry.notes,
            };
        });
    },
    getTransactionById: async (id) => {
        const res = await apiClient.get(`/transactions/${id}`);
        return res?.data || res;
    },
    createTransaction: async (data) => {
        const res = confirmApiResponse(await apiClient.post('/transactions', data));
        return res?.data || res;
    },
    updateTransaction: async (id, data) => {
        const res = confirmApiResponse(await apiClient.patch(`/transactions/${id}`, data));
        return res?.data || res;
    },
    deleteTransaction: async (id) => {
        const res = confirmApiResponse(await apiClient.delete(`/transactions/${id}`));
        return res?.data || res;
    }
};

export default transactionsService;
