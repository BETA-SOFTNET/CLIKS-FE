import React, { useState } from 'react';
import { PieChart, Plus, TrendingUp, TrendingDown, Trash2, X } from 'lucide-react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { financialChangeColor, formatFinancialCurrency, formatFinancialReturn, toFiniteFinancialNumber } from '../../../lib/formatCurrency';
import InvestmentRebalanceModal from './InvestmentRebalanceModal';
import { getInvestmentPerformance, sumInvestmentValues } from '../../../lib/investmentPerformance';

const InvestmentPortfolio = ({ investments, onAddInvestment, onDeleteInvestment, currencySymbol, status }) => {
  const [showModal, setShowModal] = useState(false);
  const [showRebalance, setShowRebalance] = useState(false);
  const [formData, setFormData] = useState({ name: '', category: 'Stocks', amount: '', purchase_date: '', current_value: '' });

  const totalInvested = sumInvestmentValues(investments, investment => investment?.amount_invested);
  const totalCurrent = sumInvestmentValues(investments, investment => investment?.current_value);
  const { profit: totalProfit, returnPct: totalReturn } = getInvestmentPerformance(totalInvested, totalCurrent);
  const formatAmount = (amount, signed = false) =>
    formatFinancialCurrency(toFiniteFinancialNumber(amount) ?? 0, currencySymbol, { signed, maximumFractionDigits: 2 });

  const categories = ['Mutual Funds', 'Stocks', 'Fixed Deposits', 'Gold', 'Bonds', 'NPS', 'PPF', 'Real Estate', 'Crypto', 'Other'];

  const handleSave = () => {
    onAddInvestment({
      name: formData.name,
      type: formData.category,
      amount_invested: formData.amount,
      ...(formData.current_value !== '' ? { current_value: formData.current_value } : {}),
      purchase_date: formData.purchase_date
    });
    setShowModal(false);
    setFormData({ name: '', category: 'Stocks', amount: '', purchase_date: '', current_value: '' });
  };

  return (
    <div style={{ background: 'white', borderRadius: '16px', padding: '1.359rem', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.812rem' }}>
        <div data-tour="accounting-investments-heading" style={{ display: 'flex', alignItems: 'center', gap: '0.68rem' }}>
          <div style={{ width: 42, height: 42, borderRadius: '12px', background: '#EEF2FF', color: '#4F46E5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><PieChart size={22} /></div>
          <div>
            <h3 style={{ fontSize: '0.997rem', fontWeight: 800, color: '#1E293B', margin: 0 }}>Investment Portfolio</h3>
            <p style={{ fontSize: '0.68rem', color: '#64748B', margin: 0 }}>Real-time asset allocation & performance</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-end' }}>
          <button type="button" onClick={() => setShowRebalance(true)} style={{ border: '1px solid #BBF7D0', borderRadius: '10px', background: '#ECFDF5', color: '#166534', padding: '0.544rem 0.8rem', fontWeight: 700, fontSize: '0.77rem', cursor: 'pointer' }}>Investment Rebalance</button>
          <button onClick={() => setShowModal(true)} style={{ background: '#4F46E5', border: 'none', color: 'white', padding: '0.544rem 1.087rem', borderRadius: '10px', fontWeight: 700, fontSize: '0.77rem', cursor: 'pointer' }}>
            + Add Investment
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '1.359rem', marginBottom: '1.812rem' }}>
        <div style={{ padding: '1.133rem', background: '#F8FAFC', borderRadius: '20px', border: '1px solid #F1F5F9' }}>
          <span style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Market Value</span>
          <div style={{ fontSize: '1.359rem', fontWeight: 900, color: '#1E293B', margin: '4px 0' }}>{formatAmount(totalCurrent)}</div>
          <div style={{ fontSize: '0.725rem', fontWeight: 700, color: financialChangeColor(totalProfit), display: 'flex', alignItems: 'center', gap: '4px' }}>
            {totalProfit > 0 && <TrendingUp size={14} />}
            {totalProfit < 0 && <TrendingDown size={14} />}
            {totalReturn ? formatFinancialReturn(totalReturn) : '0%'} ({formatAmount(totalProfit, true)})
          </div>
        </div>
        <div style={{ padding: '1.133rem', background: '#F8FAFC', borderRadius: '20px', border: '1px solid #F1F5F9' }}>
          <span style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Cost Basis</span>
          <div style={{ fontSize: '1.359rem', fontWeight: 900, color: '#64748B', margin: '4px 0' }}>{formatAmount(totalInvested)}</div>
          <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontWeight: 600 }}>Total Principal Invested</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '0.906rem' }}>
        {!Array.isArray(investments) || investments.length === 0 ? (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '2.719rem', border: '1px dashed #CBD5E1', borderRadius: '20px', color: '#94A3B8' }}>
            {status === 'Loading…' ? status : Array.isArray(investments) ? 'Your portfolio is empty. Add your first asset!' : 'Portfolio data unavailable.'}
          </div>
        ) : investments.filter(Boolean).map(inv => {
          const invested = toFiniteFinancialNumber(inv.amount_invested);
          const current = toFiniteFinancialNumber(inv.current_value);
          const { returnPct } = getInvestmentPerformance(invested, current);
          return (
            <div key={inv.id} style={{ padding: '1.133rem', border: '1px solid #F1F5F9', borderRadius: '20px', background: '#fff', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.68rem' }}>
                <span style={{ fontSize: '0.589rem', fontWeight: 800, background: '#EFF6FF', color: '#1D4ED8', padding: '0.181rem 0.544rem', borderRadius: '6px' }}>{inv.type}</span>
                <div style={{ display: 'flex', gap: '0.453rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: financialChangeColor(returnPct) }}>{returnPct ? formatFinancialReturn(returnPct) : '0%'}</span>
                    <button onClick={() => onDeleteInvestment(inv.id)} style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer', padding: 0 }}><Trash2 size={14} /></button>
                </div>
              </div>
              <h4 style={{ fontSize: '0.906rem', fontWeight: 800, color: '#1E293B', margin: '0 0 0.906rem 0' }}>{inv.name}</h4>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                  <div style={{ fontSize: '0.589rem', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase' }}>Current Value</div>
                  <div style={{ fontSize: '0.997rem', fontWeight: 900, color: '#1E293B' }}>{formatAmount(current)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.589rem', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase' }}>Invested</div>
                  <div style={{ fontSize: '0.77rem', fontWeight: 700, color: '#64748B' }}>{formatAmount(invested)}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showRebalance && <InvestmentRebalanceModal investments={investments}
        formatAmount={formatAmount} onClose={() => setShowRebalance(false)} />}

      <AnimatePresence>
        {showModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}>
            <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ width: '95%', maxWidth: '450px', background: '#fff', borderRadius: '16px', padding: '1.812rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', position: 'relative' }}>
              <button onClick={() => setShowModal(false)} style={{ position: 'absolute', top: '1.359rem', right: '1.359rem', background: '#F1F5F9', border: 'none', borderRadius: '50%', padding: '0.453rem', cursor: 'pointer' }}><X size={20} /></button>
              <h2 style={{ fontSize: '1.133rem', fontWeight: 900, color: '#1E293B', marginBottom: '1.359rem' }}>Add Asset to Portfolio</h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.906rem' }}>
                <div>
                  <label style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>ASSET NAME</label>
                  <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} style={{ width: '100%', padding: '0.589rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} placeholder="e.g. HDFC Bank Ltd" />
                </div>
                <div>
                  <label style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>ASSET CATEGORY</label>
                  <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} style={{ width: '100%', padding: '0.589rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white' }}>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.906rem' }}>
                  <div>
                    <label style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>INVESTED AMOUNT</label>
                    <input type="number" value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} style={{ width: '100%', padding: '0.589rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>CURRENT VALUE</label>
                    <input type="number" value={formData.current_value} onChange={e => setFormData({...formData, current_value: e.target.value})} style={{ width: '100%', padding: '0.589rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '0.634rem', fontWeight: 800, color: '#64748B', display: 'block', marginBottom: '0.363rem' }}>PURCHASE DATE</label>
                  <input type="date" value={formData.purchase_date} onChange={e => setFormData({...formData, purchase_date: e.target.value})} style={{ width: '100%', padding: '0.589rem', borderRadius: '10px', border: '1px solid #E2E8F0' }} />
                </div>
                <button onClick={handleSave} style={{ marginTop: '0.906rem', width: '100%', padding: '0.906rem', borderRadius: '12px', background: '#4F46E5', color: 'white', border: 'none', fontWeight: 800, cursor: 'pointer' }}>
                  Confirm Asset Addition
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default InvestmentPortfolio;
