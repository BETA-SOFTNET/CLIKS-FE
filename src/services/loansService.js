import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

const unwrap = (request) => request.then(unwrapApiData);

export const loansService = {
    getLoans: () => unwrap(apiClient.get('/loans')),
    getLoan: (id) => unwrap(apiClient.get(`/loans/${id}`)),
    createLoan: (data) => unwrap(apiClient.post('/loans', data)),
    updateLoan: (id, data) => unwrap(apiClient.put(`/loans/${id}`, data)),
    deleteLoan: (id) => unwrap(apiClient.delete(`/loans/${id}`)),
    getRepayments: (loanId) => unwrap(apiClient.get(`/loans/${loanId}/repayments`)),
    createRepayment: (loanId, data) => unwrap(apiClient.post(`/loans/${loanId}/repayments`, data)),
    updateRepayment: (loanId, repaymentId, data) =>
        unwrap(apiClient.put(`/loans/${loanId}/repayments/${repaymentId}`, data)),
    deleteRepayment: (loanId, repaymentId) =>
        unwrap(apiClient.delete(`/loans/${loanId}/repayments/${repaymentId}`)),
};

export default loansService;
