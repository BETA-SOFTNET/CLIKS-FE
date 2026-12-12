export const SPENDWISE_PRODUCT_CATEGORIES = [
    'Bike',
    'Car',
    'AC',
    'Refrigerator',
    'Laptop',
    'Mobile',
    'Washing Machine',
    'Home Appliances',
    'Electronics',
    'Other',
];

export const VEHICLE_COST_CATEGORIES = [
    'Fuel',
    'Service',
    'Maintenance',
    'Insurance',
    'Repairs',
    'Spare Parts',
    'Parking',
    'Other',
];

export const APPLIANCE_COST_CATEGORIES = [
    'Electricity',
    'Service',
    'Maintenance',
    'Repairs',
    'Installation',
    'Spare Parts',
    'Other',
];

export const ELECTRONICS_COST_CATEGORIES = [
    'Accessories',
    'Repairs',
    'Maintenance',
    'Extended Warranty',
    'Other',
];

export const DEFAULT_COST_CATEGORIES = [
    'Maintenance',
    'Repairs',
    'Accessories',
    'Service',
    'Other',
];

export const SPENDWISE_PAYMENT_MODES = [
    'UPI',
    'Cash',
    'Debit Card',
    'Credit Card',
    'Bank Transfer',
    'Net Banking',
    'Other',
];

export function safeNum(val, fallback = 0) {
    if (val === '' || val === null || val === undefined) return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
}

export function getCostCategoriesForProduct(productCategory) {
    if (productCategory === 'Bike' || productCategory === 'Car') {
        return VEHICLE_COST_CATEGORIES;
    }
    if (['AC', 'Refrigerator', 'Washing Machine', 'Home Appliances'].includes(productCategory)) {
        return APPLIANCE_COST_CATEGORIES;
    }
    if (['Laptop', 'Mobile', 'Electronics'].includes(productCategory)) {
        return ELECTRONICS_COST_CATEGORIES;
    }
    return DEFAULT_COST_CATEGORIES;
}

export function calculateWarrantyExpiryDate(purchaseDate, warrantyValue, warrantyUnit = 'months') {
    if (!purchaseDate || !warrantyValue) return '';
    const count = Number(warrantyValue);
    if (!Number.isFinite(count) || count <= 0) return '';

    const parts = String(purchaseDate).slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some((p) => !Number.isFinite(p))) return '';

    const [year, month, day] = parts;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(dt.getTime())) return '';

    if (warrantyUnit === 'years') {
        dt.setUTCFullYear(dt.getUTCFullYear() + Math.round(count));
    } else {
        dt.setUTCMonth(dt.getUTCMonth() + Math.round(count));
    }
    return dt.toISOString().slice(0, 10);
}

export function computeProductMetrics(product) {
    if (!product) {
        return { purchasePrice: 0, totalAdditionalExpenses: 0, costsCount: 0 };
    }
    const purchasePrice = Math.max(0, safeNum(product.purchasePrice ?? product.purchase_price));
    const costs = Array.isArray(product.costs) ? product.costs : [];
    const totalAdditionalExpenses = costs.reduce((sum, c) => sum + Math.max(0, safeNum(c?.amount)), 0);
    return {
        purchasePrice,
        totalAdditionalExpenses,
        costsCount: costs.length,
    };
}

export function computeSpendWiseSummary(products = []) {
    return products.reduce(
        (acc, p) => {
            const m = computeProductMetrics(p);
            acc.totalProducts += 1;
            acc.totalPurchaseValue += m.purchasePrice;
            acc.totalAdditionalExpenses += m.totalAdditionalExpenses;
            return acc;
        },
        {
            totalProducts: 0,
            totalPurchaseValue: 0,
            totalAdditionalExpenses: 0,
        }
    );
}
