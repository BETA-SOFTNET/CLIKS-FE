import { apiClient } from '../api/client';
import { extractBookEntries } from '../lib/bookEntry';

function toExpensePayload(data = {}) {
    const title = data.subcategory ?? data.description ?? data.title ?? data.name ?? '';
    const category = data.category_name ?? data.category ?? 'General';
    const amount = data.expense_amount ?? data.amount;
    const date = data.expense_date ?? data.date;
    const reference = data.transaction_reference ?? (String(data.notes || data.reference || '').trim() || undefined);
    return {
        ...data,
        category_name: category,
        subcategory: title,
        payee_name: data.payee_name ?? title,
        expense_amount: amount,
        ...(date ? { expense_date: date } : {}),
        ...(reference ? { transaction_reference: reference } : {}),
    };
}

/**
 * Expenses Service
 */
export const expensesService = {
    getExpenses: async () => {
        return extractBookEntries(await apiClient.get('/expenses'), 'expense');
    },
    createExpense: async (data) => {
        return await apiClient.post('/expenses', toExpensePayload(data));
    },
    updateExpense: async (id, data) => {
        return await apiClient.put(`/expenses/${id}`, toExpensePayload(data));
    },
    deleteExpense: async (id) => {
        return await apiClient.delete(`/expenses/${id}`);
    }
};

export default expensesService;
