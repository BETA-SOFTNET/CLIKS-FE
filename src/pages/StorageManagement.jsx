import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { Cloud, X } from 'lucide-react';
import { useStorageUsage } from '../hooks/useStorageUsage';

export default function StorageManagement() {
    const navigate = useNavigate();
    const location = useLocation();
    const { data: storageData, isPending, hasStorageSession, isError, error } = useStorageUsage();
    const formattedPercent = storageData && Number(storageData.usedPercent.toFixed(2));
    const returnToPrevious = Boolean(location.state?.storageBackground);
    const close = () => returnToPrevious ? navigate(-1) : navigate('/books/dashboard', { replace: true });

    useEffect(() => {
        const handleEscape = event => {
            if (event.key === 'Escape') {
                if (returnToPrevious) navigate(-1);
                else navigate('/books/dashboard', { replace: true });
            }
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [navigate, returnToPrevious]);

    return createPortal(
        <div onClick={close} style={{
            position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)', zIndex: 99999, display: 'flex',
            alignItems: 'center', justifyContent: 'center', padding: '1rem',
        }}>
            <Motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="storage-breakdown-heading"
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                onClick={event => event.stopPropagation()}
                style={{
                    backgroundColor: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '680px',
                    maxHeight: 'calc(100dvh - 2rem)', display: 'flex', flexDirection: 'column',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0',
                    overflow: 'hidden', fontFamily: "'Inter', sans-serif",
                }}
            >
                {/* Modal Header */}
                <div style={{
                    padding: '1.25rem 1.5rem',
                    borderBottom: '1px solid #F1F5F9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '12px',
                            backgroundColor: '#2563EB',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#FFFFFF',
                            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)'
                        }}>
                            <Cloud size={24} />
                        </div>
                        <div>
                            <h3 id="storage-breakdown-heading" style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: '#1E293B' }}>
                                Storage Allocation & Content
                            </h3>
                            <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#64748B', fontWeight: '500' }}>
                                Individual Storage Breakdown{storageData && ` (${storageData.usedFormatted} of ${storageData.totalCapacityFormatted} used)`}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        aria-label="Close storage breakdown"
                        autoFocus
                        onClick={close}
                        style={{
                            background: '#FFFFFF',
                            border: '1px solid #CBD5E1',
                            borderRadius: '50%',
                            width: '32px',
                            height: '32px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            color: '#64748B',
                            transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.color = '#0F172A'}
                        onMouseLeave={(e) => e.currentTarget.style.color = '#64748B'}
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Modal Body */}
                <div style={{ padding: 'clamp(0.7rem, 4vw, 1.5rem)', display: 'flex', flexDirection: 'column', gap: '1.25rem', minHeight: 0, overflowY: 'auto' }}>
                    {isError && <p role="alert" style={{ margin: 0, color: '#B91C1C' }}>
                        {storageData ? 'Could not refresh storage usage. Showing the last available usage.' : error.message}
                    </p>}
                    {isPending && <p role="status" style={{ margin: 0 }}>Loading storage usage...</p>}
                    {!isPending && !hasStorageSession && (
                        <p role="status" style={{ margin: 0 }}>Storage usage is unavailable without a verified CLIKS account session.</p>
                    )}
                    {storageData && <>
                        {/* Summary Stat Cards */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '1rem' }}>
                            <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '0.85rem 1rem' }}>
                                <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Total Capacity</span>
                                <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#0F172A', marginTop: '2px' }}>{storageData.totalCapacityFormatted}</div>
                            </div>
                            <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '12px', padding: '0.85rem 1rem' }}>
                                <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#2563EB', textTransform: 'uppercase' }}>Used Storage</span>
                                <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#1E40AF', marginTop: '2px' }}>{`${storageData.usedFormatted} (${formattedPercent}%)`}</div>
                            </div>
                            <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '0.85rem 1rem' }}>
                                <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#16A34A', textTransform: 'uppercase' }}>Free Available</span>
                                <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#15803D', marginTop: '2px' }}>{storageData.freeFormatted}</div>
                            </div>
                        </div>

                        {/* Storage Capacity Usage Visual Progress Bar */}
                        <div style={{ backgroundColor: '#F8FAFC', padding: '1rem 1.15rem', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', fontSize: '0.82rem', fontWeight: '750', color: '#334155' }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <Cloud size={16} color="#2563EB" /> Storage Capacity Usage ({storageData.totalCapacityFormatted})
                                </span>
                                <span style={{ color: storageData.usedPercent > 90 ? '#DC2626' : '#2563EB', fontWeight: '850', fontSize: '0.85rem' }}>
                                    {formattedPercent}% Used ({storageData.usedFormatted}) • {storageData.freeFormatted} Free
                                </span>
                            </div>

                            {/* Proportional Capacity Bar: Shows usage against the server-reported capacity */}
                            <div style={{
                                display: 'flex',
                                height: '14px',
                                width: '100%',
                                borderRadius: '999px',
                                overflow: 'hidden',
                                backgroundColor: '#E2E8F0',
                                border: '1px solid #CBD5E1',
                                padding: '1px',
                                boxSizing: 'border-box'
                            }}>
                                {storageData.moduleBreakdown.map((item, idx) => {
                                    const totalCap = storageData.totalCapacityBytes;
                                    const pct = totalCap > 0 ? (item.bytes / totalCap) * 100 : 0;
                                    if (!item.bytes || item.bytes <= 0) return null;
                                    // Ensure small used space has at least 1.2% visible width
                                    const visualPct = Math.max(1.2, pct);
                                    return (
                                        <div
                                            key={idx}
                                            style={{
                                                width: `${visualPct}%`,
                                                backgroundColor: item.color,
                                                height: '100%',
                                                transition: 'width 0.3s ease'
                                            }}
                                            title={`${item.module}: ${item.formatted} (${pct.toFixed(2)}% of ${storageData.totalCapacityFormatted})`}
                                        />
                                    );
                                })}
                                {storageData.usedBytes === 0 && (
                                    <div style={{ width: '100%', height: '100%', backgroundColor: '#E2E8F0', borderRadius: '999px' }} />
                                )}
                            </div>

                            {/* Footprint Indicator */}
                            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem', marginTop: '0.75rem', fontSize: '0.74rem', color: '#64748B' }}>
                                {storageData.moduleBreakdown.map((item, idx) => (
                                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color, flexShrink: 0 }} />
                                        <span style={{ fontWeight: item.bytes > 0 ? '750' : '500', color: item.bytes > 0 ? '#0F172A' : '#64748B' }}>
                                            {item.module.split(' ')[0]}: {item.formatted || '0 KB'}
                                        </span>
                                    </div>
                                ))}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: 'auto' }}>
                                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#94A3B8', flexShrink: 0 }} />
                                    <span style={{ fontWeight: '700', color: '#15803D' }}>Available: {storageData.freeFormatted}</span>
                                </div>
                            </div>
                        </div>

                        {/* Clean Module Allocation & Usage Table */}
                        <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                                <thead>
                                    <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                        <th style={{ padding: '0.75rem 1rem', fontWeight: '750', color: '#475569' }}>Module</th>
                                        <th style={{ padding: '0.75rem 1rem', fontWeight: '750', color: '#475569', textAlign: 'center' }}>Allocated Quota</th>
                                        <th style={{ padding: '0.75rem 1rem', fontWeight: '750', color: '#475569', textAlign: 'center' }}>Space Used</th>
                                        <th style={{ padding: '0.75rem 1rem', fontWeight: '750', color: '#475569' }}>Main File Types</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {storageData.moduleBreakdown.map((item, idx) => (
                                        <tr key={idx} style={{ borderBottom: idx < storageData.moduleBreakdown.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
                                            <td style={{ padding: '0.75rem 1rem', fontWeight: '700', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color, display: 'inline-block', flexShrink: 0 }} />
                                                {item.module}
                                            </td>
                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                                                <span style={{ backgroundColor: '#F1F5F9', color: '#475569', padding: '3px 8px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: '750', border: '1px solid #E2E8F0' }}>
                                                    {item.allocatedFormatted || item.typicalQuota} ({item.typicalQuota})
                                                </span>
                                            </td>
                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                                                <span style={{
                                                    backgroundColor: item.bytes > 0 ? item.badgeBg : '#F8FAFC',
                                                    color: item.bytes > 0 ? item.color : '#94A3B8',
                                                    padding: '3px 10px',
                                                    borderRadius: '999px',
                                                    fontSize: '0.8rem',
                                                    fontWeight: '800',
                                                    border: `1px solid ${item.bytes > 0 ? item.color + '40' : '#E2E8F0'}`
                                                }}>
                                                    {item.formatted || '0 Bytes'}
                                                </span>
                                            </td>
                                            <td style={{ padding: '0.75rem 1rem', color: '#64748B', fontWeight: '500' }}>
                                                {item.files}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>}
                </div>

                {/* Modal Footer */}
                <div style={{
                    padding: '1rem 1.5rem',
                    borderTop: '1px solid #F1F5F9',
                    backgroundColor: '#F8FAFC',
                    display: 'flex',
                    justifyContent: 'flex-end'
                }}>
                    <button
                        type="button"
                        onClick={close}
                        style={{
                            padding: '0.55rem 1.25rem',
                            backgroundColor: '#2563EB',
                            color: '#FFFFFF',
                            borderRadius: '10px',
                            border: 'none',
                            fontWeight: '750',
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(37, 99, 235, 0.2)'
                        }}
                    >
                        Close Breakdown
                    </button>
                </div>
            </Motion.div>
        </div>,
        document.body,
    );
}
