import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Financial Plan Service
 */
export const financialPlanService = {
    // Plans
    getPlans: async () => unwrapApiData(await apiClient.get('/financial-plans')),
    getPlanById: async (id) => unwrapApiData(await apiClient.get(`/financial-plans/${id}`)),
    createPlan: async (data) => unwrapApiData(await apiClient.post('/financial-plans', data)),
    updatePlan: async (id, data) => unwrapApiData(await apiClient.put(`/financial-plans/${id}`, data)),
    deletePlan: async (id) => unwrapApiData(await apiClient.delete(`/financial-plans/${id}`)),

    // Plan Budgets
    getPlanBudgets: async (planId) => unwrapApiData(await apiClient.get(`/financial-plans/${planId}/budgets`)),
    createPlanBudget: async (planId, data) => unwrapApiData(await apiClient.post(`/financial-plans/${planId}/budgets`, data)),
    updatePlanBudget: async (planId, budgetId, data) => unwrapApiData(await apiClient.put(`/financial-plans/${planId}/budgets/${budgetId}`, data)),
    deletePlanBudget: async (planId, budgetId) => unwrapApiData(await apiClient.delete(`/financial-plans/${planId}/budgets/${budgetId}`)),

    // Plan Income
    getPlanIncome: async (planId) => unwrapApiData(await apiClient.get(`/financial-plans/${planId}/income`)),
    createPlanIncome: async (planId, data) => unwrapApiData(await apiClient.post(`/financial-plans/${planId}/income`, data)),
    updatePlanIncome: async (planId, incomeId, data) => unwrapApiData(await apiClient.put(`/financial-plans/${planId}/income/${incomeId}`, data)),
    deletePlanIncome: async (planId, incomeId) => unwrapApiData(await apiClient.delete(`/financial-plans/${planId}/income/${incomeId}`)),

    // Plan Expenses
    getPlanExpenses: async (planId) => unwrapApiData(await apiClient.get(`/financial-plans/${planId}/expenses`)),
    createPlanExpense: async (planId, data) => unwrapApiData(await apiClient.post(`/financial-plans/${planId}/expenses`, data)),
    updatePlanExpense: async (planId, expenseId, data) => unwrapApiData(await apiClient.put(`/financial-plans/${planId}/expenses/${expenseId}`, data)),
    deletePlanExpense: async (planId, expenseId) => unwrapApiData(await apiClient.delete(`/financial-plans/${planId}/expenses/${expenseId}`)),

    // Plan Goals
    getPlanGoals: async (planId) => unwrapApiData(await apiClient.get(`/financial-plans/${planId}/goals`)),
    createPlanGoal: async (planId, data) => unwrapApiData(await apiClient.post(`/financial-plans/${planId}/goals`, data)),
    updatePlanGoal: async (planId, goalId, data) => unwrapApiData(await apiClient.put(`/financial-plans/${planId}/goals/${goalId}`, data)),
    deletePlanGoal: async (planId, goalId) => unwrapApiData(await apiClient.delete(`/financial-plans/${planId}/goals/${goalId}`)),

    // Plan Reminders
    getPlanReminders: async (planId) => unwrapApiData(await apiClient.get(`/financial-plans/${planId}/reminders`)),
    createPlanReminder: async (planId, data) => unwrapApiData(await apiClient.post(`/financial-plans/${planId}/reminders`, data)),
    updatePlanReminder: async (planId, reminderId, data) => unwrapApiData(await apiClient.put(`/financial-plans/${planId}/reminders/${reminderId}`, data)),
    deletePlanReminder: async (planId, reminderId) => unwrapApiData(await apiClient.delete(`/financial-plans/${planId}/reminders/${reminderId}`)),

    // Analysis & Calendar
    getPlanAnalysis: async (planId) => unwrapApiData(await apiClient.get(`/financial-plans/${planId}/analysis`)),
    getCalendar: async () => unwrapApiData(await apiClient.get('/financial-plans/calendar')),
};

export default financialPlanService;
