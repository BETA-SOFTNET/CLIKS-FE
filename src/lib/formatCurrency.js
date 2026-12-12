export function toFiniteFinancialNumber(value) {
    if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) {
        return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? (number === 0 ? 0 : number) : null;
}

export function formatFinancialCurrency(value, currencySymbol = '₹', { signed = false, maximumFractionDigits = 0 } = {}) {
    const number = toFiniteFinancialNumber(value) ?? 0;
    const sign = number < 0 ? '-' : signed && number > 0 ? '+' : '';
    return sign + currencySymbol + Math.abs(number).toLocaleString('en-IN', { maximumFractionDigits });
}

export function formatFinancialReturn(value) {
    const number = toFiniteFinancialNumber(value);
    if (!number) return '0%';
    return (number > 0 ? '+' : '') + number.toFixed(1) + '%';
}

export function financialChangeColor(value) {
    const number = toFiniteFinancialNumber(value);
    if (number > 0) return '#059669';
    if (number < 0) return '#DC2626';
    return '#64748B';
}

/**
 * Formats a number as Indian Rupees (INR)
 * @param {number} amount - The amount to format
 * @param {boolean} [showSymbol=true] - Whether to show the currency symbol
 * @returns {string} Formatted currency string (e.g., "₹1,23,456" or "1,23,456")
 */
export const formatCurrency = (amount, showSymbol = true) => {
    const fallback = showSymbol ? '₹0' : '0';
    const numAmount = toFiniteFinancialNumber(amount);
    if (numAmount === null) return fallback;

    try {
        const formatted = new Intl.NumberFormat('en-IN', {
            style: showSymbol ? 'currency' : 'decimal',
            currency: 'INR',
            maximumFractionDigits: 0, // Usually rounded for clean UI in dashboard
            minimumFractionDigits: 0
        }).format(numAmount);

        return formatted;
    } catch (error) {
        console.error("Currency formatting error:", error);
        return showSymbol ? `₹${numAmount}` : `${numAmount}`;
    }
};
