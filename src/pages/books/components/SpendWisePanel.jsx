import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Plus,
    Package,
    IndianRupee,
    Wrench,
    Bike,
    Car,
    Wind,
    Snowflake,
    Laptop,
    Smartphone,
    Home,
    Cpu,
    Pencil,
    Trash2,
    History,
    RefreshCw,
} from 'lucide-react';
import { spendWiseService } from '../../../services';
import { formatBookEntryAmount } from '../../../lib/bookEntry';
import { customConfirm } from '../../../utils/customConfirm';
import {
    computeProductMetrics,
    computeSpendWiseSummary,
    calculateWarrantyExpiryDate,
} from './spendWiseUtils';
import {
    AddSpendWiseProductModal,
    AddSpendWiseCostModal,
    SpendWiseHistoryModal,
} from './SpendWiseModals';

const CATEGORY_ICON_MAP = {
    Bike,
    Car,
    AC: Wind,
    Refrigerator: Snowflake,
    Laptop,
    Mobile: Smartphone,
    'Washing Machine': RefreshCw,
    'Home Appliances': Home,
    Electronics: Cpu,
    Other: Package,
};

const normalizeProducts = (res) => {
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.products)) return res.products;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.products)) return res.data.products;
    return [];
};

const SpendWisePanel = ({
    isProductModalOpen: controlledOpen,
    onCloseProductModal,
    hideTopAddButton = false,
} = {}) => {
    const queryClient = useQueryClient();
    const [internalModalOpen, setInternalModalOpen] = useState(false);
    const isProductModalOpen = controlledOpen !== undefined ? controlledOpen : internalModalOpen;
    const setIsProductModalOpen = (next) => {
        if (controlledOpen !== undefined) {
            if (!next) onCloseProductModal?.();
        } else {
            setInternalModalOpen(next);
        }
    };
    const [editingProduct, setEditingProduct] = useState(null);
    const [costModalProduct, setCostModalProduct] = useState(null);
    const [editingCost, setEditingCost] = useState(null);
    const [historyProductId, setHistoryProductId] = useState(null);
    const [modalError, setModalError] = useState('');
    const [feedback, setFeedback] = useState(null);

    const productsQuery = useQuery({
        queryKey: ['spendwise-products'],
        queryFn: () => spendWiseService.getProducts(),
        retry: false,
    });

    const products = useMemo(() => normalizeProducts(productsQuery.data), [productsQuery.data]);
    const summary = useMemo(() => computeSpendWiseSummary(products), [products]);

    const historyProduct = useMemo(
        () => products.find((p) => String(p.id ?? p._id) === String(historyProductId)) || null,
        [products, historyProductId]
    );

    const invalidateProducts = () => {
        queryClient.invalidateQueries({ queryKey: ['spendwise-products'] });
    };

    const saveProductMutation = useMutation({
        mutationFn: ({ id, payload }) =>
            id != null ? spendWiseService.updateProduct(id, payload) : spendWiseService.createProduct(payload),
        onSuccess: (_data, vars) => {
            invalidateProducts();
            setIsProductModalOpen(false);
            setEditingProduct(null);
            setModalError('');
            setFeedback({
                type: 'success',
                text: vars.id != null ? 'Product updated successfully.' : 'Product added to SpendWise.',
            });
        },
        onError: (err) => {
            setModalError(err?.response?.data?.message || err?.message || 'Unable to save product.');
        },
    });

    const deleteProductMutation = useMutation({
        mutationFn: (id) => spendWiseService.deleteProduct(id),
        onSuccess: (_data, deletedId) => {
            invalidateProducts();
            if (String(historyProductId) === String(deletedId)) {
                setHistoryProductId(null);
            }
            setFeedback({ type: 'success', text: 'Product removed from SpendWise.' });
        },
        onError: (err) => {
            setFeedback({
                type: 'error',
                text: err?.response?.data?.message || err?.message || 'Unable to delete product.',
            });
        },
    });

    const saveCostMutation = useMutation({
        mutationFn: ({ productId, costId, payload }) =>
            costId != null
                ? spendWiseService.updateCost(productId, costId, payload)
                : spendWiseService.createCost(productId, payload),
        onSuccess: (_data, vars) => {
            invalidateProducts();
            setCostModalProduct(null);
            setEditingCost(null);
            setModalError('');
            setFeedback({
                type: 'success',
                text: vars.costId != null ? 'Cost entry updated.' : 'Cost entry added to product.',
            });
        },
        onError: (err) => {
            setModalError(err?.response?.data?.message || err?.message || 'Unable to save cost entry.');
        },
    });

    const deleteCostMutation = useMutation({
        mutationFn: ({ productId, costId }) => spendWiseService.deleteCost(productId, costId),
        onSuccess: () => {
            invalidateProducts();
            setFeedback({ type: 'success', text: 'Cost entry deleted.' });
        },
        onError: (err) => {
            setFeedback({
                type: 'error',
                text: err?.response?.data?.message || err?.message || 'Unable to delete cost entry.',
            });
        },
    });

    const handleDeleteProduct = async (product) => {
        const pid = product.id ?? product._id;
        const ok = await customConfirm(`Delete "${product.name || product.product_name}" and its SpendWise cost history?`);
        if (ok) {
            deleteProductMutation.mutate(pid);
        }
    };

    const handleDeleteCost = async (product, cost) => {
        const pid = product.id ?? product._id;
        const cid = cost.id ?? cost._id;
        const ok = await customConfirm(`Delete this ${cost.category} cost entry of ${formatBookEntryAmount(cost.amount)}?`);
        if (ok) {
            deleteCostMutation.mutate({ productId: pid, costId: cid });
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* SpendWise Dashboard Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 850, color: 'var(--text-main, #0F172A)' }}>
                        SpendWise
                    </h2>
                    <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-muted, #64748B)', fontWeight: 500 }}>
                        Track owned products, warranties, and actual lifecycle maintenance or running expenses.
                    </p>
                </div>
                {!hideTopAddButton && (
                <button
                    type="button"
                    onClick={() => {
                        setEditingProduct(null);
                        setModalError('');
                        setIsProductModalOpen(true);
                    }}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.65rem 1.15rem',
                        borderRadius: '12px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                        color: '#FFFFFF',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        boxShadow: '0 6px 16px rgba(27, 107, 58, 0.22)',
                    }}
                >
                    <Plus size={16} /> Add SpendWise Product
                </button>
                )}
            </div>

            {feedback && (
                <div
                    role="status"
                    style={{
                        padding: '0.68rem 1rem',
                        borderRadius: '12px',
                        background: feedback.type === 'error' ? '#FEF2F2' : '#ECFDF5',
                        border: `1px solid ${feedback.type === 'error' ? '#FECACA' : '#A7F3D0'}`,
                        color: feedback.type === 'error' ? '#DC2626' : '#065F46',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                    }}
                >
                    {feedback.text}
                </div>
            )}

            {/* 3 SpendWise Summary Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                {[
                    { label: 'Total Products', value: String(summary.totalProducts), icon: Package, color: '#1B6B3A', bg: '#DCF2E4' },
                    { label: 'Total Purchase Value', value: formatBookEntryAmount(summary.totalPurchaseValue), icon: IndianRupee, color: '#2563EB', bg: '#DBEAFE' },
                    { label: 'Total Additional Expenses', value: formatBookEntryAmount(summary.totalAdditionalExpenses), icon: Wrench, color: '#D97706', bg: '#FEF3C7' },
                ].map((card) => (
                    <div
                        key={card.label}
                        style={{
                            background: 'var(--card-bg, #FFFFFF)',
                            padding: '1.1rem',
                            borderRadius: '16px',
                            border: '1px solid var(--border-color, #E2E8F0)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                        }}
                    >
                        <div>
                            <p style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-muted, #64748B)', textTransform: 'uppercase', margin: 0 }}>
                                {card.label}
                            </p>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-main, #0F172A)', margin: '0.2rem 0 0' }}>
                                {card.value}
                            </h3>
                        </div>
                        <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: card.bg, color: card.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <card.icon size={20} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Product Cards Grid */}
            {productsQuery.isLoading ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                    Loading SpendWise products...
                </div>
            ) : productsQuery.isError ? (
                <div style={{ background: 'var(--card-bg, #FFFFFF)', borderRadius: '16px', border: '1px solid #FECACA', padding: '2rem', textAlign: 'center' }}>
                    <p style={{ margin: '0 0 0.75rem', color: '#DC2626', fontWeight: 700 }}>
                        {productsQuery.error?.response?.data?.message || productsQuery.error?.message || 'Unable to load SpendWise products from backend.'}
                    </p>
                    <button
                        type="button"
                        onClick={() => productsQuery.refetch()}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.95rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontWeight: 750, cursor: 'pointer' }}
                    >
                        <RefreshCw size={14} /> Retry
                    </button>
                </div>
            ) : products.length === 0 ? (
                <div style={{ background: 'var(--card-bg, #FFFFFF)', borderRadius: '16px', border: '1px dashed var(--border-color, #CBD5E1)', padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted, #64748B)' }}>
                    No products tracked in SpendWise yet. Click <strong>+ Add SpendWise</strong> to add your first product.
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
                    {products.map((p) => {
                        const pid = p.id ?? p._id;
                        const m = computeProductMetrics(p);
                        const CatIcon = CATEGORY_ICON_MAP[p.category] || Package;
                        const expiry =
                            p.warrantyExpiryDate ||
                            p.warranty_expiry_date ||
                            calculateWarrantyExpiryDate(
                                p.purchaseDate || p.purchase_date,
                                p.warrantyValue ?? p.warranty_value,
                                p.warrantyUnit || p.warranty_unit
                            );
                        const wVal = p.warrantyValue ?? p.warranty_value;
                        const wUnit = p.warrantyUnit || p.warranty_unit || 'years';

                        return (
                            <div
                                key={pid}
                                onClick={() => setHistoryProductId(pid)}
                                style={{
                                    background: 'var(--card-bg, #FFFFFF)',
                                    borderRadius: '16px',
                                    border: '1px solid var(--border-color, #E2E8F0)',
                                    padding: '1.15rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.85rem',
                                    cursor: 'pointer',
                                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                                        <div style={{ width: 40, height: 40, borderRadius: '11px', background: '#DCF2E4', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <CatIcon size={20} />
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 850, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {p.name || p.product_name}
                                            </h3>
                                            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                                                {p.category} • Purchased {(p.purchaseDate || p.purchase_date || '').slice(0, 10)}
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.35rem' }} onClick={(e) => e.stopPropagation()}>
                                        <button
                                            type="button"
                                            aria-label={`Edit ${p.name || p.product_name}`}
                                            onClick={() => {
                                                setEditingProduct(p);
                                                setModalError('');
                                                setIsProductModalOpen(true);
                                            }}
                                            style={{ border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#1B6B3A', borderRadius: '8px', padding: '0.35rem', cursor: 'pointer', display: 'inline-flex' }}
                                        >
                                            <Pencil size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Delete ${p.name || p.product_name}`}
                                            onClick={() => handleDeleteProduct(p)}
                                            style={{ border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', borderRadius: '8px', padding: '0.35rem', cursor: 'pointer', display: 'inline-flex' }}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', padding: '0.65rem 0.75rem', borderRadius: '10px', background: 'var(--bg-color, #F8FAFC)', fontSize: '0.74rem' }}>
                                    <div>
                                        <div style={{ color: '#64748B', fontWeight: 600 }}>Purchase Price</div>
                                        <div style={{ fontWeight: 800 }}>{formatBookEntryAmount(m.purchasePrice)}</div>
                                    </div>
                                    <div>
                                        <div style={{ color: '#64748B', fontWeight: 600 }}>Ownership Expenses</div>
                                        <div style={{ fontWeight: 800, color: '#D97706' }}>{formatBookEntryAmount(m.totalAdditionalExpenses)}</div>
                                    </div>
                                </div>

                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                                    {wVal ? `Warranty: ${wVal} ${wUnit}${expiry ? ` (Exp: ${expiry})` : ''}` : 'Warranty: Not specified'}
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', paddingTop: '0.15rem' }} onClick={(e) => e.stopPropagation()}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingCost(null);
                                            setModalError('');
                                            setCostModalProduct(p);
                                        }}
                                        style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.48rem 0.75rem', borderRadius: '9px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.76rem', cursor: 'pointer' }}
                                    >
                                        <Plus size={14} /> Add Cost
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setHistoryProductId(pid)}
                                        style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.48rem 0.75rem', borderRadius: '9px', border: '1px solid var(--border-color, #CBD5E1)', background: 'var(--card-bg, #FFFFFF)', color: 'var(--text-main, #334155)', fontWeight: 750, fontSize: '0.76rem', cursor: 'pointer' }}
                                    >
                                        <History size={14} /> View History ({m.costsCount})
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <AddSpendWiseProductModal
                isOpen={isProductModalOpen}
                onClose={() => {
                    setIsProductModalOpen(false);
                    setEditingProduct(null);
                    setModalError('');
                }}
                onSubmit={(payload) =>
                    saveProductMutation.mutate({
                        id: editingProduct ? (editingProduct.id ?? editingProduct._id) : null,
                        payload,
                    })
                }
                editingProduct={editingProduct}
                isSaving={saveProductMutation.isPending}
                apiError={modalError}
            />

            <AddSpendWiseCostModal
                product={costModalProduct}
                editingCost={editingCost}
                onClose={() => {
                    setCostModalProduct(null);
                    setEditingCost(null);
                    setModalError('');
                }}
                onSubmit={(payload) =>
                    saveCostMutation.mutate({
                        productId: costModalProduct.id ?? costModalProduct._id,
                        costId: editingCost ? (editingCost.id ?? editingCost._id) : null,
                        payload,
                    })
                }
                isSaving={saveCostMutation.isPending}
                apiError={modalError}
            />

            <SpendWiseHistoryModal
                product={historyProduct}
                onClose={() => setHistoryProductId(null)}
                onAddCost={(prod) => {
                    setEditingCost(null);
                    setModalError('');
                    setCostModalProduct(prod);
                }}
                onEditCost={(prod, cost) => {
                    setEditingCost(cost);
                    setModalError('');
                    setCostModalProduct(prod);
                }}
                onDeleteCost={handleDeleteCost}
            />
        </div>
    );
};

export default SpendWisePanel;
