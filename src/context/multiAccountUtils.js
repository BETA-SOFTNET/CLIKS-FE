export const MULTI_ACCOUNTS_KEY = 'cliks_multi_accounts';
export const MULTI_BNX_TOKENS_KEY = 'cliks_bnx_tokens';

export const safeDecodeJwt = (tok) => {
    if (!tok || typeof tok !== 'string' || !tok.includes('.')) return null;
    try {
        const parts = tok.split('.');
        if (parts.length < 2) return null;
        let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4) b64 += '=';
        const json = decodeURIComponent(
            atob(b64)
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join(''),
        );
        return JSON.parse(json);
    } catch {
        try {
            let b64 = tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            return JSON.parse(atob(b64));
        } catch {
            return null;
        }
    }
};

export const isTokenExpired = (tok) => {
    if (!tok || typeof tok !== 'string') return true;
    const payload = safeDecodeJwt(tok);
    if (!payload || typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 <= Date.now();
};

export const getEmailFromToken = (tok) => {
    const payload = safeDecodeJwt(tok);
    if (!payload) return null;
    const email =
        payload.email ||
        payload.user_email ||
        (typeof payload.sub === 'string' && payload.sub.includes('@') ? payload.sub : null) ||
        payload.user?.email ||
        payload.preferred_username;
    return email ? String(email).toLowerCase().trim() : null;
};

export const getMultiBnxTokens = () => {
    try {
        const raw = localStorage.getItem(MULTI_BNX_TOKENS_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
};

export const saveBnxTokenForAccount = (token, identifiers = []) => {
    if (!token || typeof token !== 'string') return;
    try {
        const tokensMap = getMultiBnxTokens();
        identifiers.filter(Boolean).forEach((id) => {
            const cleanKey = String(id).toLowerCase().trim();
            if (cleanKey) {
                tokensMap[cleanKey] = token;
                try {
                    localStorage.setItem(`bnx_token_${cleanKey}`, token);
                } catch {
                    // Ignore storage errors
                }
            }
        });
        localStorage.setItem(MULTI_BNX_TOKENS_KEY, JSON.stringify(tokensMap));
    } catch {
        // Ignore storage errors
    }
};

export const removeBnxTokenForAccount = (account) => {
    if (!account) return;
    const keys = [
        account.email,
        account.username,
        account.email ? String(account.email).split('@')[0] : null,
        account.id ? String(account.id) : null,
    ]
        .filter(Boolean)
        .map((k) => String(k).toLowerCase().trim());

    try {
        const tokensMap = getMultiBnxTokens();
        keys.forEach((k) => {
            delete tokensMap[k];
            localStorage.removeItem(`bnx_token_${k}`);
            localStorage.removeItem(`bnx_auth_token_${k}`);
        });
        localStorage.setItem(MULTI_BNX_TOKENS_KEY, JSON.stringify(tokensMap));
    } catch {
        // Ignore storage errors
    }
};

export const findBnxTokenForAccount = (account) => {
    if (!account) return null;
    if (account.bnxToken && typeof account.bnxToken === 'string') return account.bnxToken;
    const tokensMap = getMultiBnxTokens();

    const keys = [
        account.email,
        account.username,
        account.email ? String(account.email).split('@')[0] : null,
        account.id ? String(account.id) : null,
    ]
        .filter(Boolean)
        .map((k) => String(k).toLowerCase().trim());

    for (const key of keys) {
        if (tokensMap[key]) return tokensMap[key];
        try {
            const direct = localStorage.getItem(`bnx_token_${key}`);
            if (direct) return direct;
        } catch {
            // Ignore
        }
    }
    return null;
};

export const sanitizeAccounts = (rawList) => {
    if (!Array.isArray(rawList)) return [];
    const seenEmails = new Set();
    const result = [];

    for (const acc of rawList) {
        if (!acc || !acc.email) continue;
        const accEmail = String(acc.email).toLowerCase().trim();
        if (!accEmail || seenEmails.has(accEmail)) continue;
        seenEmails.add(accEmail);

        let bnxToken = acc.bnxToken || findBnxTokenForAccount({ ...acc, email: accEmail });
        if (bnxToken && bnxToken.includes('.')) {
            const decEmail = getEmailFromToken(bnxToken);
            if (decEmail && decEmail !== accEmail) {
                bnxToken = null;
            }
        }

        if (bnxToken) {
            saveBnxTokenForAccount(bnxToken, [accEmail, accEmail.split('@')[0]]);
        }

        result.push({
            ...acc,
            email: accEmail,
            bnxToken: bnxToken || null,
        });
    }

    return result;
};

export const buildAccountEntry = ({ user, accessToken, bnxToken }) => {
    if (!user || !user.email) return null;
    const email = String(user.email).toLowerCase().trim();
    const displayName = user.displayName || user.display_name || null;
    const fullName = user.fullName || user.full_name || null;
    const effectiveName = displayName || fullName || user.name || user.username || email.split('@')[0];

    return {
        id: user.id ?? user._id ?? email,
        email,
        displayName,
        fullName,
        name: effectiveName,
        username: user.username || email.split('@')[0],
        role: user.role || 'user',
        tier: user.tier || 'Free Plan',
        token: accessToken || null,
        bnxToken: bnxToken || null,
        profilePhoto: user.profilePhoto || user.profilePictureUrl || null,
        profilePictureUrl: user.profilePictureUrl || user.profilePhoto || null,
        lastActive: Date.now(),
    };
};

export const clearTransientSessionStorage = () => {
    const preservedExact = new Set([
        MULTI_ACCOUNTS_KEY,
        MULTI_BNX_TOKENS_KEY,
        'cliks_dark_mode',
        'cliks_language',
        'cliks_currency',
        'cliks_country',
        'cliks_accent_theme',
    ]);

    Object.keys(localStorage).forEach((key) => {
        if (
            preservedExact.has(key) ||
            key.startsWith('bnx_token_') ||
            key.startsWith('bnx_auth_token_') ||
            key.startsWith('cliks_dashboard_shortcuts') ||
            key.startsWith('cliks_dashboard_widgets') ||
            key.startsWith('cliks_finance_')
        ) {
            return;
        }
        if (
            key.startsWith('cliks_') ||
            key.startsWith('books_') ||
            key === 'token' ||
            key === 'authToken' ||
            key === 'user' ||
            key === 'access_token' ||
            key === 'profile_photo'
        ) {
            localStorage.removeItem(key);
        }
    });

    try {
        Object.keys(sessionStorage).forEach((key) => {
            if (key.startsWith('cliks_') || key.startsWith('books_')) {
                sessionStorage.removeItem(key);
            }
        });
    } catch {
        // Ignore
    }
};
