import { useRef, useState } from 'react';
import { ArrowLeftRight, Plus, Trash2 } from 'lucide-react';
import CalculatorModal from '../calculators/CalculatorModal';
import { calculateRebalance } from '../calculators/planningCalculations';
import { toFiniteFinancialNumber } from '../../../lib/formatCurrency';

const calculator = {
    id: 'investment-rebalance',
    name: 'Portfolio Rebalancing Calculator',
    icon: ArrowLeftRight,
    description: 'Compare your current portfolio with a target allocation.',
    fields: [],
};
const percent = value => `${Number(value.toFixed(2))}%`;
const fieldStyle = { width: '100%', minWidth: 0, padding: '0.42rem', borderRadius: 8, border: '1px solid var(--border-color, #CBD5E1)' };
const formatPercent = value => value === null ? 'Not calculated' : percent(value);
const normalizeAssets = investments => (Array.isArray(investments) ? investments.filter(Boolean) : []).map((investment, index) => ({
    id: `holding-${index}`,
    name: String(investment.name || investment.type || ''),
    value: toFiniteFinancialNumber(investment.current_value) ?? '',
    target: '',
    cash: /^cash\b/i.test(investment.type ?? '') || /^cash\b/i.test(investment.name ?? ''),
}));

export default function InvestmentRebalanceModal({ investments, formatAmount, onClose }) {
    const [assets, setAssets] = useState(() => normalizeAssets(investments));
    const nextId = useRef(0);
    const update = (id, values) => setAssets(previous => previous.map(asset => asset.id === id ? { ...asset, ...values } : asset));
    const calculated = calculateRebalance(assets);
    const values = assets.map(asset => toFiniteFinancialNumber(asset.value));
    const total = values.reduce((sum, value) => sum + (value ?? 0), 0);
    const hasAllocation = total > 0 && Number.isFinite(total) && values.every(value => value !== null && value >= 0);
    const targetTotal = assets.reduce((sum, asset) => sum + (toFiniteFinancialNumber(asset.target) ?? 0), 0);
    const result = {
        summaryMetrics: [
            { label: 'Total Portfolio Market Value', value: hasAllocation ? total : 0, format: 'currency', primary: true },
            { label: 'Total Amount to Buy', value: calculated?.buy ?? 0, format: 'currency' },
            { label: 'Total Amount to Sell', value: calculated?.sell ?? 0, format: 'currency' },
            { label: 'Assets Requiring Rebalancing', value: calculated?.adjustments ?? 0, format: 'number' },
            { label: 'Post-Rebalancing Status', value: calculated
                ? (calculated.adjustments ? 'Targets met after the listed adjustments' : 'Already at target allocation')
                : 'Awaiting valid targets and market values', format: 'text' },
        ],
        visuals: [{
            title: 'Current vs Target Allocation',
            percent: true,
            seriesLabels: ['Current', 'Target'],
            entries: calculated?.rows.map(row => ({ label: row.name, values: [row.currentPercent, row.targetPercent] })) ?? [],
        }],
        detailTables: [{
            title: 'Rebalancing Breakdown',
            columns: ['Asset', 'Current Market Value', 'Current Allocation', 'Target Allocation', 'Target Value', 'Action', 'Adjustment Amount'],
            protectText: true,
            rows: calculated?.rows.map(row => [row.name, row.current, percent(row.currentPercent), percent(row.targetPercent),
                row.target, row.action, Math.abs(row.adjustment)]) ?? [],
            emptyMessage: 'Enter valid market values and target allocations that add up to 100%.',
        }],
        assumptions: 'This calculator does not execute trades. Estimates exclude transaction charges, taxes and liquidity constraints. Cash adjustments are separate from buy and sell totals.',
    };
    const inputs = (
        <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800 }}>Investment Portfolio</h4>
                <button type="button" onClick={() => {
                    const id = `manual-${nextId.current++}`;
                    setAssets(previous => [...previous, { id, name: '', value: '0', target: '', cash: false }]);
                }} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.4rem', color: '#1B6B3A', fontWeight: 800 }}>
                    <Plus size={15} aria-hidden="true" /> Add Asset
                </button>
            </div>
            {assets.length === 0 && <p style={{ fontSize: '0.78rem' }}>Add an asset to start a rebalancing scenario.</p>}
            {assets.map((asset, index) => (
                <fieldset key={asset.id} style={{ display: 'grid', gap: '0.4rem', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: 9, padding: '0.6rem', minWidth: 0 }}>
                    <legend style={{ fontSize: '0.75rem', fontWeight: 800 }}>Asset {index + 1}</legend>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'end' }}>
                        <label style={{ flex: 1, fontSize: '0.76rem' }}>
                            Asset name or class
                            <input type="text" maxLength={100} value={asset.name} style={fieldStyle} onChange={event => update(asset.id, { name: event.target.value })} />
                        </label>
                        <button type="button" aria-label={`Remove asset ${index + 1}`} onClick={() => setAssets(previous => previous.filter(item => item.id !== asset.id))}
                            style={{ padding: '0.5rem', color: '#B91C1C' }}><Trash2 size={17} /></button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 100px), 1fr))', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.76rem' }}>
                            Current market value
                            <input type="number" min="0" step="any" value={asset.value} style={fieldStyle} onChange={event => update(asset.id, { value: event.target.value })} />
                        </label>
                        <label style={{ fontSize: '0.76rem' }}>
                            <span>Target allocation (%)</span>
                            <input type="number" min="0" max="100" step="any" value={asset.target} style={fieldStyle} onChange={event => update(asset.id, { target: event.target.value })} />
                        </label>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.75rem' }}>Current allocation {formatPercent(hasAllocation ? values[index] / total * 100 : null)}</p>
                    <label style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', fontSize: '0.75rem' }}>
                        <input type="checkbox" checked={asset.cash} onChange={event => update(asset.id, { cash: event.target.checked })} /> Cash balance
                    </label>
                </fieldset>
            ))}
            <p style={{ margin: 0, fontSize: '0.76rem' }}>Total target allocation {percent(targetTotal)} of 100%</p>
        </>
    );

    return <CalculatorModal calculator={calculator} onClose={onClose} scenario={{
        inputs, result, valid: Boolean(calculated), formatMoney: formatAmount,
        reset: () => setAssets(normalizeAssets(investments)),
    }} />;
}
