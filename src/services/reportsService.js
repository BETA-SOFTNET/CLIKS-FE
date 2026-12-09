import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Reports & Statements Analytics Service connected to live /reports backend
 */
export const reportsService = {
    getDashboardSummary: () => apiClient.get('/reports/dashboard-summary').then(unwrapApiData),
    getProfitLoss: () => apiClient.get('/reports/profit-loss').then(unwrapApiData),
    getBalanceSheet: () => apiClient.get('/reports/balance-sheet').then(unwrapApiData),
    getSalesSummary: () => apiClient.get('/reports/sales-summary').then(unwrapApiData),
    getPurchaseSummary: () => apiClient.get('/reports/purchase-summary').then(unwrapApiData),
    getSales: () => apiClient.get('/reports/sales').then(unwrapApiData),
    getSalesByCustomer: () => apiClient.get('/reports/sales-by-customer').then(unwrapApiData),
    getSalesByProduct: async () => apiClient.get('/reports/sales-by-product').then(unwrapApiData),
    getChartSales: async () => apiClient.get('/reports/charts/sales').then(unwrapApiData),
    exportPdf: async () => apiClient.get('/reports/export/pdf').then(unwrapApiData)
};

export default reportsService;
