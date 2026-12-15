import React, { useState, useCallback, useEffect, useRef } from 'react';
import BookEntryDialog from './BookEntryDialog';
import { BOOK_ENTRY_EVENT, extractBookEntries, findMatchingTransaction, normalizeBookEntry, refreshBookEntryViews } from '../lib/bookEntry';
import StorageCard, { STORAGE_PATH } from './StorageCard';
import { detectWorkspaceFromPath, persistWorkspace, resolveSubscriptionWorkspace } from '../lib/workspaceContext';
import { getBooksSubscriptionDetails } from '../utils/subscriptionUtils';
import { Tooltip } from './common';
import {
    Home,
    Compass,
    LayoutDashboard,
    BarChart3,
    TrendingUp,
    TrendingDown,
    Wallet,
    CreditCard,
    CalendarClock,
    PiggyBank,
    LineChart,
    Banknote,
    Settings,
    ChevronDown,
    ChevronRight,
    ChevronUp,
    DollarSign,
    ShoppingCart,
    Calculator,
    Calendar,
    CalendarDays,
    Target,
    Plus,
    Bell,
    Users,
    UserCheck,
    Eye,
    ArrowLeftRight,
    Receipt,
    BookOpen,
    Layers,
    Split,
    HelpCircle,
    Crown,
    // Finance icons
    Building2,
    Gift,
    Coins,
    Star,
    Send,
    Landmark,
    History,
    Smartphone,
    FileCheck,
    AlertCircle,
    Shield,
    Heart,
    Tag,
    UserPlus,
    // Social & Public icons
    Gamepad2,
    UsersRound,
    Handshake,
    Rocket,
    Bitcoin,
    Bot,
    Briefcase,
    Package,
    Grid3X3,
    ArrowDownRight,
    ArrowUpRight
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useCurrency } from '../context';
import { useQueryClient } from '@tanstack/react-query';
import { incomeService, expensesService, transactionsService } from '../services';
import '../App.css';

const SHOW_RENEWALS_MENU = false;
const SHOW_BETA_CLUB_UI = true;

const CrownIcon = () => {
    const canvasRef = React.useRef(null);

    React.useEffect(() => {
        const img = new Image();
        img.src = '/crown_icon.png';
        img.onload = () => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);
            
            try {
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imgData.data;
                const targetColor = { r: 27, g: 107, b: 58 };
                
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    
                    if (r > 150 && g > 150 && b > 150) {
                        data[i + 3] = 0;
                    } else {
                        data[i] = targetColor.r;
                        data[i + 1] = targetColor.g;
                        data[i + 2] = targetColor.b;
                    }
                }
                ctx.putImageData(imgData, 0, 0);
            } catch (e) {
                console.error(e);
            }
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            style={{
                width: '20px',
                height: '20px',
                objectFit: 'contain',
                display: 'block'
            }}
        />
    );
};

const BOOK_ENTRY_CATEGORIES = {
    income: ['Sales & Revenue', 'Consulting & Services', 'Investments', 'Salary', 'Rental Income', 'Other Income'],
    expense: ['Office Rent', 'Utilities & Bills', 'Supplies & Hardware', 'Staff & Payroll', 'Travel & Fuel', 'Food & Refreshments', 'Other Expense'],
};
const BOOK_ENTRY_MODES = ['UPI', 'Bank Transfer', 'Cash', 'Credit Card', 'Debit Card', 'Cheque', 'Other'];

const Sidebar = ({ isOpen, onReferralClick, onItemClick, onLogoClick }) => {
    const { user } = useAuth();
    const routeLocation = useLocation();
    const location = routeLocation.pathname === STORAGE_PATH
        ? routeLocation.state?.storageBackground ?? routeLocation
        : routeLocation;
    const navigate = useNavigate();

    // Determine active item based on path
    const getActiveItemFromPath = (path, search) => {
        if (path.includes('/payments/transaction')) return 'Transaction';
        if (path.includes('/payments/segregation')) return 'Segregation';
        if (path.includes('/payments/planner') || path.includes('/payments/plan')) return 'Planner';
        if (path === '/payments/wallet' || path.includes('/payments/wallet/')) return 'Wallet';

        if (path.includes('/books/dashboard')) return 'Dashboard';
        if (path.includes('/books/accounting') || path.includes('/finance/accounts')) return 'Accounts';
        if (path.includes('/books/purchase-details') || path.includes('/payments/loyalty') || path.includes('/payments/rewards-offers') || path.includes('/payments/rewards')) return 'Purchases';
        if (path.includes('/books/income') || path.includes('/finance/income')) return 'Income';
        if (path.includes('/books/expense') || path.includes('/finance/expenses')) return 'Expense';
        if (path.includes('/books/renewals') || path === '/renewals') return 'Renewals';
        if (path.includes('/books/people') || path.includes('/payments/people')) return 'People';
        if (path.includes('/books/split-collect') || path.includes('/books/split-expense') || path.includes('/payments/split-collect') || path.includes('/payments/split-expense')) return 'Split & Collect';
        if (path === '/books' || path === '/books/' || path.includes('/books/report')) return 'Report';
        if (path.includes('/books/financial-calculators') || path.includes('/books/calculators')) return 'Falc';
        if (path.includes('/books/settings')) return 'Settings';
        if (path.includes('/books/faq')) return 'Help & Support';
        if (path.includes('/ca')) return 'FIN-PRO';
        if (path === '/auditor') return 'Audit';

        if (path.startsWith('/public') || path.startsWith('/social')) {
            const params = new URLSearchParams(search);
            const qpage = params.get('page');
            // Support /social/:page path-based routing
            if (path === '/social/beta-club') return 'PARTNER LAUNCH DESK';
            if (path === '/social/meetup') return 'PARTNER LAUNCH DESK';
            if (path === '/social/trading') return 'Trading Docs';
            // Legacy ?page= query param support
            if (qpage === 'investors') return 'PARTNER LAUNCH DESK';
            if (qpage === 'meetup') return 'PARTNER LAUNCH DESK';
            if (qpage === 'trading') return 'Trading Docs';
        }

        return 'Dashboard';
    };

    const queryClient = useQueryClient();
    const { currency } = useCurrency();
    const [isAddBookModalOpen, setIsAddBookModalOpen] = useState(false);
    const [editingBookId, setEditingBookId] = useState(null);
    const [bookEntryError, setBookEntryError] = useState('');
    const editingBookOriginalRef = useRef(null);
    const [bookModalType, setBookModalType] = useState('income'); // 'income' | 'expense'
    const [bookTxForm, setBookTxForm] = useState({
        title: '',
        amount: '',
        category: 'Sales & Revenue',
        payment_mode: 'UPI',
        date: new Date().toISOString().split('T')[0],
        notes: '',
    });
    const [isSubmittingBookTx, setIsSubmittingBookTx] = useState(false);
    const entryCategories = BOOK_ENTRY_CATEGORIES[bookModalType];

    const openBookTxModal = useCallback((type, record) => {
        if (type !== 'income' && type !== 'expense') return;
        const entry = record ? normalizeBookEntry(record, type) : null;
        setBookModalType(type);
        setEditingBookId(entry?.id ?? null);
        editingBookOriginalRef.current = entry?.id != null ? {
            ...entry,
            type,
            transactionOnly: record?.transactionOnly,
            additional: record?.additional,
            recordId: entry.id,
        } : null;
        setBookEntryError('');
        setBookTxForm({
            title: entry?.title ?? '',
            amount: entry?.amount ?? '',
            category: entry ? entry.category : (type === 'income' ? 'Sales & Revenue' : 'Office Rent'),
            payment_mode: entry ? entry.paymentMethod : 'UPI',
            date: entry ? entry.date : new Date().toISOString().slice(0, 10),
            notes: entry?.notes || entry?.reference || '',
            recurring: entry?.recurring ?? false,
        });
        setIsAddBookModalOpen(true);
    }, []);

    useEffect(() => {
        const onEntry = ({ detail }) => openBookTxModal(detail?.type, detail?.record);
        window.addEventListener(BOOK_ENTRY_EVENT, onEntry);
        return () => window.removeEventListener(BOOK_ENTRY_EVENT, onEntry);
    }, [openBookTxModal]);

    const handleSaveBookTx = async (e) => {
        e.preventDefault();
        const amt = parseFloat(bookTxForm.amount);
        if (isNaN(amt) || amt <= 0) {
            alert('Please enter a valid amount greater than 0.');
            return;
        }
        if (!bookTxForm.title.trim()) {
            alert('Please enter a description.');
            return;
        }

        setIsSubmittingBookTx(true);
        setBookEntryError('');
        try {
            const title = bookTxForm.title.trim();
            const isIncome = bookModalType === 'income';
            const isEdit = editingBookId !== null;
            const ledgerFields = {
                title,
                category: bookTxForm.category,
                amount: amt,
                date: bookTxForm.date,
                notes: bookTxForm.notes,
            };
            const entryPayload = {
                ...ledgerFields,
                name: title,
                description: title,
                payment_mode: bookTxForm.payment_mode,
                payment_method: bookTxForm.payment_mode,
                ...(isIncome && { source: title, recurring: Boolean(bookTxForm.recurring) }),
            };
            if (editingBookOriginalRef.current?.transactionOnly) {
                await transactionsService.updateTransaction(editingBookOriginalRef.current.transactionId, {
                    ...ledgerFields,
                    ...(editingBookOriginalRef.current.additional && { title: `[Add] ${title}`, name: `[Add] ${title}` }),
                    payment_mode: bookTxForm.payment_mode,
                    payment_method: bookTxForm.payment_mode,
                });
                refreshBookEntryViews(queryClient, { type: bookModalType, action: 'update' });
                setIsAddBookModalOpen(false);
                return;
            }
            const createEntry = isIncome ? incomeService.createIncome : expensesService.createExpense;
            const updateEntry = isIncome ? incomeService.updateIncome : expensesService.updateExpense;
            const response = isEdit
                ? await updateEntry(editingBookId, entryPayload)
                : await createEntry(entryPayload);

            let recordsRefreshed = false;
            try {
                const receipt = normalizeBookEntry(response, bookModalType);
                const savedId = isEdit ? editingBookId : receipt.id;
                const queryKey = [isIncome ? 'income' : 'expenses'];
                await queryClient.cancelQueries({ queryKey });
                const records = await queryClient.fetchQuery({
                    queryKey,
                    queryFn: isIncome ? incomeService.getIncome : expensesService.getExpenses,
                    staleTime: 0,
                    retry: false,
                });
                recordsRefreshed = true;
                const saved = savedId == null ? undefined : extractBookEntries(records, bookModalType)
                    .map(record => normalizeBookEntry(record, bookModalType))
                    .find(record => String(record.id) === String(savedId));
                const fields = {
                    title,
                    category: ledgerFields.category,
                    amount: amt,
                    date: ledgerFields.date,
                    paymentMethod: bookTxForm.payment_mode,
                };
                const missing = Object.keys(fields).filter(key => {
                    if (key === 'amount') {
                        return saved?.amount == null || Math.abs(Number(saved.amount) - Number(fields.amount)) > 0.001;
                    }
                    return String(saved?.[key] ?? '').trim() !== String(fields[key] ?? '').trim();
                });
                const expectedNotes = String(bookTxForm.notes || '').trim();
                const actualNotes = String(saved?.notes || (expectedNotes ? saved?.reference : '') || '').trim();
                if (actualNotes !== expectedNotes) {
                    missing.push('notes');
                }
                if (!saved || missing.length) {
                    const reason = saved ? `Fields could not be verified: ${missing.join(', ')}.` : 'The record could not be found.';
                    const persistenceError = `The server accepted the save, but its record list did not confirm the details. ${reason}`;
                    refreshBookEntryViews(queryClient, { type: bookModalType, recordsRefreshed, amount: amt, action: isEdit ? 'update' : 'create' });
                    setBookEntryError(persistenceError);
                    window.alert(persistenceError);
                    return;
                }

                const txPayload = {
                    ...ledgerFields,
                    payment_mode: bookTxForm.payment_mode,
                    payment_method: bookTxForm.payment_mode,
                    type: isIncome ? 'Income' : 'Expense',
                };
                if (isEdit) {
                    const transactions = await queryClient.fetchQuery({
                        queryKey: ['transactions'],
                        queryFn: () => transactionsService.getTransactions(),
                        staleTime: 0,
                    });
                    const matched = findMatchingTransaction(transactions, {
                        ...editingBookOriginalRef.current,
                        requireUnique: true,
                    });
                    if (matched?.id == null) throw new Error('No unique matching transaction was found.');
                    const matchedTitle = matched.title || matched.name || '';
                    await transactionsService.updateTransaction(matched.id, matchedTitle.startsWith('[Add] ')
                        ? { ...txPayload, title: `[Add] ${title}`, name: `[Add] ${title}` }
                        : txPayload);
                } else {
                    const transactions = await queryClient.fetchQuery({
                        queryKey: ['transactions'],
                        queryFn: () => transactionsService.getTransactions(),
                        staleTime: 0,
                    });
                    const transactionId = saved.transactionId ?? receipt.transactionId;
                    const matched = findMatchingTransaction(transactions, {
                        type: bookModalType,
                        title,
                        amount: amt,
                        date: ledgerFields.date,
                        transactionId,
                        recordId: saved.id,
                        requireUnique: true,
                    });
                    if (transactionId != null && !matched) {
                        throw new Error('The saved entry references a transaction that could not be found.');
                    }
                    if (transactionId == null && !matched) await transactionsService.createTransaction(txPayload);
                }
            } catch (error) {
                window.alert(`Transaction history could not be synchronized. ${error?.message || ''}`);
            }

            refreshBookEntryViews(queryClient, { type: bookModalType, recordsRefreshed, amount: amt, action: isEdit ? 'update' : 'create' });
            editingBookOriginalRef.current = null;
            setIsAddBookModalOpen(false);
        } catch (err) {
            setBookEntryError(err?.message || 'Unable to save this entry.');
        } finally {
            setIsSubmittingBookTx(false);
        }
    };

    const [selectedItem, setActiveItem] = useState(getActiveItemFromPath(location.pathname, location.search));
    const referralActive = /^\/(books|payments|social)\/referral\/*$/i.test(location.pathname);
    const activeItem = referralActive ? 'Refer & Earn' : selectedItem;
    // Update active item when location changes
    React.useEffect(() => {
        const newItem = getActiveItemFromPath(location.pathname, location.search);
        setActiveItem(newItem);
    }, [location.pathname, location.search]);

    // Books Section State (from snippet)
    const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

    if (isOpen !== prevIsOpen) {
        setPrevIsOpen(isOpen);
    }

    const handleItemClick = (label, path) => {
        setActiveItem(label);
        if (path) navigate(path);
        if (onItemClick) onItemClick();
    };

    // Determine active workspace (persisted across /subscription and /subscription/all-plans)
    const detectedWorkspace = detectWorkspaceFromPath(location.pathname);
    useEffect(() => {
        if (detectedWorkspace) {
            persistWorkspace(detectedWorkspace);
        }
    }, [detectedWorkspace]);

    const isSubscriptionRoute = location.pathname === '/subscription' || location.pathname.startsWith('/subscription/');
    const subscriptionWorkspace = isSubscriptionRoute ? resolveSubscriptionWorkspace(location) : null;

    const showFinanceSidebar = detectedWorkspace === 'payments' || subscriptionWorkspace === 'payments';
    const showBooksSidebar = detectedWorkspace === 'books' || subscriptionWorkspace === 'books';
    const showPublicSidebar = detectedWorkspace === 'social' || subscriptionWorkspace === 'social';


    return (
        <aside className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
            <div className="sidebar-header">
                <div 
                    className="brand-logo" 
                    data-tour="sidebar-product-launcher"
                    onClick={onLogoClick}
                    role="button"
                    tabIndex={0}
                    aria-label="Open Product Launcher"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (onLogoClick) onLogoClick();
                        }
                    }}
                    style={{ 
                        background: 'var(--accent-sidebar)',
                        padding: '1px', 
                        borderRadius: '6px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        width: '28px', 
                        height: '28px', 
                        boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
                        cursor: 'pointer',
                        transition: 'transform 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                >
                    <Grid3X3 size={18} style={{ color: 'var(--accent-ink)' }} />
                </div>
                <h2 className="app-title">CLIKS</h2>
            </div>

            <div className="sidebar-scroll-container" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto', overflowX: 'hidden' }}>
                <nav className="sidebar-nav" style={{ flex: 'none', overflowY: 'visible', padding: '0.5rem 0.68rem 0.65rem' }}>
                {showFinanceSidebar && (
                    <>
                        {/* 1. Add Transaction */}
                        <button
                            data-tour="sidebar-payments-add-tx"
                            onClick={() => {
                                navigate('/payments/transactions?add=true');
                                if (typeof window !== 'undefined') {
                                    window.dispatchEvent(new CustomEvent('open-add-transaction'));
                                }
                            }}
                            style={{
                                width: 'calc(100% - 1.812rem)',
                                margin: '0.453rem 0.906rem 1.359rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.453rem',
                                padding: '0.589rem 0.906rem',
                                background: 'var(--primary-gradient)',
                                color: '#FFFFFF',
                                borderRadius: '10px',
                                border: 'none',
                                cursor: 'pointer',
                                fontWeight: '800',
                                fontSize: '0.743rem',
                                boxShadow: '0 3px 10px rgba(27, 107, 58, 0.18)',
                                transition: 'all 0.2s ease',
                                flexShrink: 0
                            }}
                            onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                            onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                        >
                            <Plus size={15} strokeWidth={3} /> Add Transaction
                        </button>

                        {/* 2. People */}
                        <button
                            data-tour="sidebar-people"
                            className={`sidebar-item ${activeItem === 'People' ? 'active' : ''}`}
                            onClick={() => handleItemClick('People', '/payments/people')}
                        >
                            <div className="flex items-center gap-3">
                                <Users size={20} style={{ color: activeItem === 'People' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">People</span>
                            </div>
                        </button>

                        {/* 3. Transaction */}
                        <button
                            data-tour="sidebar-transactions"
                            className={`sidebar-item ${activeItem === 'Transaction' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Transaction', '/payments/transactions')}
                        >
                            <div className="flex items-center gap-3">
                                <CreditCard size={20} style={{ color: activeItem === 'Transaction' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Transaction</span>
                            </div>
                        </button>

                        {/* 4. Segregation */}
                        <button
                            data-tour="sidebar-segregation"
                            className={`sidebar-item ${activeItem === 'Segregation' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Segregation', '/payments/segregation')}
                        >
                            <div className="flex items-center gap-3">
                                <Target size={20} style={{ color: activeItem === 'Segregation' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Segregation</span>
                            </div>
                        </button>

                        {/* 5. Split & Collect */}
                        <button
                            data-tour="sidebar-split-collect"
                            className={`sidebar-item ${activeItem === 'Split & Collect' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Split & Collect', '/payments/split-collect')}
                        >
                            <div className="flex items-center gap-3">
                                <Split size={20} style={{ color: activeItem === 'Split & Collect' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Split & Collect</span>
                            </div>
                        </button>

                        {/* 6. Planner */}
                        <button
                            data-tour="sidebar-planner"
                            className={`sidebar-item ${activeItem === 'Planner' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Planner', '/payments/planner')}
                        >
                            <div className="flex items-center gap-3">
                                <Calendar size={20} style={{ color: activeItem === 'Planner' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Planner</span>
                            </div>
                        </button>
                    </>
                )}

                {showBooksSidebar && (
                    <>
                        {/* 1. Dashboard */}
                        <button
                            className={`sidebar-item ${activeItem === 'Dashboard' || activeItem === 'Books Dashboard' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Dashboard', '/books/dashboard')}
                        >
                            <div className="flex items-center gap-3">
                                <Home size={20} style={{ color: (activeItem === 'Dashboard' || activeItem === 'Books Dashboard') ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Dashboard</span>
                            </div>
                        </button>

                        {/* Action Buttons: Add Income & Add Expense */}
                        <div data-tour="sidebar-books-quick-entry" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem', margin: '0.15rem 0.5rem 0.45rem 0.5rem' }}>
                            <button
                                data-tour="sidebar-quick-income"
                                onClick={() => openBookTxModal('income')}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.25rem',
                                    padding: '0.45rem 0.25rem',
                                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                                    color: '#FFFFFF',
                                    borderRadius: '8px',
                                    border: 'none',
                                    cursor: 'pointer',
                                    fontWeight: '800',
                                    fontSize: '0.72rem',
                                    boxShadow: '0 2px 8px rgba(16, 185, 129, 0.22)',
                                    transition: 'all 0.2s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                                onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                                title="Add Income"
                            >
                                <Plus size={12} strokeWidth={3} /> Add Income
                            </button>
                            <button
                                data-tour="sidebar-quick-expense"
                                onClick={() => openBookTxModal('expense')}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.25rem',
                                    padding: '0.45rem 0.25rem',
                                    background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
                                    color: '#FFFFFF',
                                    borderRadius: '8px',
                                    border: 'none',
                                    cursor: 'pointer',
                                    fontWeight: '800',
                                    fontSize: '0.72rem',
                                    boxShadow: '0 2px 8px rgba(239, 68, 68, 0.22)',
                                    transition: 'all 0.2s ease',
                                    whiteSpace: 'nowrap'
                                }}
                                onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                                onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                                title="Add Expense"
                            >
                                <Plus size={12} strokeWidth={3} /> Add Expense
                            </button>
                        </div>

                        {/* Divider Line */}
                        <div style={{ flex: 'none', height: '1px', background: '#E2E8F0', margin: '4px 0.68rem 10px', opacity: 0.6 }} />
                        {/* 2. Accounts */}
                        <button
                            data-tour="sidebar-accounts"
                            className={`sidebar-item ${activeItem === 'Accounts' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Accounts', '/books/accounting')}
                        >
                            <div className="flex items-center gap-3">
                                <Calculator size={20} style={{ color: activeItem === 'Accounts' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Accounts</span>
                            </div>
                        </button>

                        {/* 3. Income */}
                        <button
                            data-tour="sidebar-income"
                            className={`sidebar-item ${activeItem === 'Income' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Income', '/books/income')}
                        >
                            <div className="flex items-center gap-3">
                                <Banknote size={20} style={{ color: activeItem === 'Income' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Income</span>
                            </div>
                        </button>

                        {/* 4. Expense */}
                        <button
                            data-tour="sidebar-expenses"
                            className={`sidebar-item ${activeItem === 'Expense' || activeItem === 'Expenses' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Expense', '/books/expenses')}
                        >
                            <div className="flex items-center gap-3">
                                <TrendingDown size={20} style={{ color: (activeItem === 'Expense' || activeItem === 'Expenses') ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Expense</span>
                            </div>
                        </button>

                        {/* 5. Purchases */}
                        <button
                            data-tour="sidebar-purchases"
                            className={`sidebar-item ${activeItem === 'Purchases' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Purchases', '/books/purchase-details')}
                        >
                            <div className="flex items-center gap-3">
                                <ShoppingCart size={20} style={{ color: activeItem === 'Purchases' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Purchases</span>
                            </div>
                        </button>

                        {/* Renewals temporarily hidden from Books navigation. */}
                        {SHOW_RENEWALS_MENU && (
                            <button
                                data-tour="sidebar-renewals"
                                className={`sidebar-item ${activeItem === 'Renewals' ? 'active' : ''}`}
                                onClick={() => handleItemClick('Renewals', '/books/renewals')}
                            >
                                <div className="flex items-center gap-3">
                                    <CalendarClock size={20} style={{ color: activeItem === 'Renewals' ? '#ffffff' : 'var(--accent-ink)' }} />
                                    <span className="sidebar-label">Renewals</span>
                                </div>
                            </button>
                        )}

                        {/* 7. Falc */}
                        <button
                            data-tour="sidebar-financial-calculators"
                            className={`sidebar-item ${activeItem === 'Falc' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Falc', '/books/financial-calculators')}
                        >
                            <div className="flex items-center gap-3">
                                <Calculator size={20} style={{ color: activeItem === 'Falc' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Falc</span>
                            </div>
                        </button>

                        {/* 8. Report */}
                        <button
                            data-tour="sidebar-report"
                            className={`sidebar-item ${activeItem === 'Report' ? 'active' : ''}`}
                            onClick={() => handleItemClick('Report', '/books')}
                        >
                            <div className="flex items-center gap-3">
                                <BarChart3 size={20} style={{ color: activeItem === 'Report' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span className="sidebar-label">Report</span>
                            </div>
                        </button>

                        <div style={{ height: '1px', background: '#E2E8F0', margin: '0.227rem 0.68rem' }} />

                        
                    </>
                )}

                {showPublicSidebar && (
                    <div style={{ paddingTop: '1.359rem' }}>
                        {/* PARTNER LAUNCH DESK */}
                        <button
                            className={`sidebar-item sidebar-item-pld ${(activeItem === 'PARTNER LAUNCH DESK') ? 'active' : ''}`}
                            onClick={() => handleItemClick('PARTNER LAUNCH DESK', '/social/meetup')}
                        >
                            <div className="flex items-center" style={{ gap: '6px', minWidth: 0, flex: 1 }}>
                                <UsersRound size={14} strokeWidth={2} />
                                <span
                                    className="sidebar-label"
                                    style={{
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    PARTNER LAUNCH DESK
                                </span>
                            </div>
                            <span
                                className="sidebar-pld-badge"
                                style={{
                                    marginLeft: '4px',
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap',
                                    padding: '1.5px 5px',
                                    borderRadius: '999px',
                                    backgroundColor: '#FFFBEB',
                                    color: '#C27832',
                                    border: '1px solid rgba(217, 119, 6, 0.22)',
                                    fontSize: '0.56rem',
                                    fontWeight: 600,
                                    lineHeight: 1.25,
                                }}
                            >
                                Coming Soon
                            </span>
                        </button>

                        {/* Trading Docs */}
                        <button
                            className={`sidebar-item ${activeItem === 'Trading Docs' ? 'active' : ''}`}
                            data-tour="social-trading-dock"
                            onClick={() => handleItemClick('Trading Docs', '/social/trading')}
                        >
                            <div className="flex items-center gap-3" style={{ minWidth: 0, flex: 1 }}>
                                <LineChart size={20} style={{ color: activeItem === 'Trading Docs' ? '#ffffff' : 'var(--accent-ink)' }} />
                                <span
                                    className="sidebar-label"
                                    style={{
                                        fontWeight: activeItem === 'Trading Docs' ? '800' : 'inherit',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    Trading Docs
                                </span>
                            </div>
                        </button>
                        <div style={{ height: '1px', backgroundColor: '#E2E8F0', margin: '10px 0.68rem', opacity: 0.6 }} />
                    </div>
                )}


                </nav>
                <div style={{ flex: 1 }} />
            </div>

            {/* Refer & Earn Block */}
            <div style={{ padding: '0 0.77rem', marginBottom: '0.35rem', flexShrink: 0 }}>
                <button
                    data-tour="sidebar-refer-earn"
                    className="cliks-referral-trigger"
                    aria-current={referralActive ? 'page' : undefined}
                    onClick={() => onReferralClick?.()}
                >
                    <Gift size={18} strokeWidth={2.5} style={{ color: '#8B5CF6', flexShrink: 0 }} />
                    <span>Refer &amp; Earn</span>
                </button>
            </div>

            {/* Fixed Sidebar Footer */}
            <div data-tour="sidebar-footer-system" className="sidebar-footer-container">
                <StorageCard />
                {/* Subscription Badge: BOOKS dynamic subscription card (FIN-PRO temporarily hidden) */}
                {(() => {
                    const { planName: planLabel, remainingDays } = getBooksSubscriptionDetails(user);

                    return (
                        <div
                            data-tour="sidebar-finpro-subscription"
                            style={{
                                width: '100%',
                                padding: '0.5rem 0.65rem',
                                background: '#0f172a',
                                color: '#FFFFFF',
                                border: '1px solid #1e293b',
                                borderRadius: '12px',
                                boxShadow: '0 3px 10px rgba(0, 0, 0, 0.25)',
                                transition: 'all 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '0.5rem',
                                boxSizing: 'border-box'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                            onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                        >
                            <button
                                type="button"
                                onClick={() => {
                                    const activeWs = detectedWorkspace || subscriptionWorkspace || 'books';
                                    persistWorkspace(activeWs);
                                    handleItemClick('Subscription', `/subscription?workspace=${activeWs}`);
                                }}
                                aria-label="Books Subscription"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '0.5rem',
                                    minWidth: 0,
                                    width: '100%',
                                    background: 'transparent',
                                    border: 'none',
                                    padding: 0,
                                    cursor: 'pointer',
                                    color: 'inherit'
                                }}
                            >
                                {/* Left: Subscription Icon */}
                                <div style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '8px',
                                    background: 'rgba(245, 158, 11, 0.14)',
                                    border: '1px solid rgba(245, 158, 11, 0.35)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#F59E0B',
                                    flexShrink: 0
                                }}>
                                    <Crown size={14} />
                                </div>

                                {/* Center: BOOKS and Current Plan Name */}
                                <div style={{ textAlign: 'left', minWidth: 0, flex: 1 }}>
                                    <span style={{ fontSize: '0.64rem', fontWeight: '900', color: '#F8FAFC', display: 'block', letterSpacing: '0.02em', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        BOOKS
                                    </span>
                                    <span style={{ fontSize: '0.56rem', fontWeight: '800', color: '#FCD34D', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block', lineHeight: 1.15 }}>
                                        {planLabel}
                                    </span>
                                </div>

                                {/* Right: Remaining Days Indicator */}
                                <div style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '50%',
                                    background: 'rgba(0,0,0,0.4)',
                                    border: '2px solid #F59E0B',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <span style={{ fontSize: '0.54rem', fontWeight: '900', color: '#F59E0B', lineHeight: 1 }}>
                                        {remainingDays ?? '—'}
                                    </span>
                                    <span style={{ fontSize: '0.34rem', fontWeight: '800', color: '#F59E0B', textTransform: 'uppercase', lineHeight: 1, marginTop: '1px' }}>
                                        DAYS
                                    </span>
                                </div>
                            </button>

                            {/* Temporarily hidden FIN-PRO section:
                            <div style={{ width: '1px', height: '20px', background: '#334155', flexShrink: 0, margin: '0 1px' }} />
                            <button type="button" onClick={() => handleItemClick('FIN-PRO', '/ca')} aria-label="FIN-PRO Workspace">...</button>
                            */}
                        </div>
                    );
                })()}

                {/* Bottom Settings & Help & Support (Side-by-Side Grid matching Cliks Business) */}
                <div className="sidebar-footer-nav-grid">
                    <button
                        type="button"
                        onClick={() => handleItemClick('Settings', '/books/settings')}
                        className="sidebar-footer-btn"
                        style={{
                            color: location.pathname.includes('/books/settings') ? 'var(--accent-ink)' : '#334155',
                            backgroundColor: location.pathname.includes('/books/settings') ? 'var(--accent-tint)' : '#FFFFFF',
                            borderColor: location.pathname.includes('/books/settings') ? 'var(--accent-shadow)' : 'var(--accent-tint)'
                        }}
                        title="Settings"
                    >
                        <Settings size={16} className="sidebar-footer-btn-icon" style={{ opacity: 0.85, flexShrink: 0 }} />
                        <span className="sidebar-footer-btn-label">Settings</span>
                    </button>

                    <button
                        type="button"
                        data-tour="sidebar-help-support"
                        onClick={() => handleItemClick('Help & Support', '/books/faq')}
                        className="sidebar-footer-btn"
                        style={{
                            color: location.pathname.includes('/books/faq') ? 'var(--accent-ink)' : '#334155',
                            backgroundColor: location.pathname.includes('/books/faq') ? 'var(--accent-tint)' : '#FFFFFF',
                            borderColor: location.pathname.includes('/books/faq') ? 'var(--accent-shadow)' : 'var(--accent-tint)'
                        }}
                        title="Help & Support"
                    >
                        <HelpCircle size={16} className="sidebar-footer-btn-icon" style={{ opacity: 0.85, flexShrink: 0 }} />
                        <span className="sidebar-footer-btn-label">Help & Support</span>
                    </button>
                </div>
            </div>

            {/* Add Income / Add Expense Modal */}
            <BookEntryDialog
                open={isAddBookModalOpen}
                titleId="book-entry-title"
                title={editingBookId !== null
                    ? (bookModalType === 'income' ? 'Edit Income' : 'Edit Expense')
                    : (bookModalType === 'income' ? 'Add Income' : 'Add Expense')}
                icon={bookModalType === 'income' ? ArrowDownRight : ArrowUpRight}
                tone={bookModalType}
                closeLabel="Close entry"
                busy={isSubmittingBookTx}
                onClose={() => setIsAddBookModalOpen(false)}
            >
                <form onSubmit={handleSaveBookTx} className="book-entry-form">
                    <div className="book-entry-fields">
                        {/* Description / Source */}
                        <div>
                            <label htmlFor="book-entry-source-name" className="book-entry-label">
                                Source Name *
                            </label>
                            <input
                                id="book-entry-source-name"
                                required
                                type="text"
                                placeholder={bookModalType === 'income' ? 'e.g. Client Payment, Product Sales, Salary' : 'e.g. Office Rent, Hardware Supplies, Tea'}
                                value={bookTxForm.title}
                                onChange={(e) => setBookTxForm({ ...bookTxForm, title: e.target.value })}
                                className="book-entry-input"
                            />
                        </div>

                        {/* Amount & Date in one row */}
                        <div className="book-entry-grid">
                            <div>
                                <label className="book-entry-label">
                                    Amount ({currency?.symbol || '₹'}) *
                                </label>
                                <input
                                    required
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    placeholder="0.00"
                                    value={bookTxForm.amount}
                                    onChange={(e) => setBookTxForm({ ...bookTxForm, amount: e.target.value })}
                                    className="book-entry-input book-entry-amount"
                                />
                            </div>
                            <div>
                                <label className="book-entry-label">Date *</label>
                                <input
                                    required
                                    type="date"
                                    value={bookTxForm.date}
                                    onChange={(e) => setBookTxForm({ ...bookTxForm, date: e.target.value })}
                                    className="book-entry-input"
                                />
                            </div>
                        </div>

                        {/* Category & Mode */}
                        <div className="book-entry-grid">
                            <div>
                                <label className="book-entry-label">Category</label>
                                <select
                                    required
                                    value={bookTxForm.category}
                                    onChange={(e) => setBookTxForm({ ...bookTxForm, category: e.target.value })}
                                    className="book-entry-input"
                                >
                                    {!bookTxForm.category && <option value="" disabled>Select category</option>}
                                    {bookTxForm.category && !entryCategories.includes(bookTxForm.category) && (
                                        <option value={bookTxForm.category}>{bookTxForm.category}</option>
                                    )}
                                    {entryCategories.map(category => <option key={category} value={category}>{category}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="book-entry-label">Payment Mode</label>
                                <select
                                    required
                                    value={bookTxForm.payment_mode}
                                    onChange={(e) => setBookTxForm({ ...bookTxForm, payment_mode: e.target.value })}
                                    className="book-entry-input"
                                >
                                    {!bookTxForm.payment_mode && <option value="" disabled>Select payment mode</option>}
                                    {bookTxForm.payment_mode && !BOOK_ENTRY_MODES.includes(bookTxForm.payment_mode) && (
                                        <option value={bookTxForm.payment_mode}>{bookTxForm.payment_mode}</option>
                                    )}
                                    {BOOK_ENTRY_MODES.map(mode => <option key={mode} value={mode}>{mode}</option>)}
                                </select>
                            </div>
                        </div>

                        {/* Reference / Notes */}
                        <div>
                            <label htmlFor="book-entry-notes" className="book-entry-label">Notes / Reference (Optional)</label>
                            <input
                                type="text"
                                id="book-entry-notes"
                                placeholder="e.g. Transaction ID, receipt #, or remark"
                                value={bookTxForm.notes}
                                onChange={(e) => setBookTxForm({ ...bookTxForm, notes: e.target.value })}
                                className="book-entry-input"
                            />
                        </div>

                        {bookEntryError && <p role="alert" style={{ color: '#DC2626' }}>{bookEntryError}</p>}
                    </div>
                    <div className="book-entry-actions">
                        <button
                            type="button"
                            className="book-entry-cancel"
                            disabled={isSubmittingBookTx}
                            onClick={() => setIsAddBookModalOpen(false)}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="book-entry-submit" disabled={isSubmittingBookTx}>
                            {isSubmittingBookTx ? 'Saving...' : editingBookId !== null ? 'Save Changes' : (bookModalType === 'income' ? 'Save Income Entry' : 'Save Expense Entry')}
                        </button>
                    </div>
                </form>
            </BookEntryDialog>

        </aside>
    );
};

export default Sidebar;
