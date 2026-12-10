import React from 'react';
import { Calendar, Filter, Search, ShieldAlert, ArrowUpDown } from 'lucide-react';
import { RENEWAL_CATEGORIES } from '../../lib/renewalUtils';

export const RENEWAL_DATE_FILTERS = [
    { value: '', label: 'All dates' },
    { value: '7d', label: 'Next 7 days' },
    { value: '30d', label: 'Next 30 days' },
    { value: '90d', label: 'Next 90 days' },
    { value: 'this-month', label: 'This Month' },
    { value: 'expired', label: 'Already Expired' },
];

export default function RenewalFilters({
    search,
    onSearchChange,
    category,
    onCategoryChange,
    statusFilter,
    onStatusChange,
    dateFilter,
    onDateFilterChange,
    sortOrder,
    onSortOrderChange,
}) {
    return (
        <div className="renewal-controls-bar">
            <div className="renewal-search-wrapper">
                <Search size={17} aria-hidden="true" />
                <input
                    type="search"
                    placeholder="Search renewals, notes..."
                    aria-label="Search renewals"
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                />
            </div>

            <div className="renewal-filter-group">
                <label className="renewal-filter-field">
                    <Filter size={15} aria-hidden="true" />
                    <select
                        aria-label="Filter by category"
                        value={category}
                        onChange={(e) => onCategoryChange(e.target.value)}
                    >
                        <option value="">All categories</option>
                        {RENEWAL_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                </label>

                <label className="renewal-filter-field">
                    <ShieldAlert size={15} aria-hidden="true" />
                    <select
                        aria-label="Filter by status"
                        value={statusFilter}
                        onChange={(e) => onStatusChange(e.target.value)}
                    >
                        <option value="">All statuses</option>
                        <option value="Active">Active</option>
                        <option value="Expiring Soon">Expiring Soon</option>
                        <option value="Expired">Expired</option>
                    </select>
                </label>

                <label className="renewal-filter-field">
                    <Calendar size={15} aria-hidden="true" />
                    <select
                        aria-label="Filter by expiry date"
                        value={dateFilter}
                        onChange={(e) => onDateFilterChange(e.target.value)}
                    >
                        {RENEWAL_DATE_FILTERS.map((opt) => (
                            <option key={opt.value || 'all'} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>
                </label>

                <button
                    type="button"
                    className="renewal-sort-btn"
                    onClick={() => onSortOrderChange(sortOrder === 'asc' ? 'desc' : 'asc')}
                    title={sortOrder === 'asc' ? 'Nearest expiry first' : 'Furthest expiry first'}
                    aria-label="Sort by expiry date"
                >
                    <ArrowUpDown size={15} aria-hidden="true" />
                    <span>{sortOrder === 'asc' ? 'Nearest expiry' : 'Latest expiry'}</span>
                </button>
            </div>
        </div>
    );
}
