import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Package, Plus, Pencil, Trash2, Search, AlertCircle } from 'lucide-react';
import { formatBookEntryAmount } from '../../../lib/bookEntry';
import {
    SPENDWISE_PRODUCT_CATEGORIES,
    SPENDWISE_PAYMENT_MODES,
    getCostCategoriesForProduct,
    calculateWarrantyExpiryDate,
    computeProductMetrics,
    safeNum,
} from './spendWiseUtils';

const EMPTY_PRODUCT_FORM = {
    name: '',
    category: 'Bike',
    purchasePrice: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    warrantyValue: '',
    warrantyUnit: 'years',
    notes: '',
};

export const AddSpendWiseProductModal = ({
    isOpen,
    onClose,
    onSubmit,
    editingProduct = null,
    isSaving = false,
    apiError = '',
}) => {
    const [form, setForm] = useState(EMPTY_PRODUCT_FORM);
    const [validationError, setValidationError] = useState('');

    useEffect(() => {
        if (!isOpen) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        if (editingProduct) {
            setForm({
                name: editingProduct.name || editingProduct.product_name || '',
                category: editingProduct.category || 'Other',
                purchasePrice: String(editingProduct.purchasePrice ?? editingProduct.purchase_price ?? ''),
                purchaseDate: (editingProduct.purchaseDate || editingProduct.purchase_date || new Date().toISOString().slice(0, 10)).slice(0, 10),
                warrantyValue: String(editingProduct.warrantyValue ?? editingProduct.warranty_value ?? ''),
                warrantyUnit: editingProduct.warrantyUnit || editingProduct.warranty_unit || 'years',
                notes: editingProduct.notes || '',
            });
        } else {
            setForm(EMPTY_PRODUCT_FORM);
        }
        setValidationError('');

        const onKey = (e) => {
            if (e.key === 'Escape' && !isSaving) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKey);
        };
    }, [isOpen, editingProduct, isSaving, onClose]);

    const warrantyExpiryDate = useMemo(
        () => calculateWarrantyExpiryDate(form.purchaseDate, form.warrantyValue, form.warrantyUnit),
        [form.purchaseDate, form.warrantyValue, form.warrantyUnit]
    );

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isSaving) return;

        if (!form.name.trim()) {
            setValidationError('Product Name is required.');
            return;
        }
        const priceNum = Number(form.purchasePrice);
        if (!Number.isFinite(priceNum) || priceNum < 0 || form.purchasePrice === '') {
            setValidationError('Please enter a valid Purchase Price (₹0 or greater).');
            return;
        }
        if (!form.purchaseDate) {
            setValidationError('Purchase Date is required.');
            return;
        }
        const warrantyNum = form.warrantyValue === '' ? null : Number(form.warrantyValue);
        if (warrantyNum !== null && (!Number.isFinite(warrantyNum) || warrantyNum < 0)) {
            setValidationError('Warranty Period cannot be negative.');
            return;
        }

        setValidationError('');
        onSubmit({
            name: form.name.trim(),
            category: form.category,
            purchasePrice: priceNum,
            purchaseDate: form.purchaseDate,
            warrantyValue: warrantyNum,
            warrantyUnit: warrantyNum ? form.warrantyUnit : null,
            warrantyExpiryDate: warrantyExpiryDate || null,
            notes: form.notes.trim(),
        });
    };

    const errorMsg = validationError || apiError;

    return createPortal(
        <div
            role="presentation"
            onClick={() => !isSaving && onClose()}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.55)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
                zIndex: 10000,
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={editingProduct ? 'Edit SpendWise Product' : 'Add SpendWise'}
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'var(--card-bg, #FFFFFF)',
                    color: 'var(--text-main, #0F172A)',
                    borderRadius: '20px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    width: '100%',
                    maxWidth: '540px',
                    maxHeight: '90vh',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.28)',
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.1rem 1.35rem', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div style={{ width: 38, height: 38, borderRadius: '10px', background: '#DCF2E4', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Package size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 850 }}>
                                {editingProduct ? 'Edit Product' : 'Add SpendWise Product'}
                            </h3>
                            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--text-muted, #64748B)' }}>
                                Track purchase value, warranty, and ownership expenses.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Close modal"
                        disabled={isSaving}
                        onClick={onClose}
                        style={{ border: 'none', background: 'var(--bg-color, #F1F5F9)', borderRadius: '10px', padding: '0.45rem', cursor: 'pointer', color: 'var(--text-muted, #64748B)', display: 'flex' }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ padding: '1.25rem 1.35rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                    {errorMsg && (
                        <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 0.85rem', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', fontSize: '0.8rem', fontWeight: 700 }}>
                            <AlertCircle size={15} /> <span>{errorMsg}</span>
                        </div>
                    )}

                    <div>
                        <label htmlFor="sw-product-name" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                            Product Name *
                        </label>
                        <input
                            id="sw-product-name"
                            type="text"
                            required
                            placeholder="e.g. Royal Enfield Classic 350, LG Split AC"
                            value={form.name}
                            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.85rem', boxSizing: 'border-box' }}
                        />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                        <div>
                            <label htmlFor="sw-product-category" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Product Category *
                            </label>
                            <select
                                id="sw-product-category"
                                value={form.category}
                                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.85rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                            >
                                {SPENDWISE_PRODUCT_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="sw-purchase-price" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Purchase Price (₹) *
                            </label>
                            <input
                                id="sw-purchase-price"
                                type="number"
                                min="0"
                                step="any"
                                required
                                placeholder="e.g. 45000"
                                value={form.purchasePrice}
                                onChange={(e) => setForm((p) => ({ ...p, purchasePrice: e.target.value }))}
                                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.85rem', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                        <div>
                            <label htmlFor="sw-purchase-date" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Purchase Date *
                            </label>
                            <input
                                id="sw-purchase-date"
                                type="date"
                                required
                                value={form.purchaseDate}
                                onChange={(e) => setForm((p) => ({ ...p, purchaseDate: e.target.value }))}
                                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.85rem', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div>
                            <label htmlFor="sw-warranty-value" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Warranty Period (Optional)
                            </label>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                                <input
                                    id="sw-warranty-value"
                                    type="number"
                                    min="0"
                                    placeholder="e.g. 2"
                                    value={form.warrantyValue}
                                    onChange={(e) => setForm((p) => ({ ...p, warrantyValue: e.target.value }))}
                                    style={{ width: '100%', padding: '0.6rem 0.65rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.85rem', boxSizing: 'border-box' }}
                                />
                                <select
                                    aria-label="Warranty Unit"
                                    value={form.warrantyUnit}
                                    onChange={(e) => setForm((p) => ({ ...p, warrantyUnit: e.target.value }))}
                                    style={{ width: '100%', padding: '0.6rem 0.5rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.82rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                                >
                                    <option value="months">Months</option>
                                    <option value="years">Years</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {warrantyExpiryDate && (
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: '10px', background: '#ECFDF5', border: '1px solid #A7F3D0', fontSize: '0.8rem', color: '#065F46', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                            <span>Calculated Warranty Expiry Date</span>
                            <strong>{warrantyExpiryDate}</strong>
                        </div>
                    )}

                    <div>
                        <label htmlFor="sw-product-notes" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                            Notes (Optional)
                        </label>
                        <textarea
                            id="sw-product-notes"
                            rows={2}
                            placeholder="Serial number, dealer name, or warranty notes..."
                            value={form.notes}
                            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.85rem', resize: 'vertical', boxSizing: 'border-box' }}
                        />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.25rem' }}>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={onClose}
                            style={{ padding: '0.6rem 1.1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 750, fontSize: '0.82rem', cursor: 'pointer' }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            style={{ padding: '0.6rem 1.3rem', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: '#FFFFFF', fontWeight: 800, fontSize: '0.82rem', cursor: isSaving ? 'wait' : 'pointer', opacity: isSaving ? 0.7 : 1 }}
                        >
                            {isSaving ? 'Saving...' : 'Save Product'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
};

export const AddSpendWiseCostModal = ({
    product,
    editingCost = null,
    onClose,
    onSubmit,
    isSaving = false,
    apiError = '',
}) => {
    const costCategories = useMemo(
        () => getCostCategoriesForProduct(product?.category),
        [product?.category]
    );

    const [form, setForm] = useState({
        category: costCategories[0] || 'Other',
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        paymentMode: 'UPI',
        notes: '',
    });
    const [validationError, setValidationError] = useState('');

    useEffect(() => {
        if (!product) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        if (editingCost) {
            setForm({
                category: editingCost.category || costCategories[0] || 'Other',
                amount: String(editingCost.amount ?? ''),
                date: (editingCost.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
                paymentMode: editingCost.paymentMode || editingCost.payment_mode || 'UPI',
                notes: editingCost.notes || '',
            });
        } else {
            setForm({
                category: costCategories[0] || 'Other',
                amount: '',
                date: new Date().toISOString().slice(0, 10),
                paymentMode: 'UPI',
                notes: '',
            });
        }
        setValidationError('');

        const onKey = (e) => {
            if (e.key === 'Escape' && !isSaving) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKey);
        };
    }, [product, editingCost, costCategories, isSaving, onClose]);

    if (!product) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isSaving) return;

        const amt = Number(form.amount);
        if (!Number.isFinite(amt) || amt <= 0) {
            setValidationError('Amount must be greater than ₹0.');
            return;
        }
        if (!form.date) {
            setValidationError('Date is required.');
            return;
        }

        setValidationError('');
        onSubmit({
            category: form.category,
            amount: amt,
            date: form.date,
            paymentMode: form.paymentMode,
            notes: form.notes.trim(),
        });
    };

    const errorMsg = validationError || apiError;

    return createPortal(
        <div
            role="presentation"
            onClick={() => !isSaving && onClose()}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.55)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
                zIndex: 10001,
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={editingCost ? 'Edit Product Cost' : 'Add Product Cost'}
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'var(--card-bg, #FFFFFF)',
                    color: 'var(--text-main, #0F172A)',
                    borderRadius: '20px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    width: '100%',
                    maxWidth: '460px',
                    overflow: 'hidden',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.28)',
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.05rem 1.3rem', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 850 }}>
                            {editingCost ? 'Edit Cost Entry' : 'Add Cost'} — {product.name || product.product_name}
                        </h3>
                        <p style={{ margin: '2px 0 0', fontSize: '0.74rem', color: 'var(--text-muted, #64748B)' }}>
                            Category: {product.category}
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label="Close modal"
                        disabled={isSaving}
                        onClick={onClose}
                        style={{ border: 'none', background: 'var(--bg-color, #F1F5F9)', borderRadius: '10px', padding: '0.4rem', cursor: 'pointer', display: 'flex' }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ padding: '1.2rem 1.3rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {errorMsg && (
                        <div role="alert" style={{ padding: '0.6rem 0.8rem', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', fontSize: '0.78rem', fontWeight: 700 }}>
                            {errorMsg}
                        </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                        <div>
                            <label htmlFor="sw-cost-category" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Cost Category *
                            </label>
                            <select
                                id="sw-cost-category"
                                value={form.category}
                                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                                style={{ width: '100%', padding: '0.58rem 0.7rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                            >
                                {costCategories.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="sw-cost-amount" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Amount (₹) *
                            </label>
                            <input
                                id="sw-cost-amount"
                                type="number"
                                min="0.01"
                                step="any"
                                required
                                placeholder="0"
                                value={form.amount}
                                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                                style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                            />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                        <div>
                            <label htmlFor="sw-cost-date" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Date *
                            </label>
                            <input
                                id="sw-cost-date"
                                type="date"
                                required
                                value={form.date}
                                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                                style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                            />
                        </div>
                        <div>
                            <label htmlFor="sw-cost-mode" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                                Payment Mode *
                            </label>
                            <select
                                id="sw-cost-mode"
                                value={form.paymentMode}
                                onChange={(e) => setForm((p) => ({ ...p, paymentMode: e.target.value }))}
                                style={{ width: '100%', padding: '0.58rem 0.7rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                            >
                                {SPENDWISE_PAYMENT_MODES.map((m) => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="sw-cost-notes" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.3rem' }}>
                            Notes (Optional)
                        </label>
                        <input
                            id="sw-cost-notes"
                            type="text"
                            placeholder="e.g. Monthly fuel refill, service bill #204"
                            value={form.notes}
                            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                            style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', boxSizing: 'border-box' }}
                        />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', paddingTop: '0.25rem' }}>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={onClose}
                            style={{ padding: '0.58rem 1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 750, fontSize: '0.8rem', cursor: 'pointer' }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            style={{ padding: '0.58rem 1.2rem', borderRadius: '10px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.8rem', cursor: isSaving ? 'wait' : 'pointer' }}
                        >
                            {isSaving ? 'Saving...' : editingCost ? 'Update Cost' : 'Save Cost'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
};

export const SpendWiseHistoryModal = ({
    product,
    onClose,
    onAddCost,
    onEditCost,
    onDeleteCost,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');

    useEffect(() => {
        if (!product) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKey);
        };
    }, [product, onClose]);

    const costs = useMemo(() => (Array.isArray(product?.costs) ? product.costs : []), [product]);
    const availableCostCategories = useMemo(
        () => getCostCategoriesForProduct(product?.category),
        [product?.category]
    );

    const filteredCosts = useMemo(
        () =>
            costs.filter((c) => {
                const q = searchTerm.trim().toLowerCase();
                const matchesQ =
                    !q ||
                    String(c.category || '').toLowerCase().includes(q) ||
                    String(c.notes || '').toLowerCase().includes(q) ||
                    String(c.paymentMode || c.payment_mode || '').toLowerCase().includes(q);
                const matchesCat = categoryFilter === 'ALL' || c.category === categoryFilter;
                const dStr = String(c.date || '').slice(0, 10);
                const matchesFrom = !fromDate || (dStr && dStr >= fromDate);
                const matchesTo = !toDate || (dStr && dStr <= toDate);
                return matchesQ && matchesCat && matchesFrom && matchesTo;
            }),
        [costs, searchTerm, categoryFilter, fromDate, toDate]
    );

    if (!product) return null;

    const metrics = computeProductMetrics(product);
    const expiry =
        product.warrantyExpiryDate ||
        product.warranty_expiry_date ||
        calculateWarrantyExpiryDate(
            product.purchaseDate || product.purchase_date,
            product.warrantyValue ?? product.warranty_value,
            product.warrantyUnit || product.warranty_unit
        );

    return createPortal(
        <div
            role="presentation"
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.55)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
                zIndex: 10000,
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={`${product.name || product.product_name} Cost History`}
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: 'var(--card-bg, #FFFFFF)',
                    color: 'var(--text-main, #0F172A)',
                    borderRadius: '20px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    width: '100%',
                    maxWidth: '820px',
                    maxHeight: '90vh',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
                }}
            >
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.1rem 1.4rem', borderBottom: '1px solid var(--border-color, #E2E8F0)', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 850 }}>
                            {product.name || product.product_name}
                        </h3>
                        <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted, #64748B)', fontWeight: 600 }}>
                            {product.category} • Purchased: {(product.purchaseDate || product.purchase_date || '').slice(0, 10)}
                            {expiry ? ` • Warranty Expiry: ${expiry}` : ''}
                        </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <button
                            type="button"
                            onClick={() => onAddCost(product)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.9rem', borderRadius: '9px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
                        >
                            <Plus size={15} /> Add Cost
                        </button>
                        <button
                            type="button"
                            aria-label="Close history modal"
                            onClick={onClose}
                            style={{ border: 'none', background: 'var(--bg-color, #F1F5F9)', borderRadius: '10px', padding: '0.45rem', cursor: 'pointer', display: 'flex' }}
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div style={{ padding: '1.2rem 1.4rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                        {[
                            ['Purchase Price', formatBookEntryAmount(metrics.purchasePrice), '#0F172A'],
                            ['Ownership Expenses', formatBookEntryAmount(metrics.totalAdditionalExpenses), '#D97706'],
                        ].map(([lbl, val, col]) => (
                            <div key={lbl} style={{ padding: '0.8rem 0.95rem', borderRadius: '12px', background: 'var(--bg-color, #F8FAFC)', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>{lbl}</div>
                                <div style={{ fontSize: '1.1rem', fontWeight: 900, color: col, marginTop: '3px' }}>{val}</div>
                            </div>
                        ))}
                    </div>

                    {product.notes && (
                        <div style={{ padding: '0.7rem 0.9rem', borderRadius: '10px', background: 'var(--bg-color, #F8FAFC)', fontSize: '0.8rem', color: 'var(--text-muted, #475569)' }}>
                            <strong>Notes:</strong> {product.notes}
                        </div>
                    )}

                    {/* Search & Filters */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                        <div style={{ position: 'relative', flex: '1 1 180px' }}>
                            <Search size={15} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input
                                type="text"
                                placeholder="Search cost history..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '0.5rem 0.7rem 0.5rem 2.1rem', borderRadius: '9px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.8rem', boxSizing: 'border-box' }}
                            />
                        </div>
                        <select
                            aria-label="Filter cost category"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            style={{ padding: '0.5rem 0.7rem', borderRadius: '9px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.8rem', background: 'var(--card-bg, #FFFFFF)' }}
                        >
                            <option value="ALL">All Categories</option>
                            {availableCostCategories.map((c) => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                        <input
                            type="date"
                            aria-label="From date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            style={{ padding: '0.48rem 0.6rem', borderRadius: '9px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.78rem' }}
                        />
                        <input
                            type="date"
                            aria-label="To date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            style={{ padding: '0.48rem 0.6rem', borderRadius: '9px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.78rem' }}
                        />
                    </div>

                    {/* History Table */}
                    <div style={{ overflowX: 'auto', border: '1px solid var(--border-color, #E2E8F0)', borderRadius: '12px' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                            <thead>
                                <tr style={{ background: 'var(--bg-color, #F8FAFC)', borderBottom: '1px solid var(--border-color, #E2E8F0)' }}>
                                    {['Date', 'Cost Category', 'Amount', 'Payment Mode', 'Notes', 'Actions'].map((h) => (
                                        <th key={h} style={{ padding: '0.65rem 0.85rem', textAlign: h === 'Actions' ? 'right' : 'left', fontSize: '0.7rem', color: '#64748B', textTransform: 'uppercase' }}>{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCosts.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} style={{ padding: '1.75rem', textAlign: 'center', color: '#64748B' }}>
                                            No cost entries found for this product.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredCosts.map((c) => {
                                        const cid = c.id ?? c._id;
                                        return (
                                            <tr key={cid} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                <td style={{ padding: '0.65rem 0.85rem', whiteSpace: 'nowrap' }}>{(c.date || '').slice(0, 10)}</td>
                                                <td style={{ padding: '0.65rem 0.85rem', fontWeight: 750 }}>{c.category}</td>
                                                <td style={{ padding: '0.65rem 0.85rem', fontWeight: 800, color: '#D97706' }}>{formatBookEntryAmount(safeNum(c.amount))}</td>
                                                <td style={{ padding: '0.65rem 0.85rem' }}>{c.paymentMode || c.payment_mode || '—'}</td>
                                                <td style={{ padding: '0.65rem 0.85rem' }}>{c.notes || '—'}</td>
                                                <td style={{ padding: '0.65rem 0.85rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                    <button
                                                        type="button"
                                                        aria-label={`Edit ${c.category} cost`}
                                                        onClick={() => onEditCost(product, c)}
                                                        style={{ border: 'none', background: 'transparent', color: '#1B6B3A', cursor: 'pointer', marginRight: '0.4rem' }}
                                                    >
                                                        <Pencil size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Delete ${c.category} cost`}
                                                        onClick={() => onDeleteCost(product, c)}
                                                        style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer' }}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};
