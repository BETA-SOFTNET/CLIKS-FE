import { createElement, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight, LineChart as LineChartIcon, PieChart as PieChartIcon } from 'lucide-react';
import { formatCurrency, safeNum } from './reportDataBuilder';
import './reportVisualization.css';

const PRIMARY = '#1B6B3A';
const SECONDARY = '#2563EB';
const GRID = '#F1F5F9';
const LABEL = '#64748B';
const CHART_COLORS = [PRIMARY, '#059669', SECONDARY, '#D97706', '#7C3AED', '#DC2626', '#0891B2', '#4F46E5'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CHART_BUTTONS = [
    { id: 'bar', label: 'Bar', icon: BarChart3 },
    { id: 'line', label: 'Line', icon: LineChartIcon },
    { id: 'pie', label: 'Pie', icon: PieChartIcon },
];
const ITEMS_PER_PAGE = 12;
const VIEWBOX_WIDTH = 700;
const VIEWBOX_HEIGHT = 220;
const PADDING = { top: 25, right: 20, bottom: 40, left: 85 };
const FRACTIONS = [0, 0.25, 0.5, 0.75, 1];

function chartNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

function getMonthKey(label, includeYear) {
    const match = String(label).match(/^([A-Za-z]{3})(?:\s+(\d{4}))?/);
    if (!match) return null;
    const monthIndex = MONTHS.findIndex(month => month.toLowerCase() === match[1].toLowerCase());
    if (monthIndex < 0) return null;
    return includeYear && match[2] ? `${match[2]}-${String(monthIndex).padStart(2, '0')}` : String(monthIndex);
}

function buildMonthlyData(data, emptyLabels, fromDate, toDate, secondaryLabel, dataState) {
    const filtered = Boolean(fromDate || toDate);
    const labels = filtered && emptyLabels.length
        ? emptyLabels
        : MONTHS;
    const displayLabels = labels.map(label => String(label).slice(0, 3));
    if (dataState !== 'ready') {
        const isPlaceholder = dataState === 'unavailable';
        return {
            items: isPlaceholder
                ? displayLabels.map(label => ({
                    label,
                    value: 0,
                    secondaryValue: secondaryLabel ? 0 : undefined,
                    hasRecords: false,
                    isPlaceholder: true,
                }))
                : [],
            labels: displayLabels,
        };
    }

    const buckets = labels.map(label => ({
        label: String(label).slice(0, 3),
        value: 0,
        secondaryValue: secondaryLabel ? 0 : undefined,
        hasRecords: false,
        invalidValue: false,
        invalidSecondary: false,
    }));
    const keys = labels.map(label => getMonthKey(label, filtered));

    data.forEach(item => {
        const key = getMonthKey(item.label, filtered);
        const index = keys.indexOf(key);
        if (index < 0) return;
        const bucket = buckets[index];
        const value = chartNumber(item.value);
        bucket.hasRecords = true;
        if (value === null) bucket.invalidValue = true;
        else bucket.value += value;
        if (secondaryLabel) {
            const secondaryValue = chartNumber(item.secondaryValue);
            if (secondaryValue === null) bucket.invalidSecondary = true;
            else bucket.secondaryValue += secondaryValue;
        }
    });

    return {
        items: buckets.map(bucket => ({
            label: bucket.label,
            value: bucket.hasRecords && bucket.invalidValue ? null : bucket.value,
            secondaryValue: bucket.hasRecords && bucket.invalidSecondary ? null : bucket.secondaryValue,
            hasRecords: bucket.hasRecords,
        })),
        labels: buckets.map(bucket => bucket.label),
    };
}

function getDomain(items, series) {
    const values = items.flatMap(item => series.map(({ key }) => chartNumber(item[key])))
        .filter(value => value !== null);
    if (values.length === 0) return { minimum: 0, maximum: 1000 };

    const dataMinimum = Math.min(...values);
    const dataMaximum = Math.max(...values);
    if (dataMinimum >= 0) return { minimum: 0, maximum: Math.max(dataMaximum, 1000) };
    if (dataMaximum <= 0) return { minimum: Math.min(dataMinimum, -1000), maximum: 0 };
    return { minimum: dataMinimum, maximum: dataMaximum };
}

function formatAxisValue(rawValue, currencySymbol, valueType) {
    const value = safeNum(rawValue);
    if (valueType === 'number') return Math.round(value).toLocaleString('en-IN');

    const sign = value < 0 ? '-' : '';
    const amount = Math.abs(value);
    if (amount >= 10000000) {
        return `${sign}${currencySymbol}${(amount / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Crore`;
    }
    if (amount >= 100000) {
        return `${sign}${currencySymbol}${(amount / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Lakh`;
    }
    return `${sign}${currencySymbol}${Math.round(amount).toLocaleString('en-IN')}`;
}

function CartesianRenderer({
    type,
    items,
    labels,
    series,
    formatValue,
    currencySymbol,
    valueType,
    categoryLabel,
    primaryLabel,
}) {
    const [hovered, setHovered] = useState(null);
    const isLine = type === 'line';
    const padding = isLine ? { ...PADDING, right: 25 } : PADDING;
    const graphWidth = VIEWBOX_WIDTH - padding.left - padding.right;
    const graphHeight = VIEWBOX_HEIGHT - padding.top - padding.bottom;
    const { minimum, maximum } = getDomain(items, series);
    const y = value => padding.top + graphHeight * (1 - (value - minimum) / (maximum - minimum));
    const zeroY = y(0);
    const count = labels.length;
    const stepX = graphWidth / Math.max(1, count);
    const centerX = index => padding.left + index * stepX + stepX / 2;
    const lineX = index => padding.left + (count === 1 ? graphWidth / 2 : (index / Math.max(1, count - 1)) * graphWidth);
    const barWidth = Math.max(12, Math.min(36, (stepX / Math.max(1, series.length)) * 0.6));
    const tooltipX = hovered ? Math.max(padding.left, Math.min(hovered.x - 60, VIEWBOX_WIDTH - padding.right - 120)) : 0;
    const tooltipY = hovered ? Math.max(padding.top - 15, hovered.y - 28) : 0;
    const xLabel = categoryLabel === 'Month' ? '' : categoryLabel;
    const yLabel = categoryLabel === 'Month' ? '' : (primaryLabel || 'Amount');

    return (
        <svg
            viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
            className="personal-report-plot"
            role="img"
            aria-label={`${isLine ? 'Line' : 'Bar'} chart`}
            data-visual-placeholder={items.some(item => item.isPlaceholder) || undefined}
        >
            {FRACTIONS.map((fraction, index) => {
                const gridY = padding.top + graphHeight * (1 - fraction);
                const value = minimum + (maximum - minimum) * fraction;
                return (
                    <g key={index}>
                        <line x1={padding.left} y1={gridY} x2={VIEWBOX_WIDTH - padding.right} y2={gridY}
                            stroke={GRID} strokeDasharray="4 4" strokeWidth="1" />
                        <text x={padding.left - 8} y={gridY + 4} textAnchor="end" fontSize="10" fontWeight="700" fill={LABEL}>
                            {formatAxisValue(value, currencySymbol, valueType)}
                        </text>
                    </g>
                );
            })}
            {xLabel && (
                <text x={padding.left + graphWidth / 2} y={VIEWBOX_HEIGHT - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={LABEL}>
                    {xLabel}
                </text>
            )}
            {yLabel && (
                <text transform={`translate(14 ${padding.top + graphHeight / 2}) rotate(-90)`} textAnchor="middle" fontSize="10" fontWeight="700" fill={LABEL}>
                    {yLabel}
                </text>
            )}
            {labels.map((label, index) => {
                const x = isLine ? lineX(index) : centerX(index);
                const text = categoryLabel === 'Month' ? String(label).slice(0, 3) : String(label);
                const maxLength = Math.max(3, Math.floor(stepX / 6));
                const display = text.length > maxLength ? `${text.slice(0, maxLength - 2)}..` : text;
                return (
                    <text key={`${label}-${index}`} x={x} y={VIEWBOX_HEIGHT - 12} textAnchor="middle" fontSize="10" fontWeight="600" fill={LABEL}>
                        <title>{label}</title>
                        {display}
                    </text>
                );
            })}

            {isLine ? series.map((seriesItem, seriesIndex) => {
                const points = items.map((item, index) => {
                    const value = chartNumber(item[seriesItem.key]);
                    return value === null ? null : { item, index, value, x: lineX(index), y: y(value) };
                }).filter(Boolean);
                return (
                    <g key={seriesItem.key}>
                        {points.length > 1 && (
                            <polyline
                                points={points.map(point => `${point.x},${point.y}`).join(' ')}
                                fill="none"
                                stroke={seriesItem.color}
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeDasharray={seriesIndex ? '5 3' : undefined}
                            />
                        )}
                        {points.map(point => (
                            <g
                                key={`${seriesItem.key}-${point.index}`}
                                onMouseEnter={() => {
                                    if (!point.item.isPlaceholder) {
                                        setHovered({ ...point, series: seriesItem.label, color: seriesItem.color });
                                    }
                                }}
                                onMouseLeave={() => setHovered(null)}
                            >
                                <circle cx={point.x} cy={point.y} r="4" fill="#FFFFFF" stroke={seriesItem.color} strokeWidth="2" />
                                <title>{point.item.isPlaceholder
                                    ? `${point.item.label} - ${seriesItem.label}: visual placeholder, no confirmed data`
                                    : `${point.item.label} - ${seriesItem.label}: ${formatValue(point.value)}`}</title>
                            </g>
                        ))}
                    </g>
                );
            }) : series.map((seriesItem, seriesIndex) => (
                <g key={seriesItem.key}>
                    {items.map((item, index) => {
                        const value = chartNumber(item[seriesItem.key]);
                        if (value === null) return null;
                        const valueY = y(value);
                        const x = centerX(index) - ((series.length * barWidth) / 2) + (seriesIndex * barWidth);
                        const barHeight = Math.abs(valueY - zeroY);
                        return (
                            <g
                                key={`${seriesItem.key}-${index}`}
                                onMouseEnter={() => {
                                    if (!item.isPlaceholder) {
                                        setHovered({ item, value, x: x + barWidth / 2, y: valueY, series: seriesItem.label, color: seriesItem.color });
                                    }
                                }}
                                onMouseLeave={() => setHovered(null)}
                            >
                                <rect
                                    x={x}
                                    y={Math.min(zeroY, valueY)}
                                    width={barWidth}
                                    height={Math.max(barHeight, 3)}
                                    rx="4"
                                    fill={seriesItem.color}
                                />
                                <title>{item.isPlaceholder
                                    ? `${item.label} - ${seriesItem.label}: visual placeholder, no confirmed data`
                                    : `${item.label} - ${seriesItem.label}: ${formatValue(value)}`}</title>
                            </g>
                        );
                    })}
                </g>
            ))}

            {hovered && (
                <g pointerEvents="none">
                    <rect x={tooltipX} y={tooltipY} width="120" height="20" rx="4" fill="#0F172A" />
                    <text x={tooltipX + 60} y={tooltipY + 14} textAnchor="middle" fontSize="9" fontWeight="800" fill="#FFFFFF">
                        {formatValue(hovered.value)}
                    </text>
                </g>
            )}
        </svg>
    );
}

function PieRenderer({ items, formatValue }) {
    const [hoveredIndex, setHoveredIndex] = useState(null);
    const positive = items.map((item, index) => ({ item, index, value: chartNumber(item.value) }))
        .filter(entry => entry.value !== null && entry.value > 0);
    const scale = Math.max(1, ...positive.map(entry => entry.value));
    const total = positive.reduce((sum, entry) => sum + entry.value / scale, 0);
    const size = 180;
    const center = size / 2;
    const radius = 65;
    const strokeWidth = 24;
    const slices = positive.map(({ item, index, value }, sliceIndex) => {
        const share = (value / scale) / total;
        const angle = share * 360;
        const startAngle = positive.slice(0, sliceIndex)
            .reduce((sum, entry) => sum + ((entry.value / scale) / total) * 360, 0);
        const coordinates = degrees => {
            const radians = (degrees - 90) * (Math.PI / 180);
            return { x: center + radius * Math.cos(radians), y: center + radius * Math.sin(radians) };
        };
        const start = coordinates(startAngle);
        const end = coordinates(startAngle + angle);
        const path = `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${angle > 180 ? 1 : 0} 1 ${end.x} ${end.y}`;
        return { item, index, value, share, path };
    });
    const centerText = hoveredIndex === null
        ? String(slices.length)
        : String(slices.find(slice => slice.index === hoveredIndex)?.item.label || '').slice(0, 12);

    return (
        <div className="personal-report-distribution">
            <svg viewBox={`0 0 ${size} ${size}`} className="personal-report-pie"
                role="img" aria-label={slices.length ? 'Pie chart' : 'Empty pie chart'}>
                {!slices.length && <circle cx={center} cy={center} r={radius} fill="none" stroke="#CBD5E1" strokeWidth={strokeWidth} />}
                {slices.length === 1 ? (
                    <circle
                        cx={center}
                        cy={center}
                        r={radius}
                        fill="none"
                        stroke={CHART_COLORS[slices[0].index % CHART_COLORS.length]}
                        strokeWidth={hoveredIndex === slices[0].index ? strokeWidth + 4 : strokeWidth}
                        onMouseEnter={() => setHoveredIndex(slices[0].index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                    >
                        <title>{`${slices[0].item.label}: ${formatValue(slices[0].value)} (100.0%)`}</title>
                    </circle>
                ) : slices.map(({ item, index, value, share, path }) => (
                    <path
                        key={`${item.label}-${index}`}
                        d={path}
                        fill="none"
                        stroke={CHART_COLORS[index % CHART_COLORS.length]}
                        strokeWidth={hoveredIndex === index ? strokeWidth + 4 : strokeWidth}
                        strokeLinecap="butt"
                        onMouseEnter={() => setHoveredIndex(index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                    >
                        <title>{`${item.label}: ${formatValue(value)} (${(share * 100).toFixed(1)}%)`}</title>
                    </path>
                ))}
                <text x={center} y={center - 3} textAnchor="middle" fontSize="9" fontWeight="800" fill={LABEL}>
                    {slices.length ? 'Segments' : 'No data'}
                </text>
                {slices.length > 0 && (
                    <text x={center} y={center + 12} textAnchor="middle" fontSize="11" fontWeight="900" fill="#0F172A">
                        {centerText}
                    </text>
                )}
            </svg>
            {items.length > 0 && (
                <ul className="personal-report-pie-legend" aria-label="Pie chart categories">
                    {items.map((item, index) => {
                        const value = chartNumber(item.value);
                        const slice = slices.find(entry => entry.index === index);
                        const detail = value === null
                            ? 'Value unavailable'
                            : `${slice ? `${(slice.share * 100).toFixed(1)}%` : 'Not represented'} (${formatValue(value)})`;
                        return (
                            <li key={`${item.label}-${index}`}
                                onMouseEnter={() => slice && setHoveredIndex(index)}
                                onMouseLeave={() => setHoveredIndex(null)}>
                                <span>
                                    <i style={{ background: slice ? CHART_COLORS[index % CHART_COLORS.length] : '#94A3B8' }} />
                                    <span title={item.label}>{item.label}</span>
                                </span>
                                <strong>{detail}</strong>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

export default function PersonalReportCharts({
    data = [],
    supportedCharts = [],
    defaultChart,
    title,
    periodLabel,
    categoryLabel = 'Category',
    description,
    dataState = 'ready',
    emptyLabels = [],
    emptyMessage,
    primaryLabel = 'Amount',
    secondaryLabel,
    currencySymbol = '₹',
    valueType,
    fromDate = '',
    toDate = '',
}) {
    const [selection, setSelection] = useState(null);
    const [page, setPage] = useState(0);
    const chartType = [selection, defaultChart, ...supportedCharts].find(type => supportedCharts.includes(type));
    const isPie = chartType === 'pie';
    const monthly = categoryLabel === 'Month';
    const chartData = monthly
        ? buildMonthlyData(data, emptyLabels, fromDate, toDate, secondaryLabel, dataState)
        : { items: dataState === 'ready' ? data : [], labels: dataState === 'ready' && data.length ? data.map(item => String(item.label)) : emptyLabels };
    const pageCount = Math.ceil(chartData.items.length / ITEMS_PER_PAGE);
    const activePage = Math.min(page, Math.max(0, pageCount - 1));
    const firstItem = activePage * ITEMS_PER_PAGE;
    const items = isPie
        ? chartData.items.filter(item => !monthly || item.hasRecords)
        : chartData.items.slice(firstItem, firstItem + ITEMS_PER_PAGE);
    const labels = isPie ? [] : chartData.labels.slice(firstItem, firstItem + ITEMS_PER_PAGE);
    const series = [{ key: 'value', label: primaryLabel, color: PRIMARY }];
    if (secondaryLabel && !isPie) series.push({ key: 'secondaryValue', label: secondaryLabel, color: SECONDARY });
    const formatValue = valueType === 'number'
        ? value => safeNum(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })
        : value => formatCurrency(value, currencySymbol);
    const chartButtons = CHART_BUTTONS.filter(button => supportedCharts.includes(button.id));
    const ChartIcon = CHART_BUTTONS.find(button => button.id === chartType)?.icon ?? BarChart3;
    const hasRecords = dataState === 'ready' && data.length > 0;
    const hasValues = items.some(item => series.some(({ key }) => chartNumber(item[key]) !== null));
    const hasPieSlices = items.some(item => (chartNumber(item.value) ?? 0) > 0);
    const isVisualPlaceholder = dataState === 'unavailable' && monthly && !isPie;

    return (
        <section className="personal-report-chart-card" aria-label={`${title} chart`}>
            <div className="personal-report-chart-header">
                <div className="personal-report-chart-title">
                    <span className="personal-report-chart-icon"><ChartIcon size={16} aria-hidden="true" /></span>
                    <div>
                        <h3>{title} chart</h3>
                        <p>{periodLabel}</p>
                    </div>
                </div>
                <div className="personal-report-chart-switcher" role="group" aria-label="Chart type">
                    {chartButtons.map(({ id, label, icon }) => (
                        <button key={id} type="button" aria-pressed={chartType === id} onClick={() => setSelection(id)}>
                            {createElement(icon, { size: 13, 'aria-hidden': true })}{label}
                        </button>
                    ))}
                </div>
            </div>
            {!isPie && (
                <ul className="personal-report-legend" aria-label="Chart legend">
                    {series.map(({ key, label, color }) => <li key={key}><i style={{ background: color }} />{label}</li>)}
                </ul>
            )}
            {isPie ? (
                <PieRenderer items={hasRecords ? items : []} formatValue={formatValue} />
            ) : (
                <div className="personal-report-plot-holder">
                    <CartesianRenderer
                        type={chartType}
                        items={items}
                        labels={labels}
                        series={series}
                        formatValue={formatValue}
                        currencySymbol={currencySymbol}
                        valueType={valueType}
                        categoryLabel={categoryLabel}
                        primaryLabel={primaryLabel}
                    />
                </div>
            )}
            {!isPie && pageCount > 1 && (
                <div className="personal-report-chart-pages" aria-label="Chart pages">
                    <button type="button" aria-label="Previous chart page" disabled={activePage === 0}
                        onClick={() => setPage(activePage - 1)}><ChevronLeft size={15} /></button>
                    <span aria-live="polite">{firstItem + 1}-{firstItem + items.length} of {chartData.items.length}</span>
                    <button type="button" aria-label="Next chart page" disabled={activePage === pageCount - 1}
                        onClick={() => setPage(activePage + 1)}><ChevronRight size={15} /></button>
                </div>
            )}
            {(!hasRecords || (isPie && !hasPieSlices) || (!isPie && !hasValues)) && (
                <p className={`personal-report-empty-chart${isVisualPlaceholder ? ' personal-report-empty-chart--placeholder' : ''}`} role="status">
                    {isVisualPlaceholder
                        ? 'Visual placeholder only: no confirmed report data is available.'
                        : dataState !== 'ready' || !hasRecords
                            ? emptyMessage
                        : isPie
                            ? 'There are no positive values to chart.'
                            : 'No chart values are available.'}
                </p>
            )}
            <aside className="personal-report-chart-about" aria-label="About this chart">
                <h4>About this chart</h4>
                <p>{description}</p>
            </aside>
        </section>
    );
}
