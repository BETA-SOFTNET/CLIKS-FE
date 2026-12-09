import { apiClient } from '../api/client';
import { unwrapApiData } from '../lib/apiResponse';

export const purchasesService = {
    // CRUD Operations (QueryFunctionContext safe)
    getPurchases: (params) => {
        const cleanParams = params && !params.queryKey ? params : undefined;
        return apiClient.get('/purchases', { params: cleanParams }).then(unwrapApiData);
    },

    createPurchase: (data) => apiClient.post('/purchases', data).then(unwrapApiData),

    updatePurchase: (id, data) => apiClient.put(`/purchases/${id}`, data).then(unwrapApiData),

    deletePurchase: (id) => apiClient.delete(`/purchases/${id}`).then(unwrapApiData),

    searchPurchases: (query) => apiClient.get(`/purchases/search?q=${query}`).then(unwrapApiData),

    // Sub-items
    addPurchaseItem: (id, data) => apiClient.post(`/purchases/${id}/items`, data).then(unwrapApiData),
    updatePurchaseItem: (id, itemId, data) => apiClient.put(`/purchases/${id}/items/${itemId}`, data).then(unwrapApiData),
    deletePurchaseItem: (id, itemId) => apiClient.delete(`/purchases/${id}/items/${itemId}`).then(unwrapApiData),

    updatePurchaseStatus: (id, status) => apiClient.patch(`/purchases/${id}/status`, { status }).then(unwrapApiData),

    // Payments
    processPurchasePayments: (id, data) => apiClient.post(`/purchases/${id}/payments`, data).then(unwrapApiData),
    getPurchasePayments: (id) => apiClient.get(`/purchases/${id}/payments`).then(unwrapApiData),

    // Returns
    processPurchaseReturns: (id, data) => apiClient.post(`/purchases/${id}/returns`, data).then(unwrapApiData),
    getPurchaseReturns: (id) => apiClient.get(`/purchases/${id}/returns`).then(unwrapApiData),

    // Stock Adjustments
    processStockUpdate: (id, data) => apiClient.post(`/purchases/${id}/stock-update`, data).then(unwrapApiData),
    getStockHistory: (id) => apiClient.get(`/purchases/${id}/stock-history`).then(unwrapApiData),

    // Invoices & Bills
    getPurchaseInvoice: (id) => apiClient.get(`/purchases/${id}/invoice`).then(unwrapApiData),
    getPurchaseBill: (id) => apiClient.get(`/purchases/${id}/bill`).then(unwrapApiData),

    // Sharing, PDFs & Prints
    sharePurchase: (id) => apiClient.post(`/purchases/${id}/share`).then(unwrapApiData),
    getPurchasePdf: (id) => apiClient.get(`/purchases/${id}/pdf`).then(unwrapApiData),
    printPurchase: (id) => apiClient.get(`/purchases/${id}/print`).then(unwrapApiData),

    sendWhatsapp: (id) => apiClient.post(`/purchases/${id}/send-whatsapp`).then(unwrapApiData),
    sendEmail: (id) => apiClient.post(`/purchases/${id}/send-email`).then(unwrapApiData),

    // Cancel / Duplicate
    cancelPurchase: (id) => apiClient.post(`/purchases/${id}/cancel`).then(unwrapApiData),
    duplicatePurchase: (id) => apiClient.post(`/purchases/${id}/duplicate`).then(unwrapApiData),

    // eWay Bill
    processEwaybill: (id) => apiClient.post(`/purchases/${id}/ewaybill`).then(unwrapApiData),

    // History & Timeline
    getPurchaseHistory: (id) => apiClient.get(`/purchases/${id}/history`).then(unwrapApiData),
    getPurchaseTimeline: (id) => apiClient.get(`/purchases/${id}/timeline`).then(unwrapApiData),

    // Notes
    createPurchaseNote: (id, data) => apiClient.post(`/purchases/${id}/notes`, data).then(unwrapApiData),
    getPurchaseNotes: (id) => apiClient.get(`/purchases/${id}/notes`).then(unwrapApiData),

    // Documents
    createPurchaseDocument: (id, data) => apiClient.post(`/purchases/${id}/documents`, data).then(unwrapApiData),
    getPurchaseDocuments: (id) => apiClient.get(`/purchases/${id}/documents`).then(unwrapApiData),

    // Reports
    getSummaryReport: () => apiClient.get('/purchases/reports/summary').then(unwrapApiData),
    getSupplierReport: () => apiClient.get('/purchases/reports/supplier').then(unwrapApiData),
    getGstReport: () => apiClient.get('/purchases/reports/gst').then(unwrapApiData),
    getPaymentReport: () => apiClient.get('/purchases/reports/payment').then(unwrapApiData),
    getPendingReport: () => apiClient.get('/purchases/reports/pending').then(unwrapApiData),

    // Analytics
    getAnalytics: () => apiClient.get('/purchases/analytics').then(unwrapApiData),
    getDashboardSummary: () => apiClient.get('/purchases/dashboard-summary').then(unwrapApiData)
};

export default purchasesService;
