import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { profileService, accountsService } from '../services';
import { useAuth } from '../context';
import { mergeAccountProfiles } from '../lib/accountProfile';
import { matchesSavedProfile } from './settingsForm';
import Topbar from '../components/Topbar';
import {
    User,
    Wallet,
    Database,
    ArrowLeft,
    Download,
    Upload
} from 'lucide-react';
import '../App.css';

const BasicInfoView = ({ profileQuery, user, token, syncProfile }) => {
    const queryClient = useQueryClient();
    const [isEditing, setIsEditing] = useState(false);
    const [draft, setDraft] = useState({});
    const editableFields = [['name', 'Full Name'], ['business_name', 'Business Name']];
    const validDraft = editableFields.every(([key]) => !Object.hasOwn(draft, key) || Boolean(draft[key].trim()));
    const changes = Object.fromEntries(editableFields
        .filter(([key]) => draft[key]?.trim() && draft[key].trim() !== user[key])
        .map(([key]) => [key, draft[key].trim()]));

    const mutation = useMutation({
        mutationFn: async (payload) => {
            const ensureActiveAccount = () => {
                if (token && localStorage.getItem('books_auth_token') !== token) {
                    throw new Error('The active account changed. Reopen your profile to make changes.');
                }
            };
            ensureActiveAccount();
            await profileService.updateProfile(payload);
            ensureActiveAccount();
            const { data } = await profileQuery.refetch({ throwOnError: true });
            ensureActiveAccount();
            if (!matchesSavedProfile(data, payload)) {
                throw new Error('The server did not confirm the saved profile changes.');
            }
            syncProfile?.(data, token);
        },
        onSuccess: () => {
            setDraft({});
            setIsEditing(false);
            queryClient.invalidateQueries({ queryKey: ['businessProfile'] });
        },
    });

    const handleSave = () => {
        if (!isEditing) {
            mutation.reset();
            setIsEditing(true);
        } else if (validDraft && Object.keys(changes).length) {
            mutation.mutate(changes);
        }
    };

    return (
        <div className="dashboard-tile" style={{ maxWidth: '100%', height: '100%' }}>
            <div className="tile-header" style={{ padding: '0.68rem 0.906rem' }}>
                <div data-tour="profile-basic-heading" className="tile-title" style={{ fontSize: '0.816rem' }}>
                    <User size={18} className="text-blue-600" />
                    Basic Information
                </div>
                <button
                    onClick={handleSave}
                    disabled={!profileQuery.isSuccess || mutation.isPending || (isEditing && (!validDraft || !Object.keys(changes).length))}
                    style={{
                        padding: '0.363rem 0.725rem',
                        background: isEditing ? '#1B6B3A' : 'white',
                        color: isEditing ? 'white' : '#1B6B3A',
                        border: '1px solid #1B6B3A',
                        borderRadius: '6px',
                        fontSize: '0.725rem',
                        fontWeight: 600,
                        cursor: mutation.isPending ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.453rem',
                    }}
                    className="transition"
                >
                    {mutation.isPending ? 'Saving...' : (isEditing ? 'Save' : 'Edit')}
                </button>
            </div>
            <div className="tile-content" style={{ padding: '1.359rem' }}>
                {mutation.isError && <p role="alert" className="text-red-600">{mutation.error.message}</p>}
                {!validDraft && <p role="status">Enter a value or cancel to keep the saved details.</p>}
                {isEditing && <button type="button" onClick={() => { setDraft({}); setIsEditing(false); mutation.reset(); }} disabled={mutation.isPending}>Cancel</button>}
                <div style={{ display: 'flex', gap: '1.812rem', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.453rem' }}>
                        <div style={{
                            width: '100px', height: '100px', borderRadius: '50%', background: '#E2E8F0',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                        }}>
                            <User size={48} color="#64748B" />
                        </div>
                    </div>

                    <div style={{ flex: 1, minWidth: 0, overflowX: "auto" }}>
                        <table className="table-auto border-separate border-spacing-2 border border-gray-400 dark:border-gray-500 w-full" style={{ borderCollapse: 'collapse' }}>
                            <tbody>
                                {editableFields.map(([key, label]) => (
                                    <tr key={key}>
                                        <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px', fontSize: '0.816rem', color: '#64748B' }}>{label}</td>
                                        <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px', fontWeight: 600, color: '#0F172A', fontSize: '0.861rem' }}>
                                            {isEditing ? (
                                                <input aria-label={label} value={draft[key] ?? user[key] ?? ''}
                                                    onChange={e => setDraft({ ...draft, [key]: e.target.value })} />
                                            ) : user[key] || 'Not set'}
                                        </td>
                                    </tr>
                                ))}
                                <tr>
                                    <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px', fontSize: '0.816rem', color: '#64748B' }}>Email Address</td>
                                    <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px', fontWeight: 600, color: '#0F172A', fontSize: '0.861rem' }}>{user.email}</td>
                                </tr>
                                <tr>
                                    <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px', fontSize: '0.816rem', color: '#64748B' }}>Phone</td>
                                    <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px', fontWeight: 600, color: '#0F172A', fontSize: '0.861rem' }}>{user.phone || 'Not set'}</td>
                                </tr>
                                <tr>
                                    <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px', fontSize: '0.816rem', color: '#64748B' }}>Account Type</td>
                                    <td className="border border-gray-300 dark:border-gray-700" style={{ padding: '8px' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.363rem', padding: '0.227rem 0.68rem', background: '#DBEAFE', color: '#1E40AF', borderRadius: '999px', fontSize: '0.77rem', fontWeight: 600 }}>
                                            {user.account_type || 'Not set'}
                                        </span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};


const Profile = () => {
    const navigate = useNavigate();
    const { user: sessionUser, token, isAuthenticated, isSwitchingAccount, syncProfile } = useAuth();
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [activeSection, setActiveSection] = useState('Basic Info');

    const toggleSidebar = () => {
        setSidebarOpen(!sidebarOpen);
    };

    const sidebarItems = [
        { label: 'Basic Info', icon: User },
        { label: 'Account Summary', icon: Wallet },
        { label: 'Data & Backup', icon: Database },
    ];

    // Fetch Profile
    const canLoad = isAuthenticated && !isSwitchingAccount;
    const profileQuery = useQuery({
        queryKey: ['profile'],
        queryFn: profileService.getProfile,
        enabled: canLoad,
    });
    const user = canLoad ? mergeAccountProfiles(sessionUser, profileQuery.data) : {};

    // Fetch Summary
    const { data: summary = {} } = useQuery({
        queryKey: ['account-summary'],
        enabled: canLoad,
        queryFn: async () => {
            // Simplified summary for profile view
            const data = await accountsService.getAccounts();
            const total = data.reduce((sum, acc) => sum + parseFloat(acc.balance), 0);
            return { total };
        }
    });

    const AccountSummaryView = () => (
        <div className="dashboard-tile" style={{ maxWidth: '100%' }}>
            <div className="tile-header" style={{ padding: '0.68rem 0.906rem' }}>
                <div data-tour="profile-summary-heading" className="tile-title" style={{ fontSize: '0.816rem' }}><Wallet size={18} /> Account Summary</div>
            </div>
            <div className="tile-content" style={{ padding: '1.359rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.906rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.68rem', background: '#F8FAFC', borderRadius: '8px' }}>
                        <span style={{ color: '#64748B', fontSize: '0.816rem' }}>Total Combined Balance</span>
                        <span style={{ fontWeight: 700, fontSize: '0.997rem', color: '#0F172A' }}>₹ {(summary.total || 0).toLocaleString()}</span>
                    </div>
                </div>
            </div>
        </div>
    );

    const DataBackupView = () => (
        <div className="dashboard-tile" style={{ maxWidth: '100%' }}>
            <div className="tile-header" style={{ padding: '0.68rem 0.906rem' }}>
                <div data-tour="profile-backup-heading" className="tile-title" style={{ fontSize: '0.816rem' }}><Database size={18} /> Data & Backup</div>
            </div>
            <div className="tile-content" style={{ padding: '1.359rem' }}>
                <div style={{ marginBottom: '1.359rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.453rem', alignItems: 'center' }}>
                        <span style={{ color: '#334155', fontWeight: 500, fontSize: '0.816rem' }}>Cloud Sync Status</span>
                        <span style={{ color: '#166534', fontWeight: 700, fontSize: '0.725rem', background: '#DCFCE7', padding: '0.181rem 0.544rem', borderRadius: '999px' }}>Active</span>
                    </div>
                    <div style={{ fontSize: '0.725rem', color: '#64748B' }}>Your data is securely stored in PostgreSQL.</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                    <button style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.453rem', padding: '0.906rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', cursor: 'pointer' }}>
                        <Download size={24} color="#1B6B3A" />
                        <span style={{ fontWeight: 600, fontSize: '0.77rem' }}>Export All Data</span>
                    </button>
                    <button style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.453rem', padding: '0.906rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', cursor: 'pointer' }}>
                        <Upload size={24} color="#1B6B3A" />
                        <span style={{ fontWeight: 600, fontSize: '0.77rem' }}>Import Records</span>
                    </button>
                </div>
            </div>
        </div>
    );

    if (isSwitchingAccount || (canLoad && profileQuery.isPending)) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <div className="animate-spin" style={{ width: '40px', height: '40px', border: '4px solid #F0FDF4', borderTopColor: '#1B6B3A', borderRadius: '50%' }} />
            </div>
        );
    }

    return (
        <div className={`app-root select-none ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`} style={{ height: '100vh', overflow: 'hidden' }}>
            <Topbar onToggleSidebar={toggleSidebar} isSidebarOpen={sidebarOpen} />
            <div className="app-body" style={{ height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
                <div className="main-content-area" style={{ background: '#F8FAFC', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', padding: '0' }}>
                    <div className="content-scrollable" style={{ overflowY: 'auto' }}>
                        <div className="content-wrapper" style={{ maxWidth: '1000px', margin: '0 auto', padding: '1.359rem 1.812rem', height: '100%' }}>
                            <div style={{ marginBottom: '1.359rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                    <h1 data-tour="profile-heading" style={{ fontSize: '1.586rem', fontWeight: 800, color: '#1E293B', letterSpacing: '-0.02em', marginBottom: '0.227rem', width: 'fit-content' }}>Account Settings</h1>
                                    <p style={{ color: '#64748B', fontSize: '0.816rem' }}>Manage your data and personal information.</p>
                                </div>
                                <button
                                    onClick={() => navigate(-1)}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.453rem',
                                        color: '#64748B',
                                        fontSize: '0.816rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        background: 'transparent',
                                        border: '1px solid #E2E8F0',
                                        padding: '0.453rem 0.906rem',
                                        borderRadius: '8px',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    <ArrowLeft size={18} />
                                    <span>Back</span>
                                </button>
                            </div>

                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '1.812rem',
                                borderBottom: '1px solid #E2E8F0',
                                marginBottom: '1.359rem',
                                paddingBottom: '1px'
                            }}>
                                {sidebarItems.map((item) => (
                                    <button
                                        key={item.label}
                                        data-tour={`profile-tab-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                                        onClick={() => setActiveSection(item.label)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.453rem',
                                            padding: '0.68rem 0',
                                            borderBottom: activeSection === item.label ? '2px solid #1B6B3A' : '2px solid transparent',
                                            background: 'transparent',
                                            color: activeSection === item.label ? '#1B6B3A' : '#64748B',
                                            fontSize: '0.861rem',
                                            fontWeight: activeSection === item.label ? 600 : 500,
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            border: 'none',
                                            transition: 'all 0.2s',
                                            marginBottom: '-1px'
                                        }}
                                    >
                                        <item.icon size={18} strokeWidth={activeSection === item.label ? 2.5 : 2} />
                                        <span>{item.label}</span>
                                    </button>
                                ))}
                            </div>

                            <div style={{ animation: 'fadeIn 0.3s ease-in-out' }}>
                                {profileQuery.isError && <p role="alert" className="text-red-600">Could not refresh your profile. {profileQuery.error.message}</p>}
                                {activeSection === 'Basic Info' && <BasicInfoView
                                    key={token ?? user.id}
                                    profileQuery={profileQuery}
                                    user={user}
                                    token={token}
                                    syncProfile={syncProfile}
                                />}
                                {activeSection === 'Account Summary' && <AccountSummaryView />}
                                {activeSection === 'Data & Backup' && <DataBackupView />}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <style>
                {`
                    @keyframes fadeIn {
                        from { opacity: 0; transform: translateY(5px); }
                        to { opacity: 1; transform: translateY(0); }
                    }
                `}
            </style>
        </div>
    );
};

export default Profile;
