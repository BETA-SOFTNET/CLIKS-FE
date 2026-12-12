import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    MULTI_ACCOUNTS_KEY,
    MULTI_BNX_TOKENS_KEY,
    safeDecodeJwt,
    isTokenExpired,
    saveBnxTokenForAccount,
    findBnxTokenForAccount,
    removeBnxTokenForAccount,
    sanitizeAccounts,
    buildAccountEntry,
    clearTransientSessionStorage,
} from './multiAccountUtils';
import { AuthProvider } from './AuthContext';
import { useAuth } from './auth-context';
import { authService } from '../services/authService';

vi.mock('../services/authService', () => ({
    authService: {
        ssoLogin: vi.fn(),
        getProfile: vi.fn(),
    },
}));

const makeJwt = (payload) => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = btoa(JSON.stringify(payload));
    return `${header}.${body}.sig`;
};

describe('multiAccountUtils', () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    it('decodes JWT and detects expiration accurately', () => {
        const futureToken = makeJwt({ email: 'a@example.com', exp: Math.floor(Date.now() / 1000) + 3600 });
        const expiredToken = makeJwt({ email: 'a@example.com', exp: Math.floor(Date.now() / 1000) - 60 });

        expect(safeDecodeJwt(futureToken)?.email).toBe('a@example.com');
        expect(isTokenExpired(futureToken)).toBe(false);
        expect(isTokenExpired(expiredToken)).toBe(true);
        expect(isTokenExpired('not-a-jwt')).toBe(false);
        expect(isTokenExpired(null)).toBe(true);
    });

    it('builds and deduplicates account entries cleanly', () => {
        const token1 = makeJwt({ email: 'alice@example.com', exp: Math.floor(Date.now() / 1000) + 3600 });
        const token2 = makeJwt({ email: 'bob@example.com', exp: Math.floor(Date.now() / 1000) + 3600 });

        const a1 = buildAccountEntry({ user: { id: '1', name: 'Alice', email: 'alice@example.com' }, accessToken: token1 });
        const a1Dup = buildAccountEntry({ user: { id: '1', name: 'Alice Updated', email: 'ALICE@example.com' }, accessToken: token1 });
        const b1 = buildAccountEntry({ user: { id: '2', name: 'Bob', email: 'bob@example.com' }, accessToken: token2 });

        const list = sanitizeAccounts([a1, a1Dup, b1, { name: 'No Email' }]);
        expect(list).toHaveLength(2);
        expect(list[0].email).toBe('alice@example.com');
        expect(list[1].email).toBe('bob@example.com');
    });

    it('saves, finds, and removes BNX tokens per account', () => {
        const acc = { id: 'u1', email: 'Alice@Example.com' };
        saveBnxTokenForAccount('bnx-secret-1', [acc.email, acc.id]);

        expect(findBnxTokenForAccount({ email: 'alice@example.com' })).toBe('bnx-secret-1');
        expect(JSON.parse(localStorage.getItem(MULTI_BNX_TOKENS_KEY))['alice@example.com']).toBe('bnx-secret-1');
        expect(localStorage.getItem('bnx_token_alice@example.com')).toBe('bnx-secret-1');

        removeBnxTokenForAccount(acc);
        expect(findBnxTokenForAccount(acc)).toBeNull();
        expect(localStorage.getItem('bnx_token_alice@example.com')).toBeNull();
    });

    it('clears transient account session storage keys', () => {
        sessionStorage.setItem('cliks_tax_summary', '{"tax":100}');
        sessionStorage.setItem('cliks_dashboard_widgets', '[]');
        sessionStorage.setItem('unrelated_key', 'keep');

        clearTransientSessionStorage();

        expect(sessionStorage.getItem('cliks_tax_summary')).toBeNull();
        expect(sessionStorage.getItem('cliks_dashboard_widgets')).toBeNull();
        expect(sessionStorage.getItem('unrelated_key')).toBe('keep');
    });
});

describe('AuthProvider multi-account flows', () => {
    let queryClient;

    const createWrapper = () => {
        queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });
        return ({ children }) => (
            <QueryClientProvider client={queryClient}>
                <AuthProvider>{children}</AuthProvider>
            </QueryClientProvider>
        );
    };

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        vi.clearAllMocks();
    });

    it('adds multiple accounts, switches between them with cache clearing, and rolls back on failure', async () => {
        const tokenA = makeJwt({ sub: 'uA', email: 'a@cliks.in', exp: Math.floor(Date.now() / 1000) + 3600 });
        const tokenB = makeJwt({ sub: 'uB', email: 'b@cliks.in', exp: Math.floor(Date.now() / 1000) + 3600 });
        const bnxA = makeJwt({ sub: 'uA', email: 'a@cliks.in', exp: Math.floor(Date.now() / 1000) + 7200 });
        const bnxB = makeJwt({ sub: 'uB', email: 'b@cliks.in', exp: Math.floor(Date.now() / 1000) + 7200 });

        authService.ssoLogin
            .mockResolvedValueOnce({
                accessToken: tokenA, user: { id: 'uA', fullName: 'Account A', email: 'a@cliks.in' },
            })
            .mockResolvedValueOnce({
                data: { accessToken: tokenB, user: { id: 'uB', name: 'Account B', email: 'b@cliks.in' } },
            });

        const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });

        await act(async () => {
            await result.current.ssoLogin(bnxA, 'code-a');
        });
        expect(result.current.user?.email).toBe('a@cliks.in');
        expect(result.current.accounts).toHaveLength(1);

        await act(async () => {
            await result.current.ssoLogin(bnxB, 'code-b');
        });
        expect(result.current.user?.email).toBe('b@cliks.in');
        expect(result.current.accounts).toHaveLength(2);

        // Switch from B -> A
        const clearSpy = vi.spyOn(queryClient, 'clear');
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
        authService.getProfile.mockResolvedValueOnce({
            success: true,
            data: { user: { id: 'uA', email: 'a@cliks.in', fullName: 'Account A' },
                profile: { id: 'profile-a', name: '', businessName: 'Account A Shop', phoneNumber: '9876543210' } },
        });

        const accA = result.current.accounts.find((a) => a.email === 'a@cliks.in');
        let switchRes;
        await act(async () => {
            switchRes = await result.current.switchAccount(accA);
        });

        expect(switchRes?.success).toBe(true);
        expect(result.current.user?.email).toBe('a@cliks.in');
        expect(localStorage.getItem('books_auth_token')).toBe(tokenA);
        expect(result.current.user).toMatchObject({
            id: 'uA', name: 'Account A', business_name: 'Account A Shop', phone: '9876543210',
        });
        expect(clearSpy).toHaveBeenCalled();
        expect(invalidateSpy).toHaveBeenCalled();

        // Fail switching back to B -> should rollback to A
        authService.getProfile.mockRejectedValueOnce({ response: { status: 401 } });
        const accB = result.current.accounts.find((a) => a.email === 'b@cliks.in');
        await act(async () => {
            switchRes = await result.current.switchAccount(accB);
        });

        expect(switchRes?.success).toBe(false);
        expect(switchRes?.expired).toBe(true);
        expect(result.current.user?.email).toBe('a@cliks.in');
        expect(localStorage.getItem('books_auth_token')).toBe(tokenA);
        expect(result.current.switchError).toContain('Session expired');
    });

    it('handles removeAccount, logout (falling back to next valid account), and logoutAll', async () => {
        const tokenA = makeJwt({ sub: 'uA', email: 'a@cliks.in', exp: Math.floor(Date.now() / 1000) + 3600 });
        const tokenB = makeJwt({ sub: 'uB', email: 'b@cliks.in', exp: Math.floor(Date.now() / 1000) + 3600 });

        authService.ssoLogin
            .mockResolvedValueOnce({
                data: { accessToken: tokenA, user: { id: 'uA', name: 'Account A', email: 'a@cliks.in' } },
            })
            .mockResolvedValueOnce({
                data: { accessToken: tokenB, user: { id: 'uB', name: 'Account B', email: 'b@cliks.in' } },
            });

        const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() });

        await act(async () => {
            await result.current.ssoLogin(tokenA, 'code-a');
            await result.current.ssoLogin(tokenB, 'code-b');
        });
        expect(result.current.accounts).toHaveLength(2);
        expect(result.current.user?.email).toBe('b@cliks.in');

        // Logout current account (B) -> should activate A
        authService.getProfile.mockResolvedValueOnce({
            data: { data: { id: 'uA', name: 'Account A', email: 'a@cliks.in' } },
        });
        await act(async () => {
            await result.current.logout();
        });

        await waitFor(() => {
            expect(result.current.user?.email).toBe('a@cliks.in');
        });
        expect(result.current.accounts).toHaveLength(1);

        // LogoutAll clears everything
        act(() => {
            result.current.logoutAll();
        });
        expect(result.current.accounts).toHaveLength(0);
        expect(result.current.user).toBeNull();
        expect(localStorage.getItem(MULTI_ACCOUNTS_KEY)).toBeNull();
        expect(localStorage.getItem('books_auth_token')).toBeNull();
    });
});
