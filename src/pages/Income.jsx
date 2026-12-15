import { useCurrency } from '../context';
import { isPostedActivity } from '../lib/financialActivity';
import { useState } from 'react';
import { TrendingUp, Plus, Calendar, PieChart, IndianRupee } from 'lucide-react';
import '../App.css';
import BookEntryFilters, { useBookEntryFilters } from '../components/BookEntryFilters';
import BookEntriesTable from '../components/BookEntriesTable';
import SourceEntriesTabPanel from './books/components/SourceEntriesTabPanel';
import { useHorizontalTabScroll } from '../hooks/useHorizontalTabScroll';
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
    const [activeTab, setActiveTab] = useState('income');
    const [isTabAddOpen, setIsTabAddOpen] = useState(false);
    const { containerRef: tabsBarRef, registerTabRef } = useHorizontalTabScroll(activeTab);
    const { currency } = useCurrency();
    const { data: incomeData, isLoading, isError, error, deleteEntry, isDeleting } = useBookEntries('income');
    const entries = incomeData ?? [];
    const postedEntries = entries.filter(isPostedActivity);
    const dataUnavailable = isError && incomeData === undefined;

    const totalIncome = dataUnavailable ? null : postedEntries.reduce((sum, item) => sum + (item.amount ?? 0), 0);
    const recurringIncome = dataUnavailable
        ? null
        : postedEntries.filter(item => item.recurring).reduce((sum, item) => sum + (item.amount ?? 0), 0);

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
        postedEntries.forEach(item => {
            if (!item.date) return;
            const d = new Date(`${item.date.slice(0, 10)}T00:00:00`);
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
    const filters = useBookEntryFilters(entries, item => item.title);

    return (
        <div className="page-fade-in cliks-page income-page">
            <div className="cliks-responsive-header">
                <div data-tour="income-header">
                    <div className="cliks-page-title-row">
                        <div className="cliks-header-icon">
                            <TrendingUp size={22} />
                        </div>
                        <h1 className="cliks-page-title">Income</h1>
                    </div>
                    <p className="cliks-page-subtitle">Track and manage your revenue streams</p>
                </div>
                <div style={{ display: 'flex', gap: '0.68rem' }}>
                    <button
                        type="button"
                        className="cliks-btn-primary"
                        data-tour="income-record-button"
                        onClick={() => {
                            if (activeTab === 'income') {
                                openBookEntry('income');
                            } else {
                                setIsTabAddOpen(true);
                            }
                        }}
                    >
                        <Plus size={18} strokeWidth={2.5} />
                        <span>
                            {activeTab === 'fixed-income'
                                ? 'Add Fixed Income'
                                : activeTab === 'additional-income'
                                ? 'Add Additional Income'
                                : 'Add Income'}
                        </span>
                    </button>
                </div>
            </div>

            <div className="content-wrapper" style={{ padding: 0 }}>
                {isLoading && <p role="status" className="cliks-alert-banner cliks-alert-status">Loading income...</p>}
                {isError && <p role="alert" className="cliks-alert-banner cliks-alert-error">{error?.message || 'Unable to load entries.'}{dataUnavailable && ' Displayed totals are unconfirmed.'}</p>}
                {/* Stats Grid */}
                <div className="income-stats-grid">
                    <IncomeStr
                        label="Total Income"
                        value={formatBookEntryAmount(dataUnavailable || (entries.length > 0 && missingAmounts === entries.length) ? 0 : (totalIncome ?? 0), currency.symbol)}
                        subtext={momIncomeGrowth}
                        icon={IndianRupee}
                        colorClass="icon-green"
                    />
                    <IncomeStr
                        label="Recurring Revenue"
                        value={formatBookEntryAmount(dataUnavailable || (entries.some(entry => entry.recurring) && !entries.some(entry => entry.recurring && entry.amount !== null)) ? 0 : (recurringIncome ?? 0), currency.symbol)}
                        subtext="Monthly stable income"
                        icon={Calendar}
                        colorClass="icon-blue"
                    />
                    <IncomeStr
                        label="Active Sources"
                        value={dataUnavailable ? 0 : entries.length}
                        subtext={dataUnavailable ? 'Unable to load categories' : `Across ${new Set(entries.map(i => i.category).filter(Boolean)).size} categories`}
                        icon={PieChart}
                        colorClass="icon-purple"
                    />
                </div>

                {/* Filters & Actions */}
                <BookEntryFilters label="Search income sources..." categoryLabel="All categories" filters={filters} />

                {/* Compact Left-Aligned Segmented Tabs: Income, Fixed Income, Additional Income */}
                <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '1.1rem' }}>
                    <div
                        ref={tabsBarRef}
                        className="cliks-tabs-bar"
                        role="tablist"
                        aria-label="Income Sections"
                    >
                        {[
                            { id: 'income', label: 'Income' },
                            { id: 'fixed-income', label: 'Fixed Income' },
                            { id: 'additional-income', label: 'Additional Income' },
                        ].map((tab) => {
                            const selected = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    ref={registerTabRef(tab.id)}
                                    type="button"
                                    role="tab"
                                    aria-selected={selected}
                                    className={`cliks-tab-btn${selected ? ' active' : ''}`}
                                    onClick={() => {
                                        setActiveTab(tab.id);
                                        setIsTabAddOpen(false);
                                    }}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Tab Content */}
                {activeTab === 'fixed-income' || activeTab === 'additional-income' ? (
                    <SourceEntriesTabPanel
                        mode={activeTab}
                        externalSearch={filters.searchTerm}
                        isAddModalOpen={isTabAddOpen}
                        onCloseAddModal={() => setIsTabAddOpen(false)}
                    />
                ) : (
                    <BookEntriesTable type="income" entries={filters.visibleRecords} onDelete={deleteEntry} isDeleting={isDeleting} isError={dataUnavailable} />
                )}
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
