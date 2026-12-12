import React, { useState } from 'react';
import { Calendar, Filter } from 'lucide-react';
import { formatFinancialCurrency } from '../lib/formatCurrency';

const parseTransactionDate = (tx) => {
    if (!tx) return null;
    const raw = String(tx.date || tx.created_at || '').trim();
    if (!raw) return null;

    // ISO or hyphen format: YYYY-MM-DD
    const isoMatch = raw.match(/^(\d{4})-(0[1-9]|1[0-2])/);
    if (isoMatch) {
        return { year: isoMatch[1], month: parseInt(isoMatch[2], 10) };
    }

    // Slash format: DD/MM/YYYY or YYYY/MM/DD
    if (raw.includes('/')) {
        const parts = raw.split('/');
        if (parts[0].length === 4) {
            return { year: parts[0], month: parseInt(parts[1], 10) };
        } else if (parts[2] && parts[2].length === 4) {
            return { year: parts[2], month: parseInt(parts[1], 10) };
        }
    }

    // Text format: "15 Oct 2026" or "15 Oct, 2026"
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const parts = raw.split(' ');
    if (parts.length >= 3) {
        const monthPart = parts[1].replace(',', '').substring(0, 3);
        const yearPart = parts[2].replace(',', '');
        const moIdx = months.findIndex(m => m.toLowerCase() === monthPart.toLowerCase());
        if (moIdx !== -1 && yearPart.length === 4) {
            return { year: yearPart, month: moIdx + 1 };
        }
    }

    // JavaScript Date parse fallback
    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime())) {
        return { year: String(parsed.getFullYear()), month: parsed.getMonth() + 1 };
    }

    return null;
};

const DEFAULT_AXIS_MAX = 10000;
const MONTH_NAMES = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2000, index, 1)),
);

const getNiceAxisMax = (peak) => {
    const rawStep = peak / 5;
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const normalizedStep = rawStep / magnitude;
    const stepMultiplier = [1, 2, 2.5, 5, 10].find(value => value >= normalizedStep) || 10;
    const maximum = stepMultiplier * magnitude * 5;
    return Number.isFinite(maximum) && maximum >= peak ? maximum : peak;
};

const AnalyticsSection = ({
    transactions = [],
    dataAvailable = Array.isArray(transactions),
    isLoading = false,
    isFetching = false,
    error = null,
    currencySymbol,
}) => {
    const [selectedYear, setSelectedYear] = useState('');
    const [flow, setFlow] = useState('all');
    const currentYear = new Date().getFullYear().toString();

    const records = Array.isArray(transactions) ? transactions : [];
    const dates = records.map(tx => {
        const parsed = parseTransactionDate(tx);
        return { tx, parsed };
    }).filter(({ tx, parsed }) =>
        parsed && ['income', 'expense'].includes(String(tx?.type ?? '').toLowerCase()),
    );

    const availableYears = dates.map(e => e.parsed.year);
    const years = [...new Set([currentYear, ...availableYears])].sort().reverse();
    const year = selectedYear || years[0];

    const months = Array.from({ length: 12 }, (_, index) => ({
        month: MONTH_NAMES[index],
        income: 0,
        expense: 0,
    }));

    const visible = dates.filter(({ tx, parsed }) =>
        parsed.year === year && (flow === 'all' || String(tx.type).toLowerCase() === flow.toLowerCase()),
    );
    for (const { tx, parsed } of visible) {
        const typeKey = String(tx.type).toLowerCase();
        const amount = Number.parseFloat(tx.amount);
        if (months[parsed.month - 1]) {
            months[parsed.month - 1][typeKey] += Number.isFinite(amount) ? amount : 0;
        }
    }

    const statusMessage = error
        ? (dataAvailable
            ? 'Unable to refresh transaction data. Showing the last available chart data.'
            : (error.message || 'Unable to load transaction data.'))
        : isFetching
            ? (dataAvailable ? 'Refreshing chart data…' : 'Loading chart data…')
            : !dataAvailable
                ? (isLoading ? 'Loading chart data…' : 'Chart data is unavailable.')
                : visible.length === 0
                    ? `No matching transactions for ${year}.`
                    : '';
    const showBars = dataAvailable && visible.length > 0;

    return (
        <section style={{
            backgroundColor: 'var(--card-bg, #FFFFFF)',
            borderRadius: '16px',
            padding: '20px',
            border: '1px solid var(--border-color, #E2E8F0)',
            boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
            marginBottom: 0,
            width: '100%'
        }}>
            <div style={{
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '16px',
                flexWrap: 'wrap',
                gap: '12px'
            }}>
                <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main, #0F172A)', margin: 0 }}>Income vs Expense</h3>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <label style={{
                        padding: '6px 12px',
                        fontSize: '14px',
                        border: '1px solid var(--border-color, #E5E7EB)',
                        borderRadius: '8px',
                        color: 'var(--text-main, #4B5563)',
                        background: 'var(--card-bg, transparent)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor: 'pointer'
                    }}>
                        <Calendar size={16} aria-hidden="true" />
                        <select aria-label="Analytics year" value={year} onChange={event => setSelectedYear(event.target.value)} style={{ color: 'inherit', background: 'transparent', border: 'none' }}>
                            {years.map(value => <option key={value} value={value}>{value}</option>)}
                        </select>
                    </label>
                    <label style={{
                        padding: '6px 12px',
                        fontSize: '14px',
                        border: '1px solid var(--border-color, #E5E7EB)',
                        borderRadius: '8px',
                        color: 'var(--text-main, #4B5563)',
                        background: 'var(--card-bg, transparent)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor: 'pointer'
                    }}>
                        <Filter size={16} aria-hidden="true" />
                        <select aria-label="Analytics filter" value={flow} onChange={event => setFlow(event.target.value)} style={{ color: 'inherit', background: 'transparent', border: 'none' }}>
                            <option value="all">Income and expenses</option>
                            <option value="Income">Income</option>
                            <option value="Expense">Expenses</option>
                        </select>
                    </label>
                </div>
            </div>

            {statusMessage && (
                <p
                    role={error && !dataAvailable ? 'alert' : 'status'}
                    style={{
                        margin: '0 0 0.35rem',
                        color: error && !dataAvailable ? 'var(--accent-error, #B91C1C)' : 'var(--text-muted, #64748B)',
                        fontSize: '0.72rem',
                        lineHeight: 1.35,
                    }}
                >
                    {statusMessage}
                </p>
            )}
            <div className="chart-container" style={{ position: 'relative', width: '100%', height: '320px', minWidth: 0, overflow: 'hidden' }}>
                <InteractiveBarChart currencySymbol={currencySymbol} data={months} showBars={showBars} />
            </div>
        </section>
    );
};

const InteractiveBarChart = ({ data, showBars, currencySymbol }) => {
    const formatCurrency = value => formatFinancialCurrency(value, currencySymbol, { maximumFractionDigits: 2 });
    const [hoveredIndex, setHoveredIndex] = useState(null);

    const width = 960;
    const height = 320;
    const padding = { top: 20, right: 16, bottom: 42, left: 92 };
    const graphWidth = width - padding.left - padding.right;
    const graphHeight = height - padding.top - padding.bottom;

    const peak = Math.max(0, ...data.flatMap(({ income, expense }) => [income, expense]));
    const maxValue = peak > 0 ? getNiceAxisMax(peak) : DEFAULT_AXIS_MAX;
    const step = maxValue / 5;
    const ySteps = Array.from({ length: 6 }, (_, index) => index * step);

    const barWidth = 12;
    const groupGap = 4;
    const itemWidth = graphWidth / data.length;

    const getBarHeight = (value) => (Math.max(0, value) / maxValue) * graphHeight;
    const getY = (value) => height - padding.bottom - getBarHeight(value);
    const getTooltipX = (index) => padding.left + (index * itemWidth) + (itemWidth / 2);

    return (
        <svg
            role="img"
            aria-label="Monthly income and expense chart"
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: '100%', height: '100%', cursor: 'crosshair' }}
            preserveAspectRatio="none"
            onMouseLeave={() => setHoveredIndex(null)}
        >
            {/* Grid Lines & Y-Axis Labels */}
            {ySteps.map((val, i) => {
                const y = getY(val);
                return (
                    <g key={`grid-${i}`}>
                        {/* Dot visual for 0 line is solid, others dotted if needed. Reference image uses light solid/dotted lines. */}
                        <line
                            x1={padding.left}
                            y1={y}
                            x2={width - padding.right}
                            y2={y}
                            data-testid={val === 0 ? 'chart-baseline' : 'chart-grid-line'}
                            stroke={val === 0 ? 'var(--border-color, #CBD5E1)' : 'var(--border-color, #E2E8F0)'}
                            strokeOpacity={val === 0 ? 1 : 0.55}
                            strokeWidth="1"
                            strokeDasharray={val === 0 ? undefined : '4 4'}
                        />
                        <text
                            x={padding.left - 10}
                            y={y + 4}
                            fontSize="10"
                            fill="var(--text-muted, #64748B)"
                            textAnchor="end"
                            fontFamily="sans-serif"
                        >
                            {formatCurrency(val)}
                        </text>
                    </g>
                );
            })}

            {/* Bars and X-Axis Labels */}
            {data.map((item, i) => {
                const groupX = padding.left + (i * itemWidth); // Start x of the group slot
                const centerX = groupX + (itemWidth / 2);

                // Income Bar (Left)
                const incomeHeight = getBarHeight(item.income);
                const incomeY = getY(item.income);
                const incomeX = centerX - barWidth - (groupGap / 2);

                // Expense Bar (Right)
                const expenseHeight = getBarHeight(item.expense);
                const expenseY = getY(item.expense);
                const expenseX = centerX + (groupGap / 2);

                const isHovered = hoveredIndex === i;

                return (
                    <g key={`group-${i}`}>
                        <rect
                            x={groupX}
                            y={padding.top}
                            width={itemWidth}
                            height={graphHeight}
                            fill="transparent"
                            onMouseEnter={() => setHoveredIndex(i)}
                        />

                        {showBars && item.income > 0 && (
                            <rect
                                data-testid="income-bar"
                                x={incomeX}
                                y={incomeY}
                                width={barWidth}
                                height={incomeHeight}
                                rx="4"
                                ry="4"
                                fill="var(--chart-income, var(--text-main, #1E293B))"
                                opacity={isHovered ? 0.8 : 1}
                                style={{ transition: 'opacity 0.2s' }}
                                pointerEvents="none"
                            />
                        )}

                        {showBars && item.expense > 0 && (
                            <rect
                                data-testid="expense-bar"
                                x={expenseX}
                                y={expenseY}
                                width={barWidth}
                                height={expenseHeight}
                                rx="4"
                                ry="4"
                                fill="var(--chart-expense, var(--border-color, #E2E8F0))"
                                opacity={isHovered ? 0.8 : 1}
                                style={{ transition: 'opacity 0.2s' }}
                                pointerEvents="none"
                            />
                        )}

                        <text
                            x={centerX}
                            y={height - 12}
                            fontSize="9"
                            fill="var(--text-muted, #64748B)"
                            textAnchor="middle"
                            fontFamily="sans-serif"
                            data-testid="x-axis-month"
                        >
                            {item.month}
                        </text>
                    </g>
                );
            })}

            {/* Tooltip */}
            {hoveredIndex !== null && (
                <g transform={`translate(${getTooltipX(hoveredIndex)}, ${height / 2 - 50})`}>
                    {/* Tooltip Background */}
                    <rect
                        x="-60"
                        y="-40"
                        width="120"
                        height="70"
                        rx="8"
                        fill="var(--card-bg, #FFFFFF)"
                        stroke="var(--border-color, #E5E7EB)"
                        strokeWidth="1"
                        filter="drop-shadow(0px 4px 6px rgba(0,0,0,0.1))"
                    />

                    {/* Tooltip Content */}
                    <text
                        x="0"
                        y="-20"
                        textAnchor="middle"
                        fontWeight="bold"
                        fontSize="13"
                        fill="var(--text-main, #1F2937)"
                        fontFamily="sans-serif"
                    >
                        {data[hoveredIndex].month}
                    </text>

                    {/* Income Row */}
                    <circle cx="-35" cy="0" r="4" fill="var(--chart-income, var(--text-main, #1E293B))" />
                    <text x="-25" y="4" fontSize="11" fill="var(--text-muted, #4B5563)" textAnchor="start" fontFamily="sans-serif">
                        Inc: {formatCurrency(data[hoveredIndex].income)}
                    </text>

                    {/* Expense Row */}
                    <circle cx="-35" cy="18" r="4" fill="var(--chart-expense, var(--border-color, #E2E8F0))" />
                    <text x="-25" y="22" fontSize="11" fill="var(--text-muted, #4B5563)" textAnchor="start" fontFamily="sans-serif">
                        Exp: {formatCurrency(data[hoveredIndex].expense)}
                    </text>
                </g>
            )}
        </svg>
    );
};

export default AnalyticsSection;
