import { confirmApiResponse } from './apiResponse';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasValue = value => value != null && (typeof value !== 'string' || value.trim() !== '');

export function unwrapAccountResponse(response) {
    let data = response;
    while (isRecord(data)) {
        confirmApiResponse(data);
        if (!Object.hasOwn(data, 'data')) break;
        data = data.data;
    }
    return data;
}

const fieldAliases = {
    id: ['id', '_id', 'userId', 'user_id', 'sub'],
    name: ['name', 'fullName', 'full_name', 'displayName', 'display_name'],
    email: ['email', 'emailAddress', 'email_address'],
    business_name: ['business_name', 'businessName', 'company_name', 'companyName'],
    phone: ['phone', 'phoneNumber', 'phone_number', 'mobile'],
    account_type: ['account_type', 'accountType'],
    avatar: ['avatar', 'avatar_url', 'avatarUrl', 'photoURL', 'profileImage'],
};

export function readAccountField(profile, key) {
    return (fieldAliases[key] ?? [key]).map(alias => profile?.[alias]).find(hasValue);
}

export function normalizeAccountProfile(response) {
    const data = unwrapAccountResponse(response);
    if (!isRecord(data)) return null;
    const { user, profile, success, message, status, meta, ...fields } = data;
    const merged = mergeAccountProfiles(fields, user, user?.profile, profile);
    const accountId = readAccountField(user, 'id') ?? readAccountField(fields, 'id');
    if (accountId !== undefined) merged.id = accountId;
    return Object.keys(merged).length ? merged : null;
}

export function mergeAccountProfiles(...profiles) {
    const combined = {};
    for (const profile of profiles.filter(isRecord)) {
        for (const [key, value] of Object.entries(profile)) {
            if (hasValue(value)) combined[key] = value;
        }
        for (const key of Object.keys(fieldAliases)) {
            const value = readAccountField(profile, key);
            if (hasValue(value)) combined[key] = value;
        }
    }
    // The account menu also supports the identity provider's display-name field.
    if (combined.name) combined.displayName = combined.name;
    return combined;
}

export function accountAccessToken(data) {
    const token = data?.accessToken ?? data?.access_token ?? data?.token;
    return typeof token === 'string' && token.trim() ? token : null;
}
