import { afterEach, describe, expect, it, vi } from 'vitest';
import { unwrapApiData, unwrapApiUpdate } from './apiResponse';
import { investmentsService } from '../services/investmentsService';
import { accountsService } from '../services/accountsService';
import { budgetsService } from '../services/budgetsService';
import { contactsService } from '../services/contactsService';
import { plannedPaymentsService } from '../services/plannedPaymentsService';
import { reportsService } from '../services/reportsService';
import { settingsService } from '../services/settingsService';

const json = (data) => new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
});

afterEach(() => vi.unstubAllGlobals());

describe('unwrapApiData', () => {
    it('unwraps standard { success, data } envelopes and preserves arrays/objects/nulls safely', () => {
        expect(unwrapApiData({ success: true, data: [{ id: 1 }] })).toEqual([{ id: 1 }]);
        expect(unwrapApiData({ success: true, data: { total: 500 } })).toEqual({ total: 500 });
        expect(unwrapApiData({ success: true, data: { success: true, data: [{ id: 2 }] } })).toEqual([{ id: 2 }]);
        expect(unwrapApiData([{ id: 3 }])).toEqual([{ id: 3 }]);
        expect(unwrapApiData(null)).toBeNull();
        expect(unwrapApiData(undefined)).toBeUndefined();
        expect(unwrapApiData({ success: true, data: null })).toBeNull();
    });
});

describe('API service response mapping', () => {
    it('unwraps arrays and objects cleanly for investments, accounts, budgets, contacts, plannedPayments, reports, and settings', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockImplementationOnce(async () => json({ success: true, data: [{ id: 1, name: 'Bitcoin', type: 'Crypto' }] }))
            .mockImplementationOnce(async () => json({ success: true, data: [{ id: 2, name: 'HDFC', balance: 1000 }] }))
            .mockImplementationOnce(async () => json({ success: true, data: [{ id: 3, category: 'Food', limit: 5000 }] }))
            .mockImplementationOnce(async () => json({ success: true, data: [{ id: 4, name: 'Alice' }] }))
            .mockImplementationOnce(async () => json({ success: true, data: [{ id: 5, amount: 250 }] }))
            .mockImplementationOnce(async () => json({ success: true, data: { netProfit: 12000 } }))
            .mockImplementationOnce(async () => json({ success: true, data: { id: 9, settings: { darkMode: true } } }))
        );

        expect(await investmentsService.getInvestments()).toEqual([{ id: 1, name: 'Bitcoin', type: 'Crypto' }]);
        expect(await accountsService.getAccounts()).toEqual([{ id: 2, name: 'HDFC', balance: 1000 }]);
        expect(await budgetsService.getBudgets()).toEqual([{ id: 3, category: 'Food', limit: 5000 }]);
        expect(await contactsService.getContacts()).toEqual([{ id: 4, name: 'Alice' }]);
        expect(await plannedPaymentsService.getPayments()).toEqual([{ id: 5, amount: 250 }]);
        expect(await reportsService.getProfitLoss()).toEqual({ netProfit: 12000 });
        expect(await settingsService.getSettings()).toEqual({ id: 9, settings: { darkMode: true } });
    });

    it('handles 204 null delete responses without throwing TypeError', async () => {
        vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(null, { status: 204 })));

        expect(await plannedPaymentsService.deletePayment(10)).toBeNull();
        expect(await accountsService.deleteAccount(10)).toBeNull();
        expect(await budgetsService.deleteBudget(10)).toBeNull();
    });
});

it('preserves successful update responses and rejects explicit API failures before unwrapping', () => {
    expect(unwrapApiUpdate(null)).toBeNull();
    expect(unwrapApiUpdate({ success: true, data: { name: 'Saved' } })).toEqual({ name: 'Saved' });
    expect(() => unwrapApiUpdate({ success: false, message: 'Rejected', data: null })).toThrow('Rejected');
    expect(() => unwrapApiUpdate({ data: { success: false, message: 'Nested rejection', data: {} } })).toThrow('Nested rejection');
});
