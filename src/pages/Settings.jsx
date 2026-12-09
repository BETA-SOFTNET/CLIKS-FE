import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsService } from '../services/settingsService';
import { profileService } from '../services/profileService';
import { useAuth } from '../context';
import { getBooksSubscriptionDetails } from '../utils/subscriptionUtils';
import { useAppearanceSettings } from '../lib/appearance';
import { customConfirm } from '../utils/customConfirm';
import { Toggle } from '../components/ui/toggle';
import {
    Save, User, Settings2, Shield, Bell, Palette,
    CreditCard, Zap, Terminal, ChevronLeft, Upload,
    Check, RefreshCw, Download, UploadCloud, Code2,
    Globe, Lock, Smartphone, Mail, AlertCircle, Eye, EyeOff
} from 'lucide-react';

/* ─── Dark mode helper ─────────────────────────────────────────── */
const applyDarkMode = (isDark) => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    localStorage.setItem('cliks_dark_mode', isDark ? 'true' : 'false');
};

const applyFontSize = (size) => {
    const map = { small: '14px', medium: '16px', large: '18px' };
    const value = map[size] || '16px';
    document.documentElement.style.fontSize = value;
    localStorage.setItem('cliks_font_size', size || 'medium');
};

/* ─── Shared style helpers ─────────────────────────────────────── */
const inputStyle = {
    width: '100%',
    padding: '0.544rem 0.793rem',
    borderRadius: '10px',
    border: '1px solid #E2E8F0',
    fontSize: '0.793rem',
    fontWeight: 500,
    color: '#1E293B',
    background: '#ffffff',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s',
};

const selectStyle = { ...inputStyle, cursor: 'pointer' };

const labelStyle = {
    display: 'block',
    fontSize: '0.68rem',
    fontWeight: 700,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    marginBottom: '0.363rem',
};

const sectionTitle = {
    fontSize: '0.906rem',
    fontWeight: 800,
    color: '#1E293B',
    marginBottom: '1.133rem',
    paddingBottom: '0.566rem',
    borderBottom: '1px solid #F1F5F9',
};

const card = {
    background: '#ffffff',
    borderRadius: '16px',
    border: '1px solid #E2E8F0',
    padding: '1.586rem',
    marginBottom: '1.359rem',
    boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
};

const ToggleRow = ({ label, description, checked, onChange }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.793rem 0', borderBottom: '1px solid #F8FAFC' }}>
        <div>
            <div style={{ fontWeight: 600, color: '#334155', fontSize: '0.816rem' }}>{label}</div>
            {description && <div style={{ fontSize: '0.725rem', color: '#94A3B8', marginTop: '2px' }}>{description}</div>}
        </div>
        <Toggle label={label} hideLabel checked={checked} onChange={onChange} size="md" />
    </div>
);

const Field = ({ label, children }) => (
    <div style={{ marginBottom: '0.906rem' }}>
        <label style={labelStyle}>{label}</label>
        {children}
    </div>
);

/* ─── Tab definitions ──────────────────────────────────────────── */
const TABS = [
    { id: 'profile',       label: 'Profile',       icon: User },
    { id: 'general',       label: 'General',       icon: Settings2 },
    { id: 'security',      label: 'Security',      icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance',    label: 'Appearance',    icon: Palette },
    { id: 'billing',       label: 'Billing',       icon: CreditCard },
    { id: 'integrations',  label: 'Integrations',  icon: Zap },
    { id: 'advanced',      label: 'Advanced',      icon: Terminal },
];

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════════════ */
const Settings = () => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { user } = useAuth();
    const profileQuery = useQuery({
        queryKey: ['profile'],
        queryFn: profileService.getProfile,
        retry: false,
    });
    const [activeTab, setActiveTab] = useState('profile');
    const [successMsg, setSuccessMsg] = useState('');
    const [advancedError, setAdvancedError] = useState('');
    const [advancedBusy, setAdvancedBusy] = useState(false);
    const avatarInputRef = useRef(null);
    const importFileInputRef = useRef(null);

    /* ── Toggles / booleans ── */
    const [toggles, setToggles] = useState({
        darkMode:       localStorage.getItem('cliks_dark_mode') === 'true',
        twoFactor:      true,
        notifications:  true,
        emailDigest:    false,
        pushNotif:      true,
        smsNotif:       false,
        weeklyReports:  true,
        compactMode:    false,
        developerMode:  false,
        emailNotif:     true,
    });

    /* ── Text / select fields ── */
    const [profile, setProfile] = useState({
        fullName: '', businessName: '', email: '', phone: '',
        gstNumber: '', website: '', address: '', city: '',
        state: '', country: 'India', postalCode: '',
        businessCategory: '', businessType: '',
    });
    const [general, setGeneral] = useState({
        appName: 'CLIKS Business', currency: 'INR', timezone: 'Asia/Kolkata',
        language: 'English (US)', dateFormat: 'DD/MM/YYYY', numberFormat: '1,00,000.00',
    });
    const [security, setSecurity] = useState({
        currentPassword: '', newPassword: '', confirmPassword: '', sessionTimeout: '30',
    });

    /* Password show and hide */
    const [showPasswords, setShowPasswords] = useState({
        currentPassword: false,
        newPassword: false,
        confirmPassword: false
    });
    const { data: savedSettings, isLoading, queryKey } = useAppearanceSettings();
    const [fontSize, setFontSize] = useState(localStorage.getItem('cliks_font_size') || 'medium');
    const [avatarPreview, setAvatarPreview] = useState(null);

    /* ── API query / mutation ── */
    React.useEffect(() => {
        if (!savedSettings) return;
        setToggles(prev => ({ ...prev, ...savedSettings }));
        if (savedSettings.darkMode !== undefined) applyDarkMode(savedSettings.darkMode);
        if (savedSettings.fontSize) {
            setFontSize(savedSettings.fontSize);
            applyFontSize(savedSettings.fontSize);
        }
    }, [savedSettings]);

    const mutation = useMutation({
        mutationFn: (data) => settingsService.updateSettings({ settings: data }),
        onSuccess: (_, data) => {
            queryClient.setQueryData(queryKey, data);
            setSuccessMsg('Settings saved successfully.');
            setTimeout(() => setSuccessMsg(''), 3500);
        },
    });

    const handleToggle = (key) => {
        setToggles(prev => {
            const next = { ...prev, [key]: !prev[key] };
            if (key === 'darkMode') applyDarkMode(next.darkMode);
            return next;
        });
    };

    const handleSave = () => {
        applyDarkMode(toggles.darkMode);
        applyFontSize(fontSize);
        mutation.mutate({ ...toggles, ...general, fontSize });
    };

    const handleAvatarChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = URL.createObjectURL(file);
            setAvatarPreview(url);
        }
    };

    const ALLOWED_TOGGLE_KEYS = new Set([
        'darkMode', 'twoFactor', 'notifications', 'emailDigest',
        'pushNotif', 'smsNotif', 'weeklyReports', 'compactMode',
        'developerMode', 'emailNotif',
    ]);
    const ALLOWED_STRING_KEYS = new Set([
        'appName', 'currency', 'timezone', 'language',
        'dateFormat', 'numberFormat', 'fontSize',
    ]);

    const handleExportSettings = async (isBackup = false) => {
        if (advancedBusy) return;
        setAdvancedBusy(true);
        setAdvancedError('');
        setSuccessMsg('');
        try {
            const response = await settingsService.getSettings();
            if (!response || typeof response !== 'object') {
                throw new Error('Unable to fetch settings from the server.');
            }
            const remoteSettings = response?.data?.settings ?? response?.settings ?? {};
            const exportPayload = {
                exportedAt: new Date().toISOString(),
                type: isBackup ? 'cliks-settings-backup' : 'cliks-settings-export',
                settings: { ...toggles, ...general, fontSize, ...remoteSettings },
            };
            const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const dateTag = new Date().toISOString().slice(0, 10);
            link.href = url;
            link.download = isBackup
                ? `cliks-settings-backup-${dateTag}.json`
                : `cliks-settings-export-${dateTag}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            setSuccessMsg(isBackup ? 'Settings backup downloaded successfully.' : 'Settings exported successfully.');
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch (err) {
            setAdvancedError(err?.message || 'Failed to export settings.');
        } finally {
            setAdvancedBusy(false);
        }
    };

    const handleImportFileChange = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || advancedBusy) return;
        setAdvancedError('');
        setSuccessMsg('');

        if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
            setAdvancedError('Please select a valid JSON settings file.');
            return;
        }
        if (file.size > 1024 * 1024) {
            setAdvancedError('Settings file is too large (max 1 MB).');
            return;
        }

        setAdvancedBusy(true);
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            const rawSettings = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
                ? (parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings) ? parsed.settings : parsed)
                : null;

            if (!rawSettings) {
                throw new Error('Invalid settings file format.');
            }

            const sanitized = {};
            for (const [k, v] of Object.entries(rawSettings)) {
                if (ALLOWED_TOGGLE_KEYS.has(k) && typeof v === 'boolean') {
                    sanitized[k] = v;
                } else if (ALLOWED_STRING_KEYS.has(k) && typeof v === 'string' && v.trim() !== '') {
                    sanitized[k] = v;
                }
            }

            if (Object.keys(sanitized).length === 0) {
                throw new Error('No valid CLIKS settings found in the uploaded file.');
            }

            const confirmed = await customConfirm('Import settings from this file? Your current preferences will be updated.');
            if (!confirmed) return;

            await settingsService.updateSettings({ settings: sanitized });
            queryClient.setQueryData(queryKey, (prev) => ({ ...(prev || {}), ...sanitized }));
            setToggles(prev => {
                const next = { ...prev };
                for (const k of ALLOWED_TOGGLE_KEYS) {
                    if (k in sanitized) next[k] = sanitized[k];
                }
                if ('darkMode' in sanitized) applyDarkMode(sanitized.darkMode);
                return next;
            });
            setGeneral(prev => {
                const next = { ...prev };
                for (const k of ALLOWED_STRING_KEYS) {
                    if (k !== 'fontSize' && k in sanitized) next[k] = sanitized[k];
                }
                return next;
            });
            if (sanitized.fontSize) {
                setFontSize(sanitized.fontSize);
                applyFontSize(sanitized.fontSize);
            }
            setSuccessMsg('Settings imported and saved successfully.');
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch (err) {
            setAdvancedError(err?.message || 'Failed to import settings file.');
        } finally {
            setAdvancedBusy(false);
        }
    };

    if (isLoading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: '400px' }}>
                <div style={{ width: '40px', height: '40px', border: '4px solid var(--accent-tint)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            </div>
        );
    }

    /* ══════════ TAB CONTENT ══════════ */

    const renderProfile = () => (
        <>
            {/* Avatar upload */}
            <div style={{ ...card, display: 'flex', alignItems: 'center', gap: '1.812rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.68rem' }}>
                    <div
                        onClick={() => avatarInputRef.current?.click()}
                        style={{
                            width: 96, height: 96, borderRadius: '50%',
                            border: '2px dashed #CBD5E1',
                            background: avatarPreview ? `url(${avatarPreview}) center/cover` : '#F8FAFC',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer', overflow: 'hidden',
                        }}
                    >
                        {!avatarPreview && <><Upload size={20} color="#94A3B8" /><span style={{ fontSize: '0.589rem', color: '#94A3B8', marginTop: 4 }}>Upload</span></>}
                    </div>
                    <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 600 }}>Profile Image</span>
                    <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
                </div>
                <div>
                    <div style={{ fontWeight: 800, color: '#1E293B', fontSize: '0.906rem' }}>Upload Profile Image</div>
                    <div style={{ fontSize: '0.725rem', color: '#94A3B8', marginTop: 4 }}>JPG, PNG or GIF · Max 2MB</div>
                </div>
            </div>

            {/* Profile fields */}
            <div style={card}>
                <div style={sectionTitle}>Profile Information</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.906rem' }}>
                    {[
                        ['fullName', 'Full Name', 'text'],
                        ['businessName', 'Business Name', 'text'],
                        ['email', 'Email Address', 'email'],
                        ['phone', 'Phone Number', 'tel'],
                        ['gstNumber', 'GST Number', 'text'],
                        ['website', 'Website', 'url'],
                        ['address', 'Company Address', 'text'],
                        ['city', 'City', 'text'],
                        ['state', 'State', 'text'],
                        ['country', 'Country', 'text'],
                        ['postalCode', 'Postal Code', 'text'],
                        ['businessCategory', 'Business Category', 'text'],
                        ['businessType', 'Business Type', 'text'],
                    ].map(([key, lbl, type]) => (
                        <Field key={key} label={lbl}>
                            <input
                                type={type}
                                style={inputStyle}
                                value={profile[key]}
                                onChange={e => setProfile(prev => ({ ...prev, [key]: e.target.value }))}
                                placeholder={lbl}
                            />
                        </Field>
                    ))}
                </div>
            </div>
        </>
    );

    const renderGeneral = () => (
        <div style={card}>
            <div style={sectionTitle}>Application Settings</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.906rem' }}>
                <Field label="Application Name">
                    <input style={inputStyle} value={general.appName} onChange={e => setGeneral(p => ({ ...p, appName: e.target.value }))} />
                </Field>
                <Field label="Default Currency">
                    <select style={selectStyle} value={general.currency} onChange={e => setGeneral(p => ({ ...p, currency: e.target.value }))}>
                        <option value="INR">INR — Indian Rupee</option>
                        <option value="USD">USD — US Dollar</option>
                        <option value="EUR">EUR — Euro</option>
                        <option value="GBP">GBP — British Pound</option>
                    </select>
                </Field>
                <Field label="Timezone">
                    <select style={selectStyle} value={general.timezone} onChange={e => setGeneral(p => ({ ...p, timezone: e.target.value }))}>
                        <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                        <option value="UTC">UTC</option>
                        <option value="America/New_York">America/New_York (EST)</option>
                        <option value="Europe/London">Europe/London (GMT)</option>
                    </select>
                </Field>
                <Field label="Language">
                    <select style={selectStyle} value={general.language} onChange={e => setGeneral(p => ({ ...p, language: e.target.value }))}>
                        <option>English (US)</option>
                        <option>English (UK)</option>
                        <option>Hindi</option>
                        <option>Tamil</option>
                    </select>
                </Field>
                <Field label="Date Format">
                    <select style={selectStyle} value={general.dateFormat} onChange={e => setGeneral(p => ({ ...p, dateFormat: e.target.value }))}>
                        <option>DD/MM/YYYY</option>
                        <option>MM/DD/YYYY</option>
                        <option>YYYY-MM-DD</option>
                    </select>
                </Field>
                <Field label="Number Format">
                    <select style={selectStyle} value={general.numberFormat} onChange={e => setGeneral(p => ({ ...p, numberFormat: e.target.value }))}>
                        <option>1,00,000.00</option>
                        <option>100,000.00</option>
                        <option>1.00.000,00</option>
                    </select>
                </Field>
            </div>
        </div>
    );

    
    const renderSecurity = () => (
        <div style={card}>
            <div style={sectionTitle}>Security Settings</div>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.906rem',
                marginBottom: '1.133rem'
            }}>
                {[
                    { key: 'currentPassword', label: 'Current Password' },
                    { key: 'newPassword', label: 'New Password' },
                    { key: 'confirmPassword', label: 'Confirm Password' }
                ].map(({ key, label }) => (
                    <Field key={key} label={label}>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showPasswords[key] ? 'text' : 'password'}
                                style={{
                                    ...inputStyle,
                                    paddingRight: '42px'
                                }}
                                value={security[key]}
                                onChange={e =>
                                    setSecurity(p => ({
                                        ...p,
                                        [key]: e.target.value
                                    }))
                                }
                                placeholder="••••••••"
                            />

                            <button
                                type="button"
                                onClick={() =>
                                    setShowPasswords(p => ({
                                        ...p,
                                        [key]: !p[key]
                                    }))
                                }
                                aria-label={showPasswords[key] ? 'Hide password' : 'Show password'}
                                style={{
                                    position: 'absolute',
                                    right: '12px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'transparent',
                                    border: 'none',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    color: '#777',
                                    padding: 0
                                }}
                            >
                                {showPasswords[key]
                                    ? <EyeOff size={18} />
                                    : <Eye size={18} />
                                }
                            </button>
                        </div>
                    </Field>
                ))}

                <Field label="Session Timeout (minutes)">
                    <select
                        style={selectStyle}
                        value={security.sessionTimeout}
                        onChange={e =>
                            setSecurity(p => ({
                                ...p,
                                sessionTimeout: e.target.value
                            }))
                        }
                    >
                        <option value="15">15 minutes</option>
                        <option value="30">30 minutes</option>
                        <option value="60">1 hour</option>
                        <option value="120">2 hours</option>
                    </select>
                </Field>
            </div>

            <ToggleRow
                label="Enable Two-Factor Authentication"
                description="Require a verification code on each login."
                checked={toggles.twoFactor}
                onChange={() => handleToggle('twoFactor')}
            />
        </div>
    );


    const renderNotifications = () => (
        <div style={card}>
            <div style={sectionTitle}>Notification Preferences</div>
            <ToggleRow label="Email Notifications" description="Receive important updates via email." checked={toggles.emailNotif} onChange={() => handleToggle('emailNotif')} />
            <ToggleRow label="Push Notifications" description="Receive real-time alerts in the browser." checked={toggles.pushNotif} onChange={() => handleToggle('pushNotif')} />
            <ToggleRow label="SMS Notifications" description="Receive critical alerts via SMS." checked={toggles.smsNotif} onChange={() => handleToggle('smsNotif')} />
            <ToggleRow label="Weekly Reports" description="Receive a weekly summary of your activity." checked={toggles.weeklyReports} onChange={() => handleToggle('weeklyReports')} />
            <ToggleRow label="Email Digest" description="Receive a daily digest of key metrics." checked={toggles.emailDigest} onChange={() => handleToggle('emailDigest')} />
        </div>
    );

    const renderAppearance = () => (
        <div style={card}>
            <div style={sectionTitle}>Appearance & Theme</div>
            <ToggleRow label="Dark Mode" description="Switch the application to a dark theme." checked={toggles.darkMode} onChange={() => handleToggle('darkMode')} />
            <ToggleRow label="Compact Mode" description="Reduce padding for a denser layout." checked={toggles.compactMode} onChange={() => handleToggle('compactMode')} />
            <div style={{ marginTop: '1.133rem' }}>
                <Field label="Font Size">
                    <select style={selectStyle} value={fontSize} onChange={e => { setFontSize(e.target.value); applyFontSize(e.target.value); }}>
                        <option value="small">Small</option>
                        <option value="medium">Medium</option>
                        <option value="large">Large</option>
                    </select>
                </Field>
            </div>
        </div>
    );

    const renderBilling = () => {
        const profileData = profileQuery.data?.data || profileQuery.data;
        const effectiveUser = profileData || user;
        const booksSub = effectiveUser ? getBooksSubscriptionDetails(effectiveUser) : null;
        const isLoadingSub = profileQuery.isLoading && !effectiveUser;
        const isErrorSub = profileQuery.isError && !effectiveUser;

        const billingItems = isLoadingSub
            ? [
                ['Current Plan', 'Loading...'],
                ['Renewal Date', 'Loading...'],
                ['Subscription Status', 'Loading...'],
            ]
            : isErrorSub
                ? [
                    ['Current Plan', 'Unavailable'],
                    ['Renewal Date', 'Unavailable'],
                    ['Subscription Status', 'Unavailable'],
                ]
                : [
                    ['Current Plan', booksSub.planName],
                    ['Renewal Date', booksSub.renewalDate],
                    ['Subscription Status', booksSub.status],
                ];

        return (
            <div style={card}>
                <div style={sectionTitle}>Billing & Subscription</div>
                {isErrorSub && (
                    <p role="alert" style={{ color: '#DC2626', fontSize: '0.793rem', fontWeight: 600, marginTop: 0, marginBottom: '0.9rem' }}>
                        Unable to load subscription details from the server.
                    </p>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.133rem', marginBottom: '1.359rem' }}>
                    {billingItems.map(([lbl, val]) => (
                        <div key={lbl} style={{ background: '#F8FAFC', borderRadius: '12px', padding: '0.906rem 1.133rem', border: '1px solid #E2E8F0' }}>
                            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', marginBottom: '0.317rem' }}>{lbl}</div>
                            <div style={{ fontSize: '0.906rem', fontWeight: 800, color: '#1E293B' }}>{val}</div>
                        </div>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/subscription')}
                    style={{ padding: '0.634rem 1.586rem', background: 'var(--primary-gradient)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontSize: '0.793rem' }}>
                    Upgrade Plan
                </button>
            </div>
        );
    };

    const renderIntegrations = () => (
        <div style={card}>
            <div style={sectionTitle}>Connected Integrations</div>
            <p style={{ fontSize: '0.748rem', color: '#64748B', marginTop: 0, marginBottom: '1rem' }}>
                Third-party app integrations are not yet connected on the server and will be available soon.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.906rem' }}>
                {[
                    { name: 'Google', desc: 'Sync with Google Workspace' },
                    { name: 'Microsoft', desc: 'Sync with Microsoft 365' },
                    { name: 'Slack', desc: 'Send notifications to Slack' },
                    { name: 'WhatsApp', desc: 'Send alerts via WhatsApp' },
                ].map(item => (
                    <div key={item.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.793rem 0.906rem', border: '1px solid #E2E8F0', borderRadius: '12px', background: '#F8FAFC' }}>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <span style={{ fontWeight: 700, color: '#1E293B', fontSize: '0.816rem' }}>{item.name}</span>
                                <span style={{ fontSize: '0.64rem', fontWeight: 700, color: '#64748B', background: '#E2E8F0', padding: '0.12rem 0.45rem', borderRadius: '999px' }}>
                                    Not Connected
                                </span>
                            </div>
                            <div style={{ fontSize: '0.707rem', color: '#94A3B8', marginTop: 2 }}>{item.desc}</div>
                        </div>
                        <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            style={{ padding: '0.363rem 0.906rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#94A3B8', fontWeight: 700, fontSize: '0.725rem', cursor: 'not-allowed' }}
                        >
                            Coming Soon
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );

    const renderAdvanced = () => (
        <div style={card}>
            <div style={sectionTitle}>Advanced Configuration</div>
            <ToggleRow label="Developer Mode" description="Enable detailed error logs and debug tools." checked={toggles.developerMode} onChange={() => handleToggle('developerMode')} />
            {advancedError && (
                <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: '0.68rem 0.906rem', borderRadius: '10px', marginTop: '0.906rem', fontSize: '0.748rem', fontWeight: 600 }}>
                    <AlertCircle size={15} style={{ flexShrink: 0 }} />
                    {advancedError}
                </div>
            )}
            <input
                ref={importFileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleImportFileChange}
            />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.906rem', marginTop: '1.133rem' }}>
                {[
                    { icon: Download, label: 'Backup Settings', desc: 'Download a backup of your configuration.', onClick: () => handleExportSettings(true), disabled: advancedBusy },
                    { icon: UploadCloud, label: 'Restore Data', desc: 'Full account restore requires backend support (Coming Soon).', onClick: undefined, disabled: true },
                    { icon: Download, label: 'Export Settings', desc: 'Export settings as a JSON file.', onClick: () => handleExportSettings(false), disabled: advancedBusy },
                    { icon: UploadCloud, label: 'Import Settings', desc: 'Import settings from a JSON file.', onClick: () => importFileInputRef.current?.click(), disabled: advancedBusy },
                ].map(item => (
                    <button
                        key={item.label}
                        type="button"
                        onClick={item.onClick}
                        disabled={item.disabled}
                        style={{
                            display: 'flex', alignItems: 'flex-start', gap: '0.68rem',
                            padding: '0.906rem', border: '1px solid #E2E8F0', borderRadius: '12px',
                            background: item.disabled ? '#F1F5F9' : '#F8FAFC',
                            cursor: item.disabled ? 'not-allowed' : 'pointer',
                            opacity: item.disabled ? 0.65 : 1,
                            textAlign: 'left',
                        }}
                    >
                        <item.icon size={18} color="#64748B" style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                            <div style={{ fontWeight: 700, color: '#1E293B', fontSize: '0.793rem' }}>{item.label}</div>
                            <div style={{ fontSize: '0.68rem', color: '#94A3B8', marginTop: 2 }}>{item.desc}</div>
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );

    const tabContent = {
        profile:       renderProfile(),
        general:       renderGeneral(),
        security:      renderSecurity(),
        notifications: renderNotifications(),
        appearance:    renderAppearance(),
        billing:       renderBilling(),
        integrations:  renderIntegrations(),
        advanced:      renderAdvanced(),
    };

    /* ══════════════ RENDER ══════════════ */
    return (
        <div style={{ padding: '1.359rem 1.812rem', maxWidth: 1100, margin: '0 auto', fontFamily: "'Inter', sans-serif" }}>

            {/* ── Page header ── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.586rem', flexWrap: 'wrap', gap: '0.906rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.586rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>Settings</h1>
                    <p style={{ color: '#64748B', marginTop: '0.317rem', fontSize: '0.816rem', fontWeight: 500 }}>
                        Manage your application preferences and system configuration.
                    </p>
                </div>
                <button
                    className="accent-action"
                    onClick={handleSave}
                    disabled={mutation.isPending}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '0.453rem',
                        padding: '0.634rem 1.586rem',
                        background: 'var(--primary-gradient)',
                        color: 'white', border: 'none', borderRadius: '10px',
                        fontWeight: 700, cursor: mutation.isPending ? 'not-allowed' : 'pointer',
                        fontSize: '0.793rem', opacity: mutation.isPending ? 0.7 : 1,
                        boxShadow: '0 4px 12px var(--accent-shadow)',
                    }}
                >
                    <Save size={16} />
                    {mutation.isPending ? 'Saving…' : 'Save Changes'}
                </button>
            </div>

            {/* ── Success / Error banners ── */}
            {successMsg && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.566rem', background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', padding: '0.793rem 1.133rem', borderRadius: '12px', marginBottom: '1.133rem', fontSize: '0.793rem', fontWeight: 600 }}>
                    <Check size={16} style={{ flexShrink: 0 }} />
                    {successMsg}
                </div>
            )}
            {mutation.isError && (
                <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.566rem', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', padding: '0.793rem 1.133rem', borderRadius: '12px', marginBottom: '1.133rem', fontSize: '0.793rem', fontWeight: 600 }}>
                    <AlertCircle size={16} style={{ flexShrink: 0 }} />
                    {mutation.error?.message || 'Unable to save settings. Please try again.'}
                </div>
            )}

            {/* ── Tabs ── */}
            <div style={{ display: 'flex', gap: '0.317rem', flexWrap: 'wrap', background: '#F1F5F9', borderRadius: '14px', padding: '0.317rem', marginBottom: '1.586rem' }}>
                {TABS.map(tab => {
                    const active = activeTab === tab.id;
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.408rem',
                                padding: '0.498rem 0.906rem',
                                borderRadius: '10px', border: 'none',
                                background: active ? '#ffffff' : 'transparent',
                                color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                                fontWeight: active ? 700 : 600,
                                fontSize: '0.748rem',
                                cursor: 'pointer',
                                boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                                transition: 'all 0.15s ease',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            <Icon size={15} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* ── Tab content ── */}
            {tabContent[activeTab]}
        </div>
    );
};

export default Settings;
