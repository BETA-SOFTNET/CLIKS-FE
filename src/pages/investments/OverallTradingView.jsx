import { useCurrency } from '../../context';
import { formatFinancialCurrency, formatFinancialReturn } from '../../lib/formatCurrency';
import { getInvestmentPerformance, sumInvestmentValues } from '../../lib/investmentPerformance';
import { extractFinancialRows } from '../../lib/bookEntry';
import { useQuery } from '@tanstack/react-query';
import { investmentsService } from '../../services';
import {
    Briefcase, TrendingUp, BarChart3, ArrowUpRight, ArrowDownRight,
    Bitcoin, PiggyBank, LineChart, Layers, Clock
} from 'lucide-react';

const OverallTradingView = () => {
    // Fetch all investments
    const { currency } = useCurrency();
    const { data, isLoading, isError } = useQuery({
        queryKey: ['investments-overall'],
        queryFn: async () => {
            const response = await investmentsService.getInvestments();
            return response == null ? null : extractFinancialRows(response, 'investments');
        }
    });

    const investments = data?.filter(Boolean) ?? [];
    const readCost = investment => investment?.amount_invested ?? investment?.amount;
    const totalInvested = sumInvestmentValues(data, readCost);
    const currentValue = sumInvestmentValues(data, investment => investment?.current_value);
    const { profit, returnPct } = getInvestmentPerformance(totalInvested, currentValue);
    const trend = formatFinancialReturn(returnPct);
    const positive = returnPct > 0;
    const formatAmount = (amount, signed = false) => formatFinancialCurrency(amount, currency.symbol, { signed, maximumFractionDigits: 2 });

    const summaryCards = [
        { label: 'Total Portfolio', value: formatAmount(currentValue), trend, positive, icon: Briefcase, color: '#1B6B3A', bg: '#DBEAFE' },
        { label: 'Total Invested', value: formatAmount(totalInvested), trend: null, icon: Layers, color: '#7C3AED', bg: '#EDE9FE' },
        { label: 'Current Value', value: formatAmount(currentValue), trend, positive, icon: TrendingUp, color: '#16A34A', bg: '#DCFCE7' },
        { label: 'Total P&L', value: formatAmount(profit, true), trend, positive, icon: BarChart3, color: '#EA580C', bg: '#FFF7ED' },
    ];

    const types = [...new Set(investments.map(i => i.type))];
    const allocations = types.map(type => {
        const typeTotal = sumInvestmentValues(investments.filter(i => i.type === type), readCost);
        const pct = totalInvested > 0 && typeTotal !== null ? (typeTotal / totalInvested) * 100 : 0;
        return {
            name: type,
            pct: `${pct.toFixed(1)}%`,
            value: formatAmount(typeTotal),
            color: type === 'Mutual Fund' ? '#1B6B3A' : type === 'Crypto' ? '#EA580C' : type === 'SIP' ? '#16A34A' : '#7C3AED',
            icon: type === 'Mutual Fund' ? PiggyBank : type === 'Crypto' ? Bitcoin : type === 'SIP' ? TrendingUp : LineChart
        };
    });

    const transactions = investments.slice(0, 4).map(i => ({
        name: `Invest in ${i.name}`,
        time: i.created_at ? new Date(i.created_at).toLocaleDateString() : 'Not set',
        amount: formatAmount(readCost(i)),
        type: 'buy'
    }));

    return (
        <div className="view-fade-in">
            {isLoading && <p role="status" style={{ color: '#64748B', fontSize: '0.75rem' }}>Loading investments...</p>}
            <div className="inv-view-header">
                <h2 className="inv-view-title">Overall Trading Dashboard</h2>
                <p className="inv-view-subtitle">Complete overview of your trading portfolio</p>
            </div>

            {isError && <p role="alert" style={{ color: 'var(--accent-error, #B91C1C)', fontSize: '0.75rem' }}>Could not refresh investments. Values may be from the last successful load or unconfirmed zeros.</p>}
            <div className="ot-summary-grid">
                {summaryCards.map((card, i) => (
                    <div key={i} className="ot-summary-card">
                        <div className="ot-summary-top">
                            <div>
                                <p className="ot-summary-label">{card.label}</p>
                                <h3 className="ot-summary-value">{card.value}</h3>
                                {card.trend && (
                                    <span className={`ot-trend ${returnPct ? (card.positive ? 'up' : 'down') : ''}`}>
                                        {returnPct > 0 && <ArrowUpRight size={13} />}
                                        {returnPct < 0 && <ArrowDownRight size={13} />}
                                        {card.trend}
                                    </span>
                                )}
                            </div>
                            <div className="ot-summary-icon" style={{ background: card.bg, color: card.color }}>
                                <card.icon size={20} />
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="ot-two-cols">
                {/* Asset Allocation */}
                <div className="ot-panel">
                    <h3 className="inv-section-title">Asset Allocation</h3>
                    <div className="ot-alloc-bar">
                        {allocations.map((a, i) => (
                            <div key={i} className="ot-alloc-seg" style={{ width: a.pct, background: a.color }} title={`${a.name}: ${a.pct}`} />
                        ))}
                    </div>
                    <div className="ot-alloc-list">
                        {allocations.length === 0 && <p className="text-muted">No assets to display.</p>}
                        {allocations.map((a, i) => (
                            <div key={i} className="ot-alloc-row">
                                <div className="ot-alloc-left">
                                    <div className="ot-alloc-dot" style={{ background: a.color }} />
                                    <div className="ot-alloc-icon" style={{ background: a.color + '18', color: a.color }}>
                                        <a.icon size={16} />
                                    </div>
                                    <span className="ot-alloc-name">{a.name}</span>
                                </div>
                                <div className="ot-alloc-right">
                                    <span className="ot-alloc-pct">{a.pct}</span>
                                    <span className="ot-alloc-val">{a.value}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Recent Transactions */}
                <div className="ot-panel">
                    <h3 className="inv-section-title">Recent Transactions</h3>
                    <div className="ot-txn-list">
                        {transactions.length === 0 && <p className="text-muted">No transactions to display.</p>}
                        {transactions.map((t, i) => (
                            <div key={i} className="ot-txn-row">
                                <div className="ot-txn-left">
                                    <div className={`ot-txn-icon ${t.type}`}>
                                        {t.type === 'sell' ? <ArrowDownRight size={16} /> : <ArrowUpRight size={16} />}
                                    </div>
                                    <div>
                                        <div className="ot-txn-name">{t.name}</div>
                                        <div className="ot-txn-time"><Clock size={11} /> {t.time}</div>
                                    </div>
                                </div>
                                <span className={`ot-txn-amount ${t.type === 'sell' ? 'green' : ''}`}>{t.amount}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <style>{`
                .ot-summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.133rem; margin-bottom: 1.812rem; }
                .ot-summary-card {
                    background: white; border-radius: 16px; padding: 1.133rem 1.359rem;
                    border: 1px solid var(--border-color); box-shadow: 0 1px 3px rgba(0,0,0,0.04);
                    transition: transform 0.2s, box-shadow 0.2s;
                }
                .ot-summary-card:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(0,0,0,0.08); }
                .ot-summary-top { display: flex; justify-content: space-between; align-items: flex-start; }
                .ot-summary-label { color: var(--text-muted); font-size: 0.725rem; font-weight: 500; margin-bottom: 0.363rem; }
                .ot-summary-value { font-size: 1.223rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.272rem; }
                .ot-summary-icon { width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
                .ot-trend { display: inline-flex; align-items: center; gap: 0.136rem; font-size: 0.707rem; font-weight: 600; padding: 0.091rem 0.363rem; border-radius: 4px; }
                .ot-trend.up { background: #DCFCE7; color: #16A34A; }
                .ot-trend.down { background: #FEE2E2; color: #DC2626; }

                .ot-two-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 1.133rem; }
                .ot-panel { background: white; border-radius: 16px; padding: 1.359rem; border: 1px solid var(--border-color); }

                .ot-alloc-bar { display: flex; height: 10px; border-radius: 99px; overflow: hidden; margin-bottom: 1.133rem; gap: 3px; }
                .ot-alloc-seg { border-radius: 99px; transition: width 0.5s; }
                .ot-alloc-list { display: flex; flex-direction: column; gap: 0.77rem; }
                .ot-alloc-row { display: flex; justify-content: space-between; align-items: center; }
                .ot-alloc-left { display: flex; align-items: center; gap: 0.544rem; }
                .ot-alloc-dot { width: 8px; height: 8px; border-radius: 50%; }
                .ot-alloc-icon { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; }
                .ot-alloc-name { font-weight: 500; font-size: 0.816rem; color: var(--text-main); }
                .ot-alloc-right { display: flex; align-items: center; gap: 0.906rem; }
                .ot-alloc-pct { font-weight: 700; font-size: 0.816rem; color: var(--text-main); min-width: 40px; text-align: right; }
                .ot-alloc-val { font-size: 0.77rem; color: var(--text-muted); min-width: 55px; text-align: right; }

                .ot-txn-list { display: flex; flex-direction: column; gap: 0.77rem; }
                .ot-txn-row { display: flex; justify-content: space-between; align-items: center; padding: 0.453rem 0; }
                .ot-txn-left { display: flex; align-items: center; gap: 0.68rem; }
                .ot-txn-icon {
                    width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center;
                }
                .ot-txn-icon.buy { background: #DBEAFE; color: #1B6B3A; }
                .ot-txn-icon.sell { background: #DCFCE7; color: #16A34A; }
                .ot-txn-icon.sip { background: #EDE9FE; color: #7C3AED; }
                .ot-txn-name { font-weight: 500; font-size: 0.816rem; color: var(--text-main); }
                .ot-txn-time { font-size: 0.68rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.272rem; margin-top: 0.136rem; }
                .ot-txn-amount { font-weight: 600; font-size: 0.816rem; color: var(--text-main); }
                .ot-txn-amount.green { color: #16A34A; }

                @media (max-width: 1100px) { .ot-summary-grid { grid-template-columns: repeat(2, 1fr); } }
                @media (max-width: 900px) { .ot-two-cols { grid-template-columns: 1fr; } }
                @media (max-width: 600px) { .ot-summary-grid { grid-template-columns: 1fr; } }
            `}</style>
        </div>
    );
};

export default OverallTradingView;
