import { normalizeAccountProfile, readAccountField } from '../lib/accountProfile';

export const PROFILE_FIELDS = [
    ['name', 'Full Name', 'text'],
    ['business_name', 'Business Name', 'text'],
    ['email', 'Email Address', 'email'],
    ['phone', 'Phone Number', 'tel'],
    ['gstin', 'GST Number', 'text'],
    ['website', 'Website', 'url', true],
    ['address', 'Company Address', 'text'],
    ['city', 'City', 'text', true],
    ['state_registered', 'State', 'text'],
    ['country', 'Country', 'text', true],
    ['pincode', 'Postal Code', 'text'],
    ['business_category', 'Business Category', 'text', true],
    ['business_type', 'Business Type', 'text', true],
];

export const GENERAL_DEFAULTS = {
    appName: 'CLIKS Business',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    language: 'English (US)',
    dateFormat: 'DD/MM/YYYY',
    numberFormat: '1,00,000.00',
};

export const SESSION_TIMEOUT_OPTIONS = ['15', '30', '60', '120'];

export const SETTING_KEYS = {
    general: Object.keys(GENERAL_DEFAULTS),
    appearance: ['darkMode', 'compactMode', 'fontSize'],
    notifications: ['emailNotif', 'pushNotif', 'smsNotif', 'weeklyReports', 'emailDigest'],
    security: ['twoFactor', 'sessionTimeout'],
    advanced: ['developerMode'],
};

export const readProfile = normalizeAccountProfile;
export const readProfileField = readAccountField;

export function normalizeProfileField(key, value) {
    const text = String(value ?? '').trim();
    return key === 'phone' ? text.replace(/[ ()-]/g, '') : text;
}

export function matchesSavedProfile(profile, payload) {
    return Object.entries(payload).every(([key, value]) => {
        const confirmed = readProfileField(profile, key);
        if (confirmed === undefined) return false;
        const actual = normalizeProfileField(key, confirmed);
        return key === 'email' ? value.toLowerCase() === actual.toLowerCase() : actual === value;
    });
}

export function validateProfileField(key, value, country) {
    if (key === 'name' && !value) return 'Enter your full name.';
    if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
    if (key === 'phone' && value) {
        const indian = /^(?:india|in)$/i.test(country);
        const valid = indian ? /^(?:\+91)?[1-9]\d{9}$/.test(value) : /^\+?[1-9]\d{6,14}$/.test(value);
        if (!valid) return indian ? 'Enter a valid Indian phone number, with optional +91.' : 'Enter a valid phone number with an optional country code.';
    }
    return '';
}

export function readSavedSettings(response) {
    const data = response?.data ?? response;
    return data?.settings ?? data ?? {};
}
