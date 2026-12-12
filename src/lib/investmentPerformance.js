import { toFiniteFinancialNumber } from './formatCurrency';

export function sumInvestmentValues(investments, getValue) {
  if (!Array.isArray(investments)) return null;
  let total = 0;
  for (const investment of investments) {
    const value = toFiniteFinancialNumber(getValue(investment));
    if (value === null) return null;
    total += value;
  }
  return toFiniteFinancialNumber(total);
}

export function getInvestmentPerformance(invested, current) {
  const profit = invested === null || current === null ? null : toFiniteFinancialNumber(current - invested);
  const returnPct = profit !== null && invested > 0 ? toFiniteFinancialNumber((profit / invested) * 100) : null;
  return { profit, returnPct };
}
