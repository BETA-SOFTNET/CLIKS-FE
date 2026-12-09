import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
    Wallet, 
    Plus, 
    Trash2, 
    Target, 
    CheckCircle2, 
    X, 
    Loader2,
    IndianRupee,
    TrendingUp,
    AlertCircle,
    ArrowRight,
    Sparkles,
    Lock,
    History,
    Search,
    MoreVertical,
    Edit2
} from 'lucide-react';
import { goalWalletService } from '../services';
import { isWalletClaimed } from '../services/goalWalletService';
import { formatEntryDisplayDate, normalizeEntryDate } from '../lib/bookEntry';
import { getWalletDeadline, localDateKey } from '../lib/walletDeadline';
import '../App.css';
import { customConfirm } from '../utils/customConfirm';
import { useCurrency, useAuth } from '../context';

const Segregation = () => {
    const { currency, formatCurrency } = useCurrency();
    const CurrencyIcon = () => (
        <span style={{ fontSize: '1.133rem', fontWeight: '950', fontFamily: 'inherit' }}>
            {currency.symbol}
        </span>
    );
    const queryClient = useQueryClient();
    const { user } = useAuth();
    const uid = user?.id ?? user?.email ?? 'guest';

    const [toast, setToast] = useState(null);
    const showToast = (message, type = 'success') => {
        setToast({ message, type });
    };

    React.useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 3500);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isAddMoneyModalOpen, setIsAddMoneyModalOpen] = useState(false);
    const [selectedWallet, setSelectedWallet] = useState(null);
    const [addAmount, setAddAmount] = useState('');
    const [today, setToday] = useState(localDateKey);
    React.useEffect(() => {
        let timer;
        const updateDay = () => {
            const now = new Date();
            setToday(localDateKey(now));
            const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            timer = setTimeout(updateDay, nextDay - now);
        };
        updateDay();
        return () => clearTimeout(timer);
    }, []);

    const [formData, setFormData] = useState({
        name: '',
        target_amount: '',
        target_date: '',
        description: ''
    });
    const [error, setError] = useState('');

    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [historyWalletId, setHistoryWalletId] = useState(null);
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [editingWalletId, setEditingWalletId] = useState(null);

    React.useEffect(() => {
        const handleGlobalClick = () => setActiveMenuId(null);
        window.addEventListener('click', handleGlobalClick);
        return () => window.removeEventListener('click', handleGlobalClick);
    }, []);
    const [searchTerm, setSearchTerm] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState('all');

    // Fetch Singular Wallet Details & History
    const { data: historyWalletRes, isLoading: isHistoryLoading } = useQuery({
        queryKey: ['purpose-wallet-detail', historyWalletId],
        queryFn: () => goalWalletService.getWallet(historyWalletId),
        enabled: !!historyWalletId
    });
    const historyWallet = historyWalletRes?.data || historyWalletRes || {};

    // Fetch all Purpose Wallets
    const { data: responseData = [], isLoading } = useQuery({
        queryKey: ['purpose-wallets'],
        queryFn: () => goalWalletService.getWallets(),
    });

    const refreshSavedWallet = async (id, payload, message) => {
        await queryClient.invalidateQueries({ queryKey: ['purpose-wallets'] });
        queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
        if (Object.hasOwn(payload, 'target_date')) {
            const state = queryClient.getQueryState(['purpose-wallets']);
            const saved = id == null ? undefined : state?.data?.find(wallet => String(wallet.id) === String(id));
            if (state?.status !== 'success' || !saved || normalizeEntryDate(saved.target_date) !== (payload.target_date ?? '')) {
                showToast("The wallet was saved, but the server did not confirm the target date.", "error");
                return;
            }
        }
        showToast(message);
    };

    // Mutations
    const createMutation = useMutation({
        mutationFn: goalWalletService.createWallet,
        onSuccess: (wallet, payload) => {
            closeCreateModal();
            return refreshSavedWallet(wallet?.id, payload, "New Purpose Wallet established successfully!");
        },
        onError: (err) => {
            showToast(err?.response?.data?.message || "Failed to create new purpose wallet.", "error");
        }
    });

    const addMoneyMutation = useMutation({
        mutationFn: ({ id, amount }) => goalWalletService.addMoney(id, parseFloat(amount)),
        onSuccess: (res, variables) => {
            queryClient.setQueryData(['purpose-wallets'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.map(w => {
                    if (w.id === variables.id) {
                        const newCurrent = parseFloat(w.current_amount || 0) + parseFloat(variables.amount);
                        return { ...w, current_amount: newCurrent };
                    }
                    return w;
                });
            });
            queryClient.invalidateQueries({ queryKey: ['purpose-wallets'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            closeAddMoneyModal();
            showToast("Funds allocated successfully!");
        },
        onError: (err) => {
            showToast(err?.response?.data?.message || "Allocation failed.", "error");
        }
    });

    const claimMutation = useMutation({
        mutationFn: goalWalletService.claimWallet,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['purpose-wallets'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            showToast("Congratulations! Wallet target achieved and claimed successfully!");
        },
        onError: (err) => {
            showToast(err?.response?.data?.message || "Could not claim. Ensure target threshold is reached.", "error");
        }
    });

    const deleteMutation = useMutation({
        mutationFn: goalWalletService.deleteWallet,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['purpose-wallets'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
        }
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => goalWalletService.updateWallet(id, data),
        onSuccess: (updatedWallet, variables) => {
            // Local state immediately updates without requiring a full page refresh
            queryClient.setQueryData(['purpose-wallets'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.map(w => {
                    if (w.id === variables.id) {
                        return {
                            ...w,
                            ...(updatedWallet || {}),
                            target_date: w.target_date,
                            name: variables.data.name || w.name,
                            target_amount: Number(variables.data.target_amount ?? variables.data.targetCap ?? w.target_amount),
                            description: variables.data.description ?? w.description
                        };
                    }
                    return w;
                });
            });
            closeCreateModal();
            return refreshSavedWallet(variables.id, variables.data, "Target wallet updated successfully!");
        },
        onError: (err) => {
            showToast(err?.response?.data?.message || "Failed to update purpose wallet.", "error");
        }
    });

    const handleUpdateWallet = (id, targetCap, extraData = {}) => {
        const cleanCap = Number(targetCap);
        if (isNaN(cleanCap) || cleanCap <= 0) {
            showToast("Target amount must be strictly greater than 0", "error");
            return;
        }
        updateMutation.mutate({
            id,
            data: {
                ...extraData,
                target_amount: cleanCap,
                targetCap: cleanCap
            }
        });
    };

    const existingDate = normalizeEntryDate(responseData.find(wallet => wallet.id === editingWalletId)?.target_date);
    const pastDate = existingDate && existingDate < today ? existingDate : '';
    const targetAmount = formData.target_amount;
    const isTargetAmountValid = Boolean(targetAmount && Number(targetAmount) > 0);
    const isSubmitDisabled = createMutation.isPending || updateMutation.isPending || !targetAmount || Number(targetAmount) <= 0;

    const closeCreateModal = () => {
        setIsCreateModalOpen(false);
        setEditingWalletId(null);
        setFormData({ name: '', target_amount: '', target_date: '', description: '' });
        setError('');
    };


    const openEditModal = (wallet) => {
        if (isWalletClaimed(wallet)) {
            return showToast("Fully claimed wallets cannot be edited.", "error");
        }
        setEditingWalletId(wallet.id);
        const savedDate = normalizeEntryDate(wallet.target_date);
        const roundedTarget = Math.round(parseFloat(wallet.target_amount || 0));
        setFormData({
            name: wallet.name,
            target_amount: roundedTarget > 0 ? roundedTarget.toString() : '',
            target_date: savedDate >= today ? savedDate : '',
            description: wallet.description || ''
        });
        setError('');
        setIsCreateModalOpen(true);
    };

    const openAddMoneyModal = (wallet) => {
        if (isWalletClaimed(wallet)) {
            return showToast("Funds cannot be added to a fully claimed wallet.", "error");
        }
        setSelectedWallet(wallet);
        setIsAddMoneyModalOpen(true);
    };

    const closeAddMoneyModal = () => {
        setIsAddMoneyModalOpen(false);
        setSelectedWallet(null);
        setAddAmount('');
    };

    const handleCreateSubmit = (e) => {
        e.preventDefault();
        if (!targetAmount || Number(targetAmount) <= 0) {
            setError("Target amount must be strictly greater than 0");
            return; // Prevent API post completely
        }
        const amt = Number(targetAmount);
        if (isNaN(amt) || amt <= 0) {
            setError("Target amount must be strictly greater than 0");
            return;
        }
        const { target_date: targetDate, ...fields } = formData;
        if (targetDate && targetDate < localDateKey()) {
            showToast("Choose a target date of today or later.", "error");
            return;
        }
        if (targetDate && targetDate !== existingDate) fields.target_date = targetDate;
        if (!targetDate && existingDate && !pastDate) fields.target_date = null;
        if (editingWalletId) {
            handleUpdateWallet(editingWalletId, amt, fields);
        } else {
            createMutation.mutate({ ...fields, target_amount: amt, targetCap: amt });
        }
    };

    const handleAddSubmit = (e) => {
        e.preventDefault();
        if (!selectedWallet) return;
        const currentSaved = parseFloat(selectedWallet.current_amount || 0);
        const targetCeiling = parseFloat(selectedWallet.target_amount || 0);
        const remainingTarget = Math.max(0, targetCeiling - currentSaved);

        if (!addAmount || Number(addAmount) <= 0) return showToast("Enter a valid allocation amount greater than 0.", "error");
        let amt = parseFloat(addAmount);
        if (isNaN(amt) || amt <= 0) return showToast("Enter a valid allocation amount greater than 0.", "error");

        if (amt > remainingTarget) {
            amt = remainingTarget;
        }

        addMoneyMutation.mutate({ id: selectedWallet.id, amount: amt });
    };

    // Derived Statistics
    const wallets = Array.isArray(responseData) ? responseData : [];
    const activeWallets = wallets.filter(w => !isWalletClaimed(w)).length;
    const totalAllocated = wallets.reduce((sum, w) => sum + parseFloat(w.current_amount || 0), 0);
    const totalTarget = wallets.reduce((sum, w) => sum + parseFloat(w.target_amount || 0), 0);
    const globalProgress = totalTarget > 0 ? Math.round((totalAllocated / totalTarget) * 100) : 0;

    const categoryCounts = React.useMemo(() => {
        let inProgress = 0;
        let targetMet = 0;
        let claimed = 0;

        wallets.forEach(w => {
            const isClaimed = isWalletClaimed(w);
            const saved = parseFloat(w.current_amount || 0);
            const target = parseFloat(w.target_amount || 0);

            if (isClaimed) {
                claimed++;
            } else if (target > 0 && saved >= target) {
                targetMet++;
            } else {
                inProgress++;
            }
        });

        return {
            all: wallets.length,
            inProgress,
            targetMet,
            claimed
        };
    }, [wallets]);

    const filteredWallets = wallets.filter(wallet => {
        // 1. Category Filter
        const isClaimed = isWalletClaimed(wallet);
        const saved = parseFloat(wallet.current_amount || 0);
        const target = parseFloat(wallet.target_amount || 0);
        const isTargetMet = !isClaimed && target > 0 && saved >= target;
        const isInProgress = !isClaimed && (target === 0 || saved < target);

        if (categoryFilter === 'in_progress' && !isInProgress) return false;
        if (categoryFilter === 'target_met' && !isTargetMet) return false;
        if (categoryFilter === 'claimed' && !isClaimed) return false;

        // 2. Search Term Filter
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        return (
            (wallet.name || '').toLowerCase().includes(term) ||
            (wallet.description || '').toLowerCase().includes(term)
        );
    });

    return (
        <div className="segregation-page" style={{ minHeight: '100%', minWidth: 0, boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Main Title Bar */}
            <div className="cliks-responsive-header">
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', marginBottom: '0.68rem', flexWrap: 'wrap' }}>
                        <div data-tour="segregation-header" style={{ display: 'flex', alignItems: 'center', gap: '0.68rem' }}>
                            <div style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '14px',
                                background: 'var(--primary-gradient)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                boxShadow: '0 8px 16px rgba(27, 107, 58, 0.2)'
                            }}>
                                <Target size={24} />
                            </div>
                            <h1 style={{ fontSize: '1.812rem', fontWeight: '850', color: 'var(--text-main, #064E3B)', letterSpacing: '-0.02em', margin: 0 }}>Segregation Wallets</h1>
                        </div>
                        
                        <button 
                            onClick={() => {
                                setShowSearch(!showSearch);
                                if (showSearch) setSearchTerm('');
                            }}
                            style={{
                                background: showSearch ? '#DCF2E4' : 'transparent',
                                border: 'none',
                                color: '#064E3B',
                                cursor: 'pointer',
                                padding: '8px',
                                borderRadius: '10px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.2s ease',
                                marginLeft: '0.453rem'
                            }}
                            title="Search Wallets"
                        >
                            <Search size={22} style={{ opacity: showSearch ? 1 : 0.6 }} />
                        </button>

                        {showSearch && (
                            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginLeft: '0.906rem', animation: 'fadeIn 0.2s ease' }}>
                                <Search size={16} style={{ position: 'absolute', left: '12px', color: '#64748B' }} />
                                <input 
                                    type="text"
                                    placeholder="Search wallets by name or rationale..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    autoFocus
                                    style={{
                                        padding: '0.544rem 1.133rem 0.544rem 2.039rem',
                                        borderRadius: '12px',
                                        border: '1px solid #BBF7D0',
                                        outline: 'none',
                                        fontSize: '0.816rem',
                                        fontWeight: '600',
                                        color: '#1E293B',
                                        width: '260px',
                                        background: 'white',
                                        boxShadow: '0 4px 10px rgba(0,0,0,0.02)'
                                    }}
                                />
                                {searchTerm && (
                                    <button 
                                        onClick={() => setSearchTerm('')}
                                        style={{
                                            position: 'absolute',
                                            right: '10px',
                                            background: 'transparent',
                                            border: 'none',
                                            color: '#94A3B8',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            padding: '2px'
                                        }}
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                    <p style={{ color: '#475569', fontSize: '0.952rem', fontWeight: '500', margin: 0 }}>Create target-based wallets to isolate and secure funds for specific business needs.</p>
                </div>
                <button 
                    data-tour="segregation-create"
                    onClick={() => setIsCreateModalOpen(true)}
                    style={{ 
                        display: 'flex', alignItems: 'center', gap: '0.544rem', 
                        padding: '0.816rem 1.586rem', borderRadius: '14px', 
                        background: 'var(--primary-gradient)', color: 'white', border: 'none',
                        fontWeight: '800', fontSize: '0.906rem', cursor: 'pointer',
                        boxShadow: '0 10px 20px rgba(27, 107, 58, 0.25)',
                        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                >
                    <Plus size={20} strokeWidth={3} />
                    Setup Purpose Wallet
                </button>
            </div>

            {/* Statistics Overhead Panel */}
            <div className="cliks-metrics-grid-4" style={{ marginBottom: '2.266rem' }}>
                {[
                    { label: 'Target Wallets Active', value: activeWallets, icon: Target, color: '#059669', bg: '#ECFDF5' },
                    { label: 'Total Isolated Funds', value: formatCurrency(totalAllocated), icon: CurrencyIcon, color: '#10B981', bg: '#DCF2E4' },
                    { label: 'Goal Completion Target', value: formatCurrency(totalTarget), icon: TrendingUp, color: '#2563EB', bg: '#E0F2FE' },
                    { label: 'Target Accomplishment', value: `${globalProgress}%`, icon: Sparkles, color: '#D97706', bg: '#FEF3C7' }
                ].map((stat, idx) => (
                    <div key={idx} style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        background: 'white', 
                        padding: '1.359rem', 
                        borderRadius: '20px', 
                        border: '1px solid #E2E8F0', 
                        boxShadow: '0 4px 20px -4px rgba(0,0,0,0.02)',
                        minWidth: 0,
                        gap: '0.75rem'
                    }}>
                        <div style={{ minWidth: 0, overflow: 'hidden' }}>
                            <p data-tour={`segregation-stat-heading-${idx}`} style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', margin: '0 0 0.227rem 0', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{stat.label}</p>
                            <h3 style={{ fontSize: '1.359rem', fontWeight: '950', color: '#0F172A', letterSpacing: '-0.02em', margin: 0, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{stat.value}</h3>
                        </div>
                        <div data-tour={`segregation-stat-icon-${idx}`} style={{ width: '48px', height: '48px', borderRadius: '14px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0 }}>
                            <stat.icon size={22} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Container Category Filter Pill Navigation Bar */}
            <div className="cliks-tabs-scroll" style={{ alignItems: 'center', marginBottom: '1.812rem', flexWrap: 'wrap' }}>
                {[
                    { key: 'all', tourKey: 'all', label: `All Containers [${categoryCounts.all}]` },
                    { key: 'in_progress', tourKey: 'in-progress', label: `In Progress [${categoryCounts.inProgress}]` },
                    { key: 'target_met', tourKey: 'target-met', label: `Target Met [${categoryCounts.targetMet}]` },
                    { key: 'claimed', tourKey: 'claimed', label: `Claimed [${categoryCounts.claimed}]` }
                ].map(pill => {
                    const isActive = categoryFilter === pill.key;
                    return (
                        <button
                            data-tour={`segregation-filter-${pill.tourKey}`}
                            key={pill.key}
                            type="button"
                            onClick={() => setCategoryFilter(pill.key)}
                            style={{
                                padding: '0.453rem 1.042rem',
                                borderRadius: '9999px',
                                fontWeight: '800',
                                fontSize: '0.77rem',
                                border: isActive ? 'none' : '1px solid #E2E8F0',
                                background: isActive ? 'var(--primary)' : 'white',
                                color: isActive ? 'white' : '#475569',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                boxShadow: isActive ? '0 4px 12px rgba(6, 78, 59, 0.2)' : 'none',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                            }}
                        >
                            {pill.label}
                        </button>
                    );
                })}
            </div>

            {/* Dynamic Masonry/Grid of Purpose Wallets */}
            {isLoading ? (
                <div style={{ padding: '7.25rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.906rem', color: '#059669' }}>
                    <Loader2 className="animate-spin" size={48} strokeWidth={2.5} />
                    <p style={{ fontWeight: '700', fontSize: '0.997rem' }}>Polishing wallet interfaces...</p>
                </div>
            ) : wallets.length === 0 ? (
                <div style={{ 
                    background: 'white', 
                    borderRadius: '16px', 
                    border: '1px solid #E2E8F0', 
                    padding: 'clamp(1.812rem, 5vh, 3rem) 1.812rem',
                    textAlign: 'center',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.02)'
                }}>
                    <div style={{ 
                        width: '80px', 
                        height: '80px', 
                        borderRadius: '16px', 
                        background: '#F0FDF4', 
                        color: '#059669', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        margin: '0 auto 1.359rem auto' 
                    }}>
                        <Wallet size={36} />
                    </div>
                    <h3 style={{ fontSize: '1.359rem', fontWeight: '850', color: '#1F2937', marginBottom: '0.453rem' }}>No Segregated Wallets</h3>
                    <p style={{ color: '#6B7280', maxWidth: '460px', margin: '0 auto', fontWeight: '500', lineHeight: 1.5 }}>
                        Setup isolated purpose-driven buckets! For example, reserve money sequentially to buy future equipment, specialized stationery, or tax deposits.
                    </p>
                </div>
            ) : filteredWallets.length === 0 ? (
                <div style={{ 
                    background: 'white', 
                    borderRadius: '16px', 
                    border: '1px solid #E2E8F0', 
                    padding: 'clamp(1.812rem, 5vh, 3rem) 1.812rem',
                    textAlign: 'center',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.02)'
                }}>
                    <div style={{ 
                        width: '60px', 
                        height: '60px', 
                        borderRadius: '20px', 
                        background: '#F1F5F9', 
                        color: '#94A3B8', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        margin: '0 auto 1.133rem auto' 
                    }}>
                        <Search size={24} />
                    </div>
                    <h3 style={{ fontSize: '1.133rem', fontWeight: '850', color: '#1F2937', marginBottom: '0.453rem' }}>No Matching Wallets</h3>
                    <p style={{ color: '#6B7280', maxWidth: '380px', margin: '0 auto', fontWeight: '500', fontSize: '0.816rem' }}>
                        We couldn't find any segregated wallets matching "{searchTerm}". Check the spelling or clear the filter.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 360px), 1fr))', gap: '1.586rem' }}>
                    {filteredWallets.map((wallet) => {
                        const isClaimed = Boolean(
                            wallet.isClaimed || 
                            wallet.status === 'completed' || 
                            wallet.status === 'claimed' || 
                            wallet.status === 'FULLY CLAIMED' || 
                            String(wallet.status || '').toLowerCase() === 'completed' ||
                            String(wallet.status || '').toLowerCase() === 'claimed'
                        );
                        const isCompleted = isClaimed;
                        const allocated = parseFloat(wallet.current_amount || 0);
                        const targetCeiling = parseFloat(wallet.target_amount || 0);
                        const percent = targetCeiling > 0 ? Math.round((allocated / targetCeiling) * 100) : 0;
                        const percentage = percent;
                        const pct = Math.min(percentage, 100);
                        const current = allocated;
                        const target = targetCeiling;
                        const targetMet = target > 0 && current >= target;
                        const deadline = getWalletDeadline(wallet.target_date, today, targetMet || isCompleted);
                        const canClaim = targetCeiling > 0 && current >= target && !isCompleted;

                        return (
                            <div key={wallet.id} style={{ 
                                background: 'white', 
                                borderRadius: '16px', 
                                border: '1px solid #E2E8F0', 
                                boxShadow: isCompleted ? 'none' : '0 10px 25px -5px rgba(0,0,0,0.04)', 
                                opacity: isCompleted ? 0.85 : 1,
                                display: 'flex',
                                flexDirection: 'column',
                                transition: 'transform 0.25s ease, box-shadow 0.25s ease',
                                position: 'relative',
                                overflow: 'hidden'
                            }}>
                                {/* Top Border accent */}
                                <div style={{ 
                                    height: '6px', 
                                    background: isCompleted ? '#64748B' : `linear-gradient(90deg, #1B6B3A ${pct}%, #E2E8F0 ${pct}%)` 
                                }} />

                                <div style={{ padding: '1.812rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                                    {/* Header Row */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.133rem' }}>
                                        <div>
                                            <h4 style={{ fontSize: '1.087rem', fontWeight: '850', color: '#1E293B', margin: '0 0 0.227rem 0' }}>{wallet.name}</h4>
                                            <span style={{ 
                                                fontSize: '0.634rem', 
                                                fontWeight: '800', 
                                                textTransform: 'uppercase', 
                                                letterSpacing: '0.05em', 
                                                padding: '0.317rem 0.544rem', 
                                                borderRadius: '8px',
                                                background: isCompleted ? '#F1F5F9' : '#ECFDF5',
                                                color: isCompleted ? '#475569' : '#047857',
                                                display: 'inline-block'
                                            }}>
                                                {isCompleted ? '🎉 FULLY CLAIMED' : targetMet ? '🎯 TARGET MET' : '🌱 GROWING'}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.453rem', alignItems: 'center' }}>
                                            <button 
                                                onClick={() => { setHistoryWalletId(wallet.id); setIsHistoryModalOpen(true); }}
                                                style={{ border: 'none', background: 'transparent', color: '#059669', opacity: 0.6, cursor: 'pointer', padding: '4px', transition: 'opacity 0.2s' }}
                                                onMouseOver={(e) => e.currentTarget.style.opacity = 1}
                                                onMouseOut={(e) => e.currentTarget.style.opacity = 0.6}
                                                title="View Allocation Log"
                                            >
                                                <History size={17} />
                                            </button>
                                            
                                            <div style={{ position: 'relative', display: 'inline-block' }}>
                                                <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setActiveMenuId(activeMenuId === wallet.id ? null : wallet.id);
                                                    }}
                                                    style={{ border: 'none', background: 'transparent', color: '#64748B', opacity: 0.6, cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                                                    onMouseOver={(e) => e.currentTarget.style.opacity = 1}
                                                    onMouseOut={(e) => e.currentTarget.style.opacity = 0.6}
                                                    title="More actions"
                                                >
                                                    <MoreVertical size={18} />
                                                </button>
                                                
                                                {activeMenuId === wallet.id && (
                                                    <div style={{
                                                        position: 'absolute',
                                                        right: 0,
                                                        top: '100%',
                                                        background: 'white',
                                                        borderRadius: '12px',
                                                        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.05)',
                                                        border: '1px solid #E2E8F0',
                                                        padding: '6px',
                                                        zIndex: 100,
                                                        minWidth: '130px',
                                                        textAlign: 'left',
                                                        marginTop: '4px'
                                                    }}>
                                                        {!isClaimed ? (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    openEditModal(wallet);
                                                                    setActiveMenuId(null);
                                                                }}
                                                                style={{
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '8px',
                                                                    width: '100%',
                                                                    padding: '8px 12px',
                                                                    border: 'none',
                                                                    background: 'none',
                                                                    color: '#334155',
                                                                    fontSize: '0.743rem',
                                                                    fontWeight: '700',
                                                                    cursor: 'pointer',
                                                                    borderRadius: '8px',
                                                                    transition: 'background 0.2s'
                                                                }}
                                                                onMouseOver={(e) => e.currentTarget.style.background = '#F1F5F9'}
                                                                onMouseOut={(e) => e.currentTarget.style.background = 'none'}
                                                            >
                                                                <Edit2 size={13} style={{ color: '#059669' }} />
                                                                Edit Wallet
                                                            </button>
                                                        ) : (
                                                            <button
                                                                disabled
                                                                className="opacity-50 cursor-not-allowed pointer-events-none"
                                                                style={{
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: '8px',
                                                                    width: '100%',
                                                                    padding: '8px 12px',
                                                                    border: 'none',
                                                                    background: 'none',
                                                                    color: '#94A3B8',
                                                                    fontSize: '0.743rem',
                                                                    fontWeight: '700',
                                                                    cursor: 'not-allowed',
                                                                    borderRadius: '8px',
                                                                    opacity: 0.5,
                                                                    pointerEvents: 'none'
                                                                }}
                                                                title="Claimed wallets cannot be edited"
                                                            >
                                                                <Edit2 size={13} style={{ color: '#94A3B8' }} />
                                                                Edit (Locked)
                                                            </button>
                                                        )}
                                                        
                                                        <button
                                                            onClick={async (e) => {
                                                                e.stopPropagation();
                                                                setActiveMenuId(null);
                                                                if(await customConfirm("Erase this segregation container forever? Accumulated funds tracking will resolve.")) {
                                                                    deleteMutation.mutate(wallet.id);
                                                                }
                                                            }}
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '8px',
                                                                width: '100%',
                                                                padding: '8px 12px',
                                                                border: 'none',
                                                                background: 'none',
                                                                color: '#EF4444',
                                                                fontSize: '0.743rem',
                                                                fontWeight: '700',
                                                                cursor: 'pointer',
                                                                borderRadius: '8px',
                                                                transition: 'background 0.2s'
                                                            }}
                                                            onMouseOver={(e) => e.currentTarget.style.background = '#FEF2F2'}
                                                            onMouseOut={(e) => e.currentTarget.style.background = 'none'}
                                                        >
                                                            <Trash2 size={13} style={{ color: '#EF4444' }} />
                                                            Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Description */}
                                    <p style={{ color: '#64748B', fontSize: '0.797rem', lineHeight: 1.5, margin: '0 0 1.359rem 0', flex: 1 }}>
                                        {wallet.description || 'No additional descriptions defined.'}
                                    </p>

                                    {/* Metrics breakdown */}
                                    <div style={{ background: '#F8FAFC', padding: '0.906rem 1.133rem', borderRadius: '16px', border: '1px solid #F1F5F9', marginBottom: '1.359rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.363rem' }}>
                                            <span style={{ color: '#64748B', fontSize: '0.725rem', fontWeight: '700' }}>Saved Allocated</span>
                                            <span style={{ color: '#1E293B', fontSize: '0.77rem', fontWeight: '900' }}>{formatCurrency(current)}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ color: '#64748B', fontSize: '0.725rem', fontWeight: '700' }}>Target Ceiling</span>
                                            <span style={{ color: '#1E293B', fontSize: '0.77rem', fontWeight: '900' }}>{formatCurrency(target)}</span>
                                        </div>
                                    </div>

                                    {/* Visual Progression */}
                                    <div style={{ marginBottom: '1.812rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.453rem' }}>
                                            <span style={{ color: '#334155', fontSize: '0.743rem', fontWeight: '800' }}>{deadline.date ? <>Target Date: <time dateTime={deadline.date}>{formatEntryDisplayDate(deadline.date)}</time> · {deadline.label}</> : 'Goal Status'}</span>
                                            <span style={{ color: '#059669', fontSize: '0.797rem', fontWeight: '950' }}>{percentage}%</span>
                                        </div>
                                        <div style={{ height: '8px', borderRadius: '10px', background: '#E2E8F0', overflow: 'hidden' }}>
                                            <div style={{ 
                                                height: '100%', 
                                                width: `${pct}%`, 
                                                background: isCompleted ? '#94A3B8' : 'linear-gradient(90deg, #10B981 0%, #059669 100%)',
                                                borderRadius: '10px',
                                                transition: 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
                                            }} />
                                        </div>
                                    </div>

                                    {/* Interactive Controls */}
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                                        <button
                                            disabled={isClaimed}
                                            onClick={() => openAddMoneyModal(wallet)}
                                            className={isClaimed ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}
                                            style={{ 
                                                padding: '0.77rem', 
                                                borderRadius: '12px', 
                                                border: '1px solid #D1FAE5', 
                                                background: isClaimed ? '#F1F5F9' : '#ECFDF5', 
                                                color: isClaimed ? '#94A3B8' : '#065F46', 
                                                fontWeight: '800', 
                                                fontSize: '0.797rem',
                                                cursor: isClaimed ? 'not-allowed' : 'pointer',
                                                opacity: isClaimed ? 0.5 : 1,
                                                pointerEvents: isClaimed ? 'none' : 'auto',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '0.363rem'
                                            }}
                                        >
                                            <Plus size={16} strokeWidth={3} /> Add Cash
                                        </button>

                                        <button
                                            disabled={!canClaim}
                                            onClick={async () => { if(await customConfirm(`Extract ${formatCurrency(current)} accumulated for "${wallet.name}" into main reserves?`)) claimMutation.mutate(wallet.id); }}
                                            style={{ 
                                                padding: '0.77rem', 
                                                borderRadius: '12px', 
                                                background: canClaim 
                                                    ? 'linear-gradient(135deg, #D97706 0%, #B45309 100%)' 
                                                    : (isCompleted ? '#F1F5F9' : '#F8FAFC'), 
                                                color: canClaim ? 'white' : '#94A3B8', 
                                                fontWeight: '850', 
                                                fontSize: '0.797rem',
                                                cursor: canClaim ? 'pointer' : 'not-allowed',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '0.363rem',
                                                boxShadow: canClaim ? '0 4px 12px rgba(217, 119, 6, 0.25)' : 'none',
                                                border: isCompleted ? 'none' : (canClaim ? 'none' : '1px solid #E2E8F0')
                                            }}

                                        >
                                            {isCompleted ? (
                                                <>
                                                    <CheckCircle2 size={16} color="#059669" /> Claimed
                                                </>
                                            ) : pct < 100 ? (
                                                <>
                                                    <Lock size={14} /> Locked
                                                </>
                                            ) : (
                                                <>
                                                    Claim Goal!
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* SETUP NEW WALLET MODAL */}
            {typeof document !== 'undefined' && createPortal(
                <AnimatePresence>
                    {isCreateModalOpen && (
                        <Motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            onClick={closeCreateModal}
                            style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000, padding: '1.5rem' }}
                        >
                            <Motion.div
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="setup-wallet-modal-title"
                                tabIndex={-1}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ duration: 0.2 }}
                                onClick={e => e.stopPropagation()}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                        e.stopPropagation();
                                        closeCreateModal();
                                    }
                                }}
                                style={{ background: '#FFFFFF', width: '100%', maxWidth: '460px', borderRadius: '24px', padding: '1.75rem', border: '1px solid #E2E8F0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)', maxHeight: '90vh', overflowY: 'auto', outline: 'none' }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                    <h3 id="setup-wallet-modal-title" style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B', margin: 0 }}>{editingWalletId ? 'Edit Target Wallet' : 'Setup Target Wallet'}</h3>
                                    <button type="button" aria-label="Close modal" onClick={closeCreateModal} style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
                                </div>

                                <form onSubmit={handleCreateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Purpose / Item Name</label>
                                        <input 
                                            required 
                                            placeholder="e.g. Office Printer, Future Stock, Buy a Pen" 
                                            value={formData.name} 
                                            onChange={e => setFormData({...formData, name: e.target.value})}
                                            style={{ width: '100%', padding: '0.7rem 0.9rem', borderRadius: '10px', border: '1.5px solid #E2E8F0', outline: 'none', fontWeight: '600', color: '#1E293B', fontSize: '0.88rem', boxSizing: 'border-box' }}
                                        />
                                    </div>

                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Target Cap Amount ({currency.code})</label>
                                        <div style={{ position: 'relative' }}>
                                            <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontWeight: '800', color: '#0F172A' }}>{currency.symbol}</span>
                                            <input 
                                                required 
                                                type="number" 
                                                min="1"
                                                step="1"
                                                placeholder="0" 
                                                value={formData.target_amount} 
                                                onKeyDown={(e) => { 
                                                    if (e.key === '-' || e.key === '.' || e.key === '+' || e.key === 'e' || e.key === 'E') {
                                                        e.preventDefault(); 
                                                    }
                                                }}
                                                onChange={(e) => {
                                                    let val = e.target.value.replace(/[^0-9]/g, '');
                                                    if (val.length > 1 && val.startsWith('0')) {
                                                        val = val.replace(/^0+/, '') || '0';
                                                    }
                                                    setFormData({ ...formData, target_amount: val });
                                                    if (val && Number(val) > 0) {
                                                        setError('');
                                                    } else if (val !== '') {
                                                        setError('Target amount must be greater than 0');
                                                    } else {
                                                        setError('');
                                                    }
                                                }}
                                                style={{ 
                                                    width: '100%', 
                                                    padding: '0.7rem 0.9rem 0.7rem 2rem', 
                                                    borderRadius: '10px', 
                                                    border: (targetAmount !== '' && (!targetAmount || Number(targetAmount) <= 0)) ? '1.5px solid #EF4444' : '1.5px solid #E2E8F0', 
                                                    outline: 'none', 
                                                    fontWeight: '800', 
                                                    fontSize: '0.92rem', 
                                                    color: '#0F172A',
                                                    boxSizing: 'border-box'
                                                }}
                                            />
                                        </div>
                                        {((targetAmount !== '' && Number(targetAmount) <= 0) || error) && (
                                            <p style={{ color: '#EF4444', fontSize: '0.68rem', marginTop: '0.317rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.227rem' }}>
                                                <AlertCircle size={12} />
                                                <span>{error || "Target amount must be greater than 0"}</span>
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="wallet-target-date" style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Target Date (Expiry Date)</label>
                                        <input
                                            id="wallet-target-date"
                                            type="date"
                                            min={today}
                                            value={formData.target_date}
                                            onChange={e => setFormData({ ...formData, target_date: e.target.value })}
                                            aria-describedby={pastDate ? 'wallet-existing-target-date' : undefined}
                                            style={{ width: '100%', minWidth: 0, padding: '0.7rem 0.9rem', borderRadius: '10px', border: '1.5px solid #E2E8F0', fontFamily: 'inherit', color: '#475569', fontSize: '0.88rem', boxSizing: 'border-box' }}
                                        />
                                        {pastDate && (
                                            <p id="wallet-existing-target-date" style={{ color: '#64748B', fontSize: '0.72rem', margin: '0.35rem 0 0' }}>
                                                Current target date: {formatEntryDisplayDate(pastDate)}. Choose a new date to replace it.
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#475569', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Descriptive Notes</label>
                                        <textarea 
                                            rows="3"
                                            placeholder="Brief rationale for this segregation..." 
                                            value={formData.description} 
                                            onChange={e => setFormData({...formData, description: e.target.value})}
                                            style={{ width: '100%', padding: '0.7rem 0.9rem', borderRadius: '10px', border: '1.5px solid #E2E8F0', outline: 'none', resize: 'none', fontFamily: 'inherit', color: '#475569', fontSize: '0.88rem', boxSizing: 'border-box' }}
                                        />
                                    </div>

                                    <button 
                                        type="submit"
                                        disabled={isSubmitDisabled}
                                        className={isSubmitDisabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}
                                        style={{ 
                                            padding: '0.75rem', 
                                            borderRadius: '12px', 
                                            border: 'none', 
                                            background: isSubmitDisabled ? '#94A3B8' : 'var(--primary-gradient)',
                                            color: 'white', 
                                            fontWeight: '800', 
                                            fontSize: '0.88rem', 
                                            marginTop: '0.5rem', 
                                            cursor: isSubmitDisabled ? 'not-allowed' : 'pointer',
                                            boxShadow: isSubmitDisabled ? 'none' : '0 8px 20px rgba(27, 107, 58, 0.2)',
                                            opacity: isSubmitDisabled ? 0.5 : 1,
                                            pointerEvents: isSubmitDisabled ? 'none' : 'auto'
                                        }}
                                    >
                                        {createMutation.isPending || updateMutation.isPending ? <Loader2 className="animate-spin" style={{ margin: '0 auto' }} /> : (editingWalletId ? 'Save Changes' : 'Activate Isolated Container')}
                                    </button>
                                </form>
                            </Motion.div>
                        </Motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            {/* ALLOCATE CASH MODAL */}
            {isAddMoneyModalOpen && selectedWallet && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.3)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '400px', borderRadius: '18px', padding: '2.266rem', border: '1px solid #E2E8F0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.359rem' }}>
                            <h3 style={{ fontSize: '1.133rem', fontWeight: '850', color: '#064E3B', margin: 0 }}>Fund Segregation</h3>
                            <button onClick={closeAddMoneyModal} style={{ border: 'none', background: '#F1F5F9', padding: '0.453rem', borderRadius: '10px', cursor: 'pointer' }}><X size={18} /></button>
                        </div>

                        <div style={{ padding: '0.77rem 0.906rem', background: '#F8FAFC', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.68rem', marginBottom: '1.359rem' }}>
                            <div style={{ background: '#DCF2E4', color: '#059669', padding: '8px', borderRadius: '8px' }}>
                                <Target size={18} />
                            </div>
                            <div>
                                <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '800', textTransform: 'uppercase' }}>Targeting Wallet</span>
                                <p style={{ margin: 0, fontSize: '0.861rem', fontWeight: '800', color: '#1F2937' }}>{selectedWallet.name}</p>
                            </div>
                        </div>

                        <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.359rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: '#64748B', marginBottom: '0.453rem', textTransform: 'uppercase' }}>Allocation Value ({currency.code})</label>
                                <div style={{ position: 'relative' }}>
                                    <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontWeight: '800', color: '#0F172A' }}>{currency.symbol}</span>
                                    <input 
                                        required 
                                        autoFocus
                                        type="number" 
                                        placeholder="100" 
                                        min="1"
                                        step="any"
                                        value={addAmount} 
                                        onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === '+') e.preventDefault(); }}
                                        onChange={e => setAddAmount(e.target.value)}
                                        style={{ width: '100%', padding: '0.816rem 0.997rem 0.816rem 2.039rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '850', fontSize: '1.087rem', color: '#0F172A' }}
                                    />
                                </div>
                                <p style={{ color: '#64748B', fontSize: '0.68rem', margin: '0.453rem 0 0 0', display: 'flex', alignItems: 'center', gap: '0.227rem' }}>
                                    <AlertCircle size={12} /> Money is transferred from standard balances.
                                </p>
                            </div>

                            <button 
                                type="submit"
                                disabled={addMoneyMutation.isLoading || !addAmount || Number(addAmount) <= 0}
                                className={(!addAmount || Number(addAmount) <= 0) ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}
                                style={{ 
                                    padding: '0.997rem', 
                                    borderRadius: '14px', 
                                    border: 'none', 
                                    background: (!addAmount || Number(addAmount) <= 0) ? '#94A3B8' : 'var(--primary-gradient)',
                                    color: 'white', 
                                    fontWeight: '850', 
                                    fontSize: '0.906rem', 
                                    cursor: (addMoneyMutation.isLoading || !addAmount || Number(addAmount) <= 0) ? 'not-allowed' : 'pointer',
                                    boxShadow: (!addAmount || Number(addAmount) <= 0) ? 'none' : '0 8px 20px rgba(27, 107, 58, 0.2)',
                                    opacity: (addMoneyMutation.isLoading || !addAmount || Number(addAmount) <= 0) ? 0.5 : 1,
                                    pointerEvents: (!addAmount || Number(addAmount) <= 0) ? 'none' : 'auto',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.453rem'
                                }}
                            >
                                {addMoneyMutation.isLoading ? <Loader2 className="animate-spin" /> : (
                                    <>
                                        Execute Push <ArrowRight size={18} />
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* ALLOCATION HISTORY MODAL */}
            {isHistoryModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.3)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '18px', padding: '2.266rem', border: '1px solid #E2E8F0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', animation: 'modalIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.359rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.453rem', color: '#064E3B' }}>
                                <History size={20} />
                                <h3 style={{ fontSize: '1.133rem', fontWeight: '850', margin: 0 }}>Allocation Ledger</h3>
                            </div>
                            <button onClick={() => { setIsHistoryModalOpen(false); setHistoryWalletId(null); }} style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.453rem', borderRadius: '10px', cursor: 'pointer' }}>
                                <X size={18} />
                            </button>
                        </div>

                        {isHistoryLoading ? (
                            <div style={{ padding: '2.719rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.906rem', color: '#059669' }}>
                                <Loader2 className="animate-spin" size={32} strokeWidth={2.5} />
                                <p style={{ fontSize: '0.77rem', fontWeight: '700' }}>Compiling transfer logs...</p>
                            </div>
                        ) : (
                            <div>
                                <div style={{ padding: '0.906rem 1.133rem', background: '#F8FAFC', borderRadius: '16px', border: '1px solid #F1F5F9', marginBottom: '1.586rem' }}>
                                    <div style={{ fontSize: '0.634rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: '0.227rem' }}>Selected Wallet</div>
                                    <div style={{ fontSize: '0.997rem', fontWeight: '850', color: '#1E293B', marginBottom: '0.453rem' }}>{historyWallet.name}</div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #E2E8F0', paddingTop: '0.453rem', marginTop: '0.453rem' }}>
                                        <span style={{ fontSize: '0.725rem', color: '#64748B', fontWeight: '700' }}>Total Isolated</span>
                                        <span style={{ fontSize: '0.77rem', fontWeight: '900', color: '#059669' }}>{formatCurrency(parseFloat(historyWallet.current_amount || 0))}</span>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.68rem' }}>
                                    <h4 style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 0.227rem 0' }}>Allocation History</h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.68rem', maxHeight: '280px', overflowY: 'auto', paddingRight: '4px' }}>
                                        {!historyWallet.transactions || historyWallet.transactions.length === 0 ? (
                                            <div style={{ textAlign: 'center', padding: '1.812rem', color: '#94A3B8', border: '2px dashed #F1F5F9', borderRadius: '14px' }}>
                                                <p style={{ margin: 0, fontSize: '0.77rem', fontWeight: '600' }}>No money transfers recorded yet.</p>
                                            </div>
                                        ) : (
                                            historyWallet.transactions.map((tx, idx) => (
                                                <div key={tx.id || idx} style={{ 
                                                    display: 'flex', 
                                                    justifyContent: 'space-between', 
                                                    alignItems: 'center', 
                                                    padding: '0.77rem 0.906rem', 
                                                    background: 'white', 
                                                    border: '1px solid #E2E8F0', 
                                                    borderRadius: '12px'
                                                }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.181rem' }}>
                                                        <div style={{ fontSize: '0.634rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.03em', color: tx.type === 'debit' ? '#DC2626' : '#059669' }}>
                                                            {tx.type === 'debit' ? '🔻 OUT / DEBIT' : '🔹 IN / CREDIT'}
                                                        </div>
                                                        <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '600' }}>
                                                            {tx.created_at ? new Date(tx.created_at).toLocaleString(undefined, {
                                                                day: '2-digit',
                                                                month: 'short',
                                                                year: 'numeric',
                                                                hour: '2-digit',
                                                                minute: '2-digit',
                                                                hour12: true
                                                            }) : 'Record Date missing'}
                                                        </div>
                                                    </div>
                                                    <div style={{ fontSize: '0.861rem', fontWeight: '900', color: tx.type === 'debit' ? '#DC2626' : '#0F172A' }}>
                                                        {tx.type === 'debit' ? '-' : '+'} {formatCurrency(parseFloat(tx.amount || 0))}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* In-app Toast Banner (Bottom-Right UI) */}
            {toast && (
                <div
                    style={{
                        position: 'fixed',
                        bottom: '24px',
                        right: '24px',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.68rem',
                        padding: '0.77rem 1.133rem',
                        background: toast.type === 'error' ? '#FEF2F2' : '#0F172A',
                        color: toast.type === 'error' ? '#991B1B' : '#FFFFFF',
                        border: toast.type === 'error' ? '1px solid #FECACA' : '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '14px',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25), 0 8px 10px -6px rgba(0, 0, 0, 0.2)',
                        fontWeight: 600,
                        fontSize: '0.816rem',
                        maxWidth: '400px'
                    }}
                >
                    {toast.type === 'error' ? (
                        <AlertCircle size={18} style={{ color: '#EF4444', flexShrink: 0 }} />
                    ) : (
                        <CheckCircle2 size={18} style={{ color: '#10B981', flexShrink: 0 }} />
                    )}
                    <span style={{ flex: 1, lineHeight: '1.4' }}>{toast.message}</span>
                    <button
                        onClick={() => setToast(null)}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: 'inherit',
                            cursor: 'pointer',
                            padding: '2px',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: 0.7
                        }}
                    >
                        <X size={15} />
                    </button>
                </div>
            )}
        </div>
    );
};

export default Segregation;
