import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Lock, Minus, Plus, Sparkles } from 'lucide-react';
import { individualPlans, individualMatrixCategories } from '../config/individualSubscription';
import { formatCurrency } from '../lib/formatCurrency';
import { resolveSubscriptionWorkspace } from '../lib/workspaceContext';
import '../App.css';
import './subscription-responsive.css';

const displayPlan = (name) => (name === 'Starter' ? 'Free' : name);

function MatrixCellValue({ value }) {
    if (value === 'Available') {
        return (
            <span className="cmp-pill-available">
                <CheckCircle2 size={13} strokeWidth={2.5} aria-hidden="true" />
                <span>Available</span>
            </span>
        );
    }
    if (value === 'Locked') {
        return (
            <span className="cmp-pill-locked">
                <Lock size={12} strokeWidth={2.5} aria-hidden="true" />
                <span>Locked</span>
            </span>
        );
    }
    if (value === 'Unlimited') {
        return (
            <span className="cmp-pill-unlimited">
                <Sparkles size={12} aria-hidden="true" />
                <span>Unlimited</span>
            </span>
        );
    }
    return <span className="cmp-cell-val">{value}</span>;
}

export default function SubscriptionAllPlans() {
    const location = useLocation();
    const navigate = useNavigate();
    const activeWorkspace = resolveSubscriptionWorkspace(location);
    // Yearly selected by default
    const [billingInterval, setBillingInterval] = useState('yearly');
    // All categories collapsed by default
    const [expandedCategories, setExpandedCategories] = useState({});

    const toggleCategory = (categoryId) => {
        setExpandedCategories((prev) => ({
            ...prev,
            [categoryId]: !prev[categoryId],
        }));
    };

    const totalFeatures = individualMatrixCategories.reduce((sum, cat) => sum + cat.rows.length, 0);

    return (
        <div className="cliks-page all-plans-page">
            <div className="cliks-responsive-header" style={{ alignItems: 'center' }}>
                <div>
                    <div className="cliks-page-title-row">
                        <h1 className="cliks-page-title">All Plans Comparison</h1>
                    </div>
                    <p className="cliks-page-subtitle">
                        Compare {individualMatrixCategories.length} categories and {totalFeatures} features across Free, Standard, Growth and Elite.
                    </p>
                </div>
                <button
                    type="button"
                    className="cliks-btn-outline"
                    onClick={() => navigate(`/subscription?workspace=${activeWorkspace}`, { state: { workspace: activeWorkspace } })}
                >
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Back to Subscription</span>
                </button>
            </div>

            <div className="all-plans-table-wrap">
                <div className="cliks-table-scroll">
                    <table className="all-plans-table">
                        <thead>
                            <tr>
                                <th scope="col" className="all-plans-th-first">
                                    <div className="all-plans-th-title">All Plans</div>
                                    <div
                                        role="group"
                                        aria-label="Billing interval"
                                        className="all-plans-billing-toggle"
                                    >
                                        <button
                                            type="button"
                                            aria-pressed={billingInterval === 'monthly'}
                                            className={`all-plans-billing-btn${billingInterval === 'monthly' ? ' active' : ''}`}
                                            onClick={() => setBillingInterval('monthly')}
                                        >
                                            Monthly
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={billingInterval === 'yearly'}
                                            className={`all-plans-billing-btn${billingInterval === 'yearly' ? ' active' : ''}`}
                                            onClick={() => setBillingInterval('yearly')}
                                        >
                                            Yearly
                                        </button>
                                    </div>
                                    <div className="all-plans-th-meta">Price per month</div>
                                </th>
                                {individualPlans.map((plan) => {
                                    const displayedMonthly = billingInterval === 'monthly'
                                        ? (plan.referenceMonthly ?? plan.monthly)
                                        : plan.monthly;
                                    return (
                                        <th key={plan.name} scope="col" className="all-plans-th-plan">
                                            <div className="all-plans-plan-name" style={{ color: plan.color }}>
                                                {displayPlan(plan.name)}
                                            </div>
                                            <div className="all-plans-plan-price">
                                                <strong>{formatCurrency(displayedMonthly)}</strong>
                                                <span> / mo</span>
                                            </div>
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {individualMatrixCategories.map((category) => {
                                const isExpanded = Boolean(expandedCategories[category.id]);
                                const CategoryIcon = category.icon;
                                return (
                                    <React.Fragment key={category.id}>
                                        <tr className="all-plans-cat-row">
                                            <th colSpan={5} scope="colgroup">
                                                <button
                                                    type="button"
                                                    className="all-plans-cat-toggle"
                                                    aria-expanded={isExpanded}
                                                    onClick={() => toggleCategory(category.id)}
                                                >
                                                    <span className="all-plans-cat-left">
                                                        <span className="all-plans-cat-toggle-icon" aria-hidden="true">
                                                            {isExpanded ? <Minus size={14} strokeWidth={2.5} /> : <Plus size={14} strokeWidth={2.5} />}
                                                        </span>
                                                        <span className="cmp-cat-icon-box">
                                                            <CategoryIcon size={14} strokeWidth={2.2} aria-hidden="true" />
                                                        </span>
                                                        <span className="all-plans-cat-title">{category.title}</span>
                                                        <span className="cmp-cat-count">
                                                            {category.rows.length} {category.rows.length === 1 ? 'Feature' : 'Features'}
                                                        </span>
                                                    </span>
                                                </button>
                                            </th>
                                        </tr>
                                        {isExpanded && category.rows.map((row, fIdx) => (
                                            <tr
                                                key={`${category.id}-${row.feature}`}
                                                className={`all-plans-feature-row ${fIdx % 2 === 0 ? 'is-even' : 'is-odd'}`}
                                            >
                                                <th scope="row" className="all-plans-feature-cell">
                                                    <div className="cmp-feature-name-inner">
                                                        <span className="cmp-feature-bullet" aria-hidden="true" />
                                                        <span>{row.feature}</span>
                                                    </div>
                                                </th>
                                                {individualPlans.map((plan) => (
                                                    <td key={plan.name} className="all-plans-value-cell">
                                                        <MatrixCellValue value={row.values[plan.name]} />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
