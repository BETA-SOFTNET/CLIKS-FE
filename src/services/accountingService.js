import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

/**
 * Accounting & GST Service connected to live /accounting backend
 */
export const accountingService = {
    getProfitLoss: () => apiClient.get('/accounting/profit-loss').then(unwrapApiData),
    getBalanceSheet: () => apiClient.get('/accounting/balance-sheet').then(unwrapApiData),
    getBankAccounts: () => apiClient.get('/accounting/bank-accounts').then(unwrapApiData),
    getExpenses: () => apiClient.get('/accounting/expenses').then(unwrapApiData),
    getLedger: () => apiClient.get('/accounting/ledger').then(unwrapApiData),
    getTax: () => apiClient.get('/accounting/tax').then(unwrapApiData),
    recordEntry: (data) => apiClient.post('/accounting/journal-entries', data).then(unwrapApiData),
};

export default accountingService;
