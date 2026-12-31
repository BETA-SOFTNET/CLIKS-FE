import React, { useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authService } from '../services/authService';
import { AuthContext } from './auth-context';
import { syncRegionCookiesFromAccount } from '../lib/config';
import { accountAccessToken, mergeAccountProfiles, normalizeAccountProfile, unwrapAccountResponse } from '../lib/accountProfile';
import {
    MULTI_ACCOUNTS_KEY,
    MULTI_BNX_TOKENS_KEY,
    safeDecodeJwt,
    isTokenExpired,
    getMultiBnxTokens,
    saveBnxTokenForAccount,
    removeBnxTokenForAccount,
    findBnxTokenForAccount,
    sanitizeAccounts,
    buildAccountEntry,
    clearTransientSessionStorage,
} from './multiAccountUtils';



const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const BNX_API_URL = isLocalhost ? '/bnx-api' : 'https://api.bnxmail.com';

const loadStoredAccounts = () => {
    try {
        const raw = localStorage.getItem(MULTI_ACCOUNTS_KEY);
        return sanitizeAccounts(raw ? JSON.parse(raw) : []);
    } catch {
        return [];
    }
};

const persistAccounts = (list) => {
    const clean = sanitizeAccounts(list);
    try {
        localStorage.setItem(MULTI_ACCOUNTS_KEY, JSON.stringify(clean));
    } catch {
        // Ignore storage quota errors
    }
    return clean;
};

const fetchBnxProfile = async (bnxToken) => {
    if (!bnxToken) return null;
    try {
        const res = await fetch(`${BNX_API_URL}/auth/profile`, {
            headers: { Authorization: `Bearer ${bnxToken}` },
        });
        if (!res.ok) return null;
        const json = await res.json();
        const profile = json?.data?.user || json?.data || json?.user || json;
        if (!profile || typeof profile !== 'object') return null;
        return {
            name: profile.displayName || profile.name || profile.fullName || null,
            avatar: profile.photoURL || profile.avatar || profile.profileImage || profile.picture || null,
        };
    } catch {
        return null;
    }
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(localStorage.getItem('books_auth_token'));
    const [loading, setLoading] = useState(!!token);

    const [accounts, setAccounts] = useState(() => loadStoredAccounts());
    const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
    const [switchError, setSwitchError] = useState(null);

    const queryClient = useQueryClient();

    const clearSwitchError = useCallback(() => {
        setSwitchError(null);
    }, []);

    const saveAccountToList = useCallback((userData, authToken, bnxToken = null) => {
        const entry = buildAccountEntry({ user: userData, accessToken: authToken, bnxToken });
        if (!entry) return;

        setAccounts((prev) => {
            const emailLower = entry.email?.toLowerCase();
            const filtered = prev.filter((a) => {
                const sameEmail = emailLower && a.email?.toLowerCase() === emailLower;
                const sameId = entry.id && a.id && String(a.id) === String(entry.id);
                return !sameEmail && !sameId;
            });
            return persistAccounts([entry, ...filtered]);
        });

        if (bnxToken) {
            saveBnxTokenForAccount(bnxToken, [entry.email, entry.username, entry.id]);
        }
    }, []);

    const clearActiveSessionOnly = useCallback(() => {
        localStorage.removeItem('books_auth_token');
        localStorage.removeItem('bnx_auth_token');
        localStorage.removeItem('cliks_reward_points');
        clearTransientSessionStorage();
        setToken(null);
        setUser(null);
        queryClient.cancelQueries();
        queryClient.clear();
    }, [queryClient]);

    const removeAccount = useCallback((accountToRemove) => {
        if (!accountToRemove) return;
        const targetObj =
            typeof accountToRemove === 'string'
                ? { email: accountToRemove, id: accountToRemove }
                : accountToRemove;
        const emailLower = targetObj.email?.toLowerCase();
        const targetId = targetObj.id ? String(targetObj.id) : null;

        setAccounts((prev) => {
            const next = prev.filter((a) => {
                const sameEmail = emailLower && a.email?.toLowerCase() === emailLower;
                const sameId = targetId && a.id && String(a.id) === targetId;
                const sameToken = targetObj.token && a.token === targetObj.token;
                return !sameEmail && !sameId && !sameToken;
            });
            return persistAccounts(next);
        });

        removeBnxTokenForAccount(targetObj);
    }, []);

    const switchAccount = useCallback(async (targetAccount) => {
        if (!targetAccount || isSwitchingAccount) {
            return { success: false };
        }

        const currentEmail = user?.email?.toLowerCase();
        const targetEmail = targetAccount.email?.toLowerCase();
        if (
            targetAccount.token &&
            token === targetAccount.token &&
            (!currentEmail || !targetEmail || currentEmail === targetEmail)
        ) {
            return { success: true };
        }

        setIsSwitchingAccount(true);
        setSwitchError(null);

        const prevToken = localStorage.getItem('books_auth_token');
        const prevBnxToken = localStorage.getItem('bnx_auth_token');
        const prevUser = user;

        try {
            let nextToken = targetAccount.token;
            const nextBnxToken = findBnxTokenForAccount(targetAccount);

            if (!nextToken || isTokenExpired(nextToken)) {
                if (nextBnxToken && !isTokenExpired(nextBnxToken)) {
                    const refreshRes = await authService.ssoLogin(nextBnxToken, null);
                    nextToken = accountAccessToken(unwrapAccountResponse(refreshRes)) || accountAccessToken(refreshRes);
                } else {
                    nextToken = null;
                }
            }

            if (!nextToken || isTokenExpired(nextToken)) {
                const msg = 'Session expired for this account. Please sign in again.';
                setSwitchError(msg);
                return { success: false, expired: true, error: msg };
            }

            await queryClient.cancelQueries();

            localStorage.setItem('books_auth_token', nextToken);
            if (nextBnxToken) {
                localStorage.setItem('bnx_auth_token', nextBnxToken);
            } else {
                localStorage.removeItem('bnx_auth_token');
            }

            const profileRes = await authService.getProfile();
            let verifiedUser = normalizeAccountProfile(profileRes);

            if (!verifiedUser || typeof verifiedUser !== 'object') {
                throw new Error('Unable to verify account session.');
            }

            if (nextBnxToken && (!verifiedUser.avatar || !verifiedUser.name)) {
                const bnxProfile = await fetchBnxProfile(nextBnxToken);
                if (bnxProfile) {
                    verifiedUser = mergeAccountProfiles(bnxProfile, verifiedUser);
                }
            }

            queryClient.clear();
            clearTransientSessionStorage();
            localStorage.setItem('books_auth_token', nextToken);
            if (nextBnxToken) {
                localStorage.setItem('bnx_auth_token', nextBnxToken);
            }

            saveAccountToList(verifiedUser, nextToken, nextBnxToken);
            setToken(nextToken);
            setUser(verifiedUser);
            queryClient.invalidateQueries();

            return { success: true };
        } catch (err) {
            if (prevToken) {
                localStorage.setItem('books_auth_token', prevToken);
            } else {
                localStorage.removeItem('books_auth_token');
            }
            if (prevBnxToken) {
                localStorage.setItem('bnx_auth_token', prevBnxToken);
            } else {
                localStorage.removeItem('bnx_auth_token');
            }
            setToken(prevToken || null);
            setUser(prevUser);

            const is401 = err?.response?.status === 401;
            const msg = is401
                ? 'Session expired for this account. Please sign in again.'
                : err?.response?.data?.message || err?.message || 'Failed to switch account. Previous session restored.';
            setSwitchError(msg);
            return { success: false, expired: is401, error: msg };
        } finally {
            setIsSwitchingAccount(false);
        }
    }, [isSwitchingAccount, queryClient, saveAccountToList, token, user]);

    const logout = useCallback(async () => {
        const currentEmail = user?.email?.toLowerCase();
        const currentId = user?.id || user?._id;
        const currentToken = token || localStorage.getItem('books_auth_token');

        const remaining = accounts.filter((a) => {
            const sameEmail = currentEmail && a.email?.toLowerCase() === currentEmail;
            const sameId = currentId && a.id && String(a.id) === String(currentId);
            const sameToken = currentToken && a.token === currentToken;
            return !sameEmail && !sameId && !sameToken;
        });

        persistAccounts(remaining);
        setAccounts(remaining);
        if (user || currentToken) {
            removeBnxTokenForAccount({ email: user?.email, id: currentId, token: currentToken });
        }

        const nextValid = remaining.find((a) => a.token && !isTokenExpired(a.token));
        if (nextValid) {
            const result = await switchAccount(nextValid);
            if (result?.success) {
                return;
            }
        }

        clearActiveSessionOnly();
    }, [accounts, clearActiveSessionOnly, switchAccount, token, user]);

    const logoutAll = useCallback(() => {
        try {
            const map = getMultiBnxTokens();
            Object.keys(map).forEach((email) => {
                localStorage.removeItem(`bnx_token_${email}`);
            });
            for (let i = localStorage.length - 1; i >= 0; i -= 1) {
                const k = localStorage.key(i);
                if (k && k.startsWith('bnx_token_')) {
                    localStorage.removeItem(k);
                }
            }
        } catch {
            // Ignore storage errors
        }
        localStorage.removeItem(MULTI_ACCOUNTS_KEY);
        localStorage.removeItem(MULTI_BNX_TOKENS_KEY);
        setAccounts([]);
        setSwitchError(null);
        clearActiveSessionOnly();
    }, [clearActiveSessionOnly]);

    useEffect(() => {
        const initAuth = async () => {
            if (!token || user) {
                setLoading(false);
                return;
            }

            try {
                const response = await authService.getProfile();
                let userData = normalizeAccountProfile(response);
                if (localStorage.getItem('books_auth_token') !== token) return;
                if (userData) {
                    const activeBnx = localStorage.getItem('bnx_auth_token');
                    if (activeBnx && (!userData.avatar || !userData.name)) {
                        const bnxProfile = await fetchBnxProfile(activeBnx);
                        if (bnxProfile) {
                            userData = mergeAccountProfiles(bnxProfile, userData);
                        }
                    }
                    if (localStorage.getItem('books_auth_token') !== token) return;
                    setUser(userData);
                    saveAccountToList(userData, token, activeBnx);
                }
            } catch (error) {
                if (localStorage.getItem('books_auth_token') !== token) return;
                console.error('Failed to fetch user profile:', error);
                if (error.response?.status === 401) {
                    await logout();
                } else {
                    const decoded = safeDecodeJwt(token);
                    if (decoded) {
                        setUser(decoded);
                        saveAccountToList(decoded, token, localStorage.getItem('bnx_auth_token'));
                    }
                }
            } finally {
                setLoading(false);
            }
        };

        initAuth();
    }, [token, user, logout, saveAccountToList]);

    useEffect(() => {
        const handleUnauthorized = () => {
            logout();
        };

        window.addEventListener('auth:unauthorized', handleUnauthorized);

        const handleStorageChange = (e) => {
            if (e.key === 'books_auth_token') {
                queryClient.cancelQueries();
                queryClient.clear();
                setUser(null);
                setLoading(Boolean(e.newValue));
                setToken(e.newValue);
            } else if (e.key === MULTI_ACCOUNTS_KEY) {
                setAccounts(loadStoredAccounts());
            }
        };
        window.addEventListener('storage', handleStorageChange);

        return () => {
            window.removeEventListener('auth:unauthorized', handleUnauthorized);
            window.removeEventListener('storage', handleStorageChange);
        };
    }, [queryClient, logout]);

    const startSession = useCallback(async (accessToken, sessionUser, bnxToken = null) => {
        await queryClient.cancelQueries();
        queryClient.clear();
        clearTransientSessionStorage();
        sessionStorage.removeItem('cliks_adding_account');
        const previousToken = localStorage.getItem('books_auth_token');
        const previousBnxToken = localStorage.getItem('bnx_auth_token');
        localStorage.setItem('books_auth_token', accessToken);
        if (bnxToken) {
            localStorage.setItem('bnx_auth_token', bnxToken);
            localStorage.setItem('cliks_reward_points', '1000');
        } else {
            localStorage.removeItem('bnx_auth_token');
        }

        let currentProfile = sessionUser;
        try {
            const profile = normalizeAccountProfile(await authService.getProfile());
            if (profile) currentProfile = mergeAccountProfiles(sessionUser, profile);
        } catch (error) {
            if (error?.response?.status === 401) {
                if (localStorage.getItem('books_auth_token') === accessToken) {
                    if (previousToken) localStorage.setItem('books_auth_token', previousToken);
                    else localStorage.removeItem('books_auth_token');
                    if (previousBnxToken) localStorage.setItem('bnx_auth_token', previousBnxToken);
                    else localStorage.removeItem('bnx_auth_token');
                }
                throw error;
            }
            // A profile fetch can be retried independently of the issued session.
        }

        if (localStorage.getItem('books_auth_token') !== accessToken) {
            throw new Error('The active account changed before sign-in completed.');
        }
        if (currentProfile) saveAccountToList(currentProfile, accessToken, bnxToken);
        setToken(accessToken);
        setUser(currentProfile ?? null);
        setSwitchError(null);
        queryClient.invalidateQueries();
    }, [queryClient, saveAccountToList]);

    const register = useCallback(async (payload) => {
        const response = await authService.register(payload);
        const data = unwrapAccountResponse(response);
        if ((!data || typeof data !== 'object' || Array.isArray(data)) && response?.success !== true) {
            throw new Error('The server did not confirm registration.');
        }
        const accessToken = accountAccessToken(data) || accountAccessToken(response);
        if (accessToken) {
            const registeredUser = normalizeAccountProfile({ user: data?.user ?? response?.user, profile: data?.profile ?? response?.profile });
            await startSession(accessToken, registeredUser);
        }
        return { authenticated: Boolean(accessToken) };
    }, [startSession]);

    const ssoLogin = useCallback(async (bnxToken, code = null) => {
        let response = await authService.ssoLogin(bnxToken, code);
        let data = unwrapAccountResponse(response);
        if (data?.redirectRegion) {
            syncRegionCookiesFromAccount({
                region: data.redirectRegion,
                country: data.home_country,
                language: data.home_language
            });
            response = await authService.ssoLogin(bnxToken, code);
            data = unwrapAccountResponse(response);
        }
        const accessToken = accountAccessToken(data) || accountAccessToken(response);
        if (!accessToken) {
            throw new Error('Authentication failed: Backend did not return an access token.');
        }
        const rawUser = data?.user ?? response?.user;
        if (rawUser?.home_region || rawUser?.home_country || rawUser?.home_language) {
            syncRegionCookiesFromAccount({
                region: rawUser.home_region,
                country: rawUser.home_country,
                language: rawUser.home_language
            });
        }
        let sessionUser = normalizeAccountProfile({ user: rawUser, profile: data?.profile ?? response?.profile });

        if (!sessionUser && bnxToken) {
            sessionUser = normalizeAccountProfile(safeDecodeJwt(bnxToken));
        }
        if (bnxToken && sessionUser && (!sessionUser.avatar || !sessionUser.name)) {
            sessionUser = mergeAccountProfiles(await fetchBnxProfile(bnxToken), sessionUser);
        }
        if (accessToken) await startSession(accessToken, sessionUser, bnxToken);
        return data;
    }, [startSession]);

    const syncProfile = useCallback((profile, expectedToken) => {
        if (!expectedToken || token !== expectedToken || localStorage.getItem('books_auth_token') !== expectedToken) return;
        const updated = mergeAccountProfiles(user, profile);
        setUser(updated);
        saveAccountToList(updated, token, localStorage.getItem('bnx_auth_token'));
    }, [saveAccountToList, token, user]);

    const value = {
        user,
        token,
        loading,
        isLoading: loading,
        ssoLogin,
        register,
        syncProfile,
        logout,
        logoutAll,
        accounts,
        switchAccount,
        removeAccount,
        isSwitchingAccount,
        switchError,
        clearSwitchError,
        isAuthenticated: !!token,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};
