import { TrendingUp, Plus, Calendar, PieChart, IndianRupee } from 'lucide-react';
import '../App.css';
import BookEntryFilters, { useBookEntryFilters } from '../components/BookEntryFilters';
import BookEntriesTable from '../components/BookEntriesTable';
import useBookEntries from '../hooks/useBookEntries';
import { openBookEntry, formatBookEntryAmount } from '../lib/bookEntry';

const IncomeStr = (props) => {
    const { label, value, subtext, icon: Icon, colorClass } = props;
    return (
    <div className="income-stat-card">
        <div className="flex justify-between items-start">
            <div>
                <p className="stat-label">{label}</p>
                <h3 className="stat-value">{value}</h3>
            </div>
            <div className={`stat-icon-wrapper ${colorClass}`}>
                <Icon size={20} />
            </div>
        </div>
        <p className="stat-subtext">{subtext}</p>
    </div>
    );
};

const Income = () => {
    const { data: incomeData, isLoading, isError, error, deleteEntry, isDeleting } = useBookEntries('income');
    const entries = incomeData ?? [];
    const dataUnavailable = isError && incomeData === undefined;

    const totalIncome = dataUnavailable ? null : entries.reduce((sum, item) => sum + (item.amount ?? 0), 0);
    const recurringIncome = dataUnavailable
        ? null
        : entries.filter(item => item.recurring).reduce((sum, item) => sum + (item.amount ?? 0), 0);

    // Compute month-over-month growth from real transaction dates if available
    const momIncomeGrowth = (() => {
        if (dataUnavailable) return 'Unable to load data';
        const now = new Date();
        const thisMonth = now.getMonth();
        const thisYear = now.getFullYear();
        const lastMonth = thisMonth === 0 ? 11 : thisMonth - 1;
        const lastMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;

        let thisMonthSum = 0;
        let lastMonthSum = 0;
        entries.forEach(item => {
            if (!item.date) return;
            const d = new Date(item.date);
            if (isNaN(d.getTime())) return;
            if (d.getFullYear() === thisYear && d.getMonth() === thisMonth) {
                thisMonthSum += item.amount ?? 0;
            } else if (d.getFullYear() === lastMonthYear && d.getMonth() === lastMonth) {
                lastMonthSum += item.amount ?? 0;
            }
        });

        if (lastMonthSum > 0) {
            const pct = Math.round(((thisMonthSum - lastMonthSum) / lastMonthSum) * 100);
            return `${pct >= 0 ? '+' : ''}${pct}% from last month`;
        }
        if (thisMonthSum > 0) {
            return 'Active this month';
        }
        return 'Updated live';
    })();

    const missingAmounts = entries.filter(entry => entry.amount === null).length;
    const incompleteCount = entries.filter(entry =>
        !entry.title || !entry.category || !entry.date || !entry.paymentMethod || entry.amount === null
    ).length;
    const filters = useBookEntryFilters(entries, item => item.title);

    if (isLoading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: '400px' }}>
                <div className="animate-spin" style={{ width: '40px', height: '40px', border: '4px solid #DCF2E4', borderTopColor: '#1B6B3A', borderRadius: '50%' }} />
            </div>
        );
    }

    return (
        <div className="page-fade-in income-page">
            <div className="dashboard-header">
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.68rem', marginBottom: '0.363rem' }}>
                        <div style={{ width: 40, height: 40, borderRadius: '12px', background: 'linear-gradient(135deg,#1B6B3A 0%,#064E3B 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                            <TrendingUp size={20} />
                        </div>
                        <h1 style={{ margin: 0, fontSize: '1.586rem', fontWeight: 900, color: 'var(--text-main, #0F172A)', lineHeight: 1.1 }}>Income</h1>
                    </div>
                    <p style={{ margin: 0, color: 'var(--text-muted, #64748B)', fontSize: '0.816rem', fontWeight: 500 }}>Track and manage your revenue streams</p>
                </div>
                <button type="button" className="btn-primary" data-tour="income-record-button" onClick={() => openBookEntry('income')}>
                    <Plus size={18} />
                    <span>Record Income</span>
                </button>
            </div>

            <div className="content-wrapper">
                {isError && <p role="alert" style={{ color: 'var(--accent-error, #B91C1C)', marginBottom: '1rem' }}>{error?.message || 'Unable to load entries.'}</p>}
                {incompleteCount > 0 && (
                    <p className="book-entries-notice" role="status">
                        {incompleteCount} income {incompleteCount === 1 ? 'record has' : 'records have'} missing details.
                        {missingAmounts > 0 && ' Missing amounts are excluded from totals.'}
                    </p>
                )}
                {/* Stats Grid */}
                <div className="income-stats-grid">
                    <IncomeStr
                        label="Total Income"
                        value={formatBookEntryAmount(dataUnavailable || (entries.length > 0 && missingAmounts === entries.length) ? null : totalIncome)}
                        subtext={momIncomeGrowth}
                        icon={IndianRupee}
                        colorClass="icon-green"
                    />
                    <IncomeStr
                        label="Recurring Revenue"
                        value={formatBookEntryAmount(dataUnavailable || (entries.some(entry => entry.recurring) && !entries.some(entry => entry.recurring && entry.amount !== null)) ? null : recurringIncome)}
                        subtext="Monthly stable income"
                        icon={Calendar}
                        colorClass="icon-blue"
                    />
                    <IncomeStr
                        label="Active Sources"
                        value={dataUnavailable ? '—' : entries.length}
                        subtext={dataUnavailable ? 'Unable to load categories' : `Across ${new Set(entries.map(i => i.category).filter(Boolean)).size} categories`}
                        icon={PieChart}
                        colorClass="icon-purple"
                    />
                </div>

                {/* Filters & Actions */}
                <BookEntryFilters label="Search income sources..." categoryLabel="All categories" filters={filters} />

                {/* Income Table */}
                <BookEntriesTable type="income" entries={filters.visibleRecords} onDelete={deleteEntry} isDeleting={isDeleting} isError={dataUnavailable} />
            </div>

            <style>{`
                .page-fade-in {
                    animation: fadeIn 0.4s ease-in-out;
                }
                
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                .income-stats-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
                    gap: 1.359rem;
                    margin-bottom: 1.812rem;
                }

                .income-stat-card {
                    background: white;
                    padding: 1.359rem;
                    border-radius: 16px;
                    border: 1px solid var(--border-color);
                    box-shadow: 0 2px 4px rgba(0,0,0,0.02);
                    transition: transform 0.2s, box-shadow 0.2s;
                }

                .income-stat-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 12px rgba(0,0,0,0.04);
                }

                .stat-label {
                    color: var(--text-muted);
                    font-size: 0.793rem;
                    font-weight: 500;
                    margin-bottom: 0.453rem;
                }

                .stat-value {
                    font-size: 1.586rem;
                    font-weight: 700;
                    color: var(--text-main);
                    margin-bottom: 0.227rem;
                }

                .stat-subtext {
                    font-size: 0.725rem;
                    color: #10B981; /* Green for positive growth hints */
                    font-weight: 500;
                }

                .stat-icon-wrapper {
                    width: 48px;
                    height: 48px;
                    border-radius: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .icon-green { background: #DCFCE7; color: #16A34A; }
                .icon-blue { background: #DBEAFE; color: #1B6B3A; }
                .icon-purple { background: #F3E8FF; color: #9333EA; }

                /* Search & Filters */
                .search-wrapper {
                    position: relative;
                    flex: 1;
                    max-width: 400px;
                }
                .search-icon {
                    position: absolute;
                    left: 12px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: var(--text-muted);
                }
                .search-input {
                    width: 100%;
                    padding: 0.68rem 0.906rem 0.68rem 2.266rem;
                    border: 1px solid var(--border-color);
                    border-radius: 10px;
                    outline: none;
                    font-size: 0.816rem;
                    background: white;
                    transition: border-color 0.2s;
                }
                .search-input:focus {
                    border-color: var(--primary);
                    box-shadow: 0 0 0 3px rgba(27, 107, 58, 0.1);
                }

                .filter-btn {
                    display: flex;
                    align-items: center;
                    gap: 0.453rem;
                    padding: 0.68rem 0.906rem;
                    background: white;
                    border: 1px solid var(--border-color);
                    border-radius: 10px;
                    font-size: 0.816rem;
                    font-weight: 500;
                    color: var(--text-main);
                    transition: all 0.2s;
                }
                .filter-btn:hover {
                    background: #F8FAFC;
                    border-color: #CBD5E1;
                }

            `}</style>
        </div>
    );
};

export default Income;
