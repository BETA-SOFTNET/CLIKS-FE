import { formatFinancialCurrency } from '../../../lib/formatCurrency';
import { financePlusService } from '../../../services';
import {
  getAssessmentYearLabel,
  getTaxSummaryFromRecord,
  parseTaxRecordToFormState,
  calculateTaxFromState,
} from '../../../lib/indianTaxCalculator';

const safeNum = (val, fallback = 0) => {
  if (val === '' || val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

export const formatInr = (value, currencySymbol) => formatFinancialCurrency(value, currencySymbol);

export const formatTaxDate = (isoOrDate) => {
  if (!isoOrDate) return 'Not recorded';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const safeJsonParse = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const isItr1TaxRecord = (record) => {
  if (!record) return false;
  if (record.record_type === 'itr1_compliance') return true;
  const parsed = safeJsonParse(record.notes);
  return Boolean(parsed && (parsed.isItr1 === true || parsed.recordType === 'itr1_compliance'));
};

export const taxRecordsQuery = {
  queryKey: ['tax-records'],
  queryFn: () => financePlusService.getTaxRecords(),
};

export function selectAnnualTaxRecord(records, taxYear) {
  if (!Array.isArray(records)) return null;
  let selected = null;
  let latest = -Infinity;
  for (const record of records) {
    if (!record || isItr1TaxRecord(record)) continue;
    const notes = safeJsonParse(record.notes);
    if ((record.tax_year || notes?.taxYear) !== taxYear) continue;
    const timestamp = Date.parse(record.updated_at || record.updatedAt || notes?.updatedAt
      || record.created_at || record.createdAt || notes?.createdAt);
    if (!selected || timestamp > latest) {
      selected = record;
      latest = Number.isFinite(timestamp) ? timestamp : -Infinity;
    }
  }
  return selected;
}

export const normalizeAnnualTaxRecord = (record) => {
  if (!record) return null;
  const parsed = safeJsonParse(record.notes);
  const formState = parseTaxRecordToFormState(record);
  const taxYear = record.tax_year || parsed?.taxYear || '';
  const assessmentYear = getAssessmentYearLabel(taxYear);
  const calc = calculateTaxFromState({ taxYear, state: formState });

  const hasSavedCalc = parsed && parsed.estimatedTax !== undefined;
  const {
    estimated: estimatedTax,
    paid: totalPaid,
    remaining: dueAmount,
    refund: potentialRefund,
  } = getTaxSummaryFromRecord(record, taxYear);

  const standardDeduction = hasSavedCalc
    ? safeNum(parsed.standardDeduction)
    : calc.exemptionBreakdown.standardDeduction;

  const totalEligibleDeductions = hasSavedCalc
    ? safeNum(parsed.totalEligibleDeductions)
    : calc.deductionBreakdown.totalDeductions;

  const taxableIncome = hasSavedCalc
    ? safeNum(parsed.taxableIncome)
    : calc.totalTaxableIncome;

  const createdAt = record.created_at || record.createdAt || parsed?.createdAt || null;
  const updatedAt = record.updated_at || record.updatedAt || parsed?.updatedAt || createdAt;

  return {
    id: record.id ?? record._id ?? null,
    kind: 'annual',
    taxYear,
    assessmentYear,
    regime: formState.regime === 'old' ? 'old' : 'new',
    regimeLabel: formState.regime === 'old' ? 'Old Regime' : 'New Regime',
    grossIncome: safeNum(formState.gross_income),
    tdsPaid: safeNum(formState.tds_paid),
    advanceTax: safeNum(formState.advance_tax),
    selfAssessmentTax: safeNum(formState.self_assessment_tax),
    epf: safeNum(formState.epf),
    esi: safeNum(formState.esi),
    profTax: safeNum(formState.prof_tax),
    taxSavings: safeNum(formState.tax_savings),
    standardDeduction,
    totalEligibleDeductions,
    taxableIncome,
    estimatedTax,
    totalPaid,
    dueAmount,
    potentialRefund,
    createdAt,
    updatedAt,
    formState,
    calculation: calc,
    raw: record,
  };
};

export const normalizeItr1TaxRecord = (record) => {
  if (!record) return null;
  const parsed = safeJsonParse(record.notes) || {};
  const taxYear = record.tax_year || parsed.taxYear || '';
  const assessmentYear = parsed.assessmentYear || getAssessmentYearLabel(taxYear);
  const regime = parsed.regime === 'old' ? 'old' : 'new';

  const salary = safeNum(parsed.salary);
  const houseRent = safeNum(parsed.houseRent);
  const houseTaxes = safeNum(parsed.houseTaxes);
  const houseInterest = safeNum(parsed.houseInterest);
  const otherInterest = safeNum(parsed.otherInterest);
  const otherDividend = safeNum(parsed.otherDividend);
  const exemptAgri = safeNum(parsed.exemptAgri);

  const sec80C = safeNum(parsed.sec80C ?? record.epf);
  const sec80D = safeNum(parsed.sec80D);
  const sec80TTA = safeNum(parsed.sec80TTA);
  const sec80CCD = safeNum(parsed.sec80CCD);

  const tdsPaid = safeNum(parsed.tdsPaid ?? record.tds_paid);
  const advanceTax = safeNum(parsed.advanceTax ?? record.advance_tax);
  const selfAssessmentTax = safeNum(parsed.selfAssessmentTax);

  const snap = parsed.calculations || {};
  const salaryStdDeduction = safeNum(snap.salaryStdDeduction, regime === 'new' && taxYear === '2024-25' ? 75000 : 50000);
  const netSalary = safeNum(snap.netSalary, Math.max(0, salary - salaryStdDeduction));
  const netAnnualValue = safeNum(snap.netAnnualValue, Math.max(0, houseRent - houseTaxes));
  const houseStdDeduction = safeNum(snap.houseStdDeduction, netAnnualValue * 0.3);
  const allowedInterest = safeNum(snap.allowedInterest, regime === 'new' ? 0 : Math.min(200000, houseInterest));
  const netHouseProperty = safeNum(snap.netHouseProperty, netAnnualValue - houseStdDeduction - allowedInterest);
  const netOtherSources = safeNum(snap.netOtherSources, otherInterest + otherDividend);
  const grossTotalIncome = safeNum(snap.grossTotalIncome, netSalary + netHouseProperty + netOtherSources);
  const grossAnnualInput = salary + houseRent + otherInterest + otherDividend;

  const totalDeductions = safeNum(
    snap.totalDeductions ?? record.tax_savings,
    regime === 'old' ? sec80C + sec80D + sec80TTA + sec80CCD : 0
  );
  const taxableIncome = safeNum(parsed.taxableIncome ?? snap.taxableIncome, Math.max(0, grossTotalIncome - totalDeductions));
  const baseTax = safeNum(snap.baseTax);
  const rebate = safeNum(snap.rebate);
  const surcharge = safeNum(snap.surcharge);
  const cess = safeNum(snap.cess);
  const estimatedTax = safeNum(parsed.calculatedTax ?? snap.totalTax ?? record.income_tax);
  const totalPaid = safeNum(snap.totalPaid, tdsPaid + advanceTax + selfAssessmentTax);
  const dueAmount = safeNum(snap.remainingPayable, Math.max(0, estimatedTax - totalPaid));
  const potentialRefund = safeNum(snap.refund, Math.max(0, totalPaid - estimatedTax));

  const createdAt = record.created_at || record.createdAt || parsed.createdAt || null;
  const updatedAt = record.updated_at || record.updatedAt || parsed.updatedAt || createdAt;

  return {
    id: record.id ?? record._id ?? null,
    kind: 'itr1',
    taxYear,
    assessmentYear,
    regime,
    regimeLabel: regime === 'old' ? 'Old Regime' : 'New Regime',
    salary,
    houseRent,
    houseTaxes,
    houseInterest,
    otherInterest,
    otherDividend,
    exemptAgri,
    salaryStdDeduction,
    netSalary,
    houseStdDeduction,
    allowedInterest,
    netHouseProperty,
    netOtherSources,
    grossTotalIncome,
    grossIncome: grossAnnualInput,
    sec80C,
    sec80D,
    sec80TTA,
    sec80CCD,
    totalDeductions,
    tdsPaid,
    advanceTax,
    selfAssessmentTax,
    totalPaid,
    taxableIncome,
    baseTax,
    rebate,
    surcharge,
    cess,
    estimatedTax,
    dueAmount,
    potentialRefund,
    createdAt,
    updatedAt,
    rawNotes: parsed,
    raw: record,
  };
};

export const getRecordDetailGroups = (rec, currencySymbol) => {
  if (!rec) return [];
  if (rec.kind === 'annual') {
    return [
      {
        title: 'General Information',
        rows: [
          ['Financial Year', rec.taxYear ? `FY ${rec.taxYear}` : 'Unavailable'],
          ['Assessment Year', rec.assessmentYear],
          ['Tax Regime', rec.regimeLabel],
          ['Created Date', formatTaxDate(rec.createdAt)],
          ['Last Updated Date', formatTaxDate(rec.updatedAt)],
        ],
      },
      {
        title: 'Income Details',
        rows: [
          ['Gross Annual Income', formatInr(rec.grossIncome, currencySymbol)],
        ],
      },
      {
        title: 'Tax Payments',
        rows: [
          ['TDS Already Paid', formatInr(rec.tdsPaid, currencySymbol)],
          ['Advance Tax', formatInr(rec.advanceTax, currencySymbol)],
          ['Self-Assessment Tax', formatInr(rec.selfAssessmentTax, currencySymbol)],
          ['Total Tax Paid', formatInr(rec.totalPaid, currencySymbol)],
        ],
      },
      {
        title: 'Deductions',
        rows: [
          ['Standard Deduction', formatInr(rec.standardDeduction, currencySymbol)],
          ['EPF', formatInr(rec.epf, currencySymbol)],
          ['ESI (Not Deducted)', formatInr(rec.esi, currencySymbol)],
          ['Professional Tax', formatInr(rec.profTax, currencySymbol)],
          ['Additional Tax Savings (80C, 80D, etc.)', formatInr(rec.taxSavings, currencySymbol)],
          ['Total Eligible Deductions', formatInr(rec.totalEligibleDeductions, currencySymbol)],
        ],
      },
      {
        title: 'Tax Calculation Summary',
        rows: [
          ['Taxable Income', formatInr(rec.taxableIncome, currencySymbol)],
          ['Estimated Tax Liability', formatInr(rec.estimatedTax, currencySymbol)],
          ['Total Tax Paid', formatInr(rec.totalPaid, currencySymbol)],
          ['Due Amount', formatInr(rec.dueAmount, currencySymbol)],
          ['Potential Refund', formatInr(rec.potentialRefund, currencySymbol)],
        ],
      },
    ];
  }

  return [
    {
      title: 'Income Details',
      rows: [
        ['Salary & Pension Income', formatInr(rec.salary, currencySymbol)],
        ['Net Salary Income', formatInr(rec.netSalary, currencySymbol)],
        ['Gross Rent Received', formatInr(rec.houseRent, currencySymbol)],
        ['Municipal Taxes Paid', formatInr(rec.houseTaxes, currencySymbol)],
        ['House Property Standard Deduction (30%)', formatInr(rec.houseStdDeduction, currencySymbol)],
        ['Home Loan Interest (Allowed)', formatInr(rec.allowedInterest, currencySymbol)],
        ['Net House Property Income', formatInr(rec.netHouseProperty, currencySymbol)],
        ['Interest Income (Savings / FD)', formatInr(rec.otherInterest, currencySymbol)],
        ['Dividend Income', formatInr(rec.otherDividend, currencySymbol)],
        ['Income from Other Sources', formatInr(rec.netOtherSources, currencySymbol)],
        ['Exempt Agricultural Income', formatInr(rec.exemptAgri, currencySymbol)],
      ],
    },
    {
      title: 'VI-A Deductions',
      rows: [
        ['Standard Deduction (Salary)', formatInr(rec.salaryStdDeduction, currencySymbol)],
        ['Section 80C', formatInr(rec.sec80C, currencySymbol)],
        ['Section 80D', formatInr(rec.sec80D, currencySymbol)],
        ['Section 80TTA', formatInr(rec.sec80TTA, currencySymbol)],
        ['Section 80CCD(1B)', formatInr(rec.sec80CCD, currencySymbol)],
        ['Total Eligible Chapter VI-A Deductions', formatInr(rec.totalDeductions, currencySymbol)],
      ],
    },
    {
      title: 'Credits & TDS',
      rows: [
        ['TDS Deducted', formatInr(rec.tdsPaid, currencySymbol)],
        ['Advance Tax', formatInr(rec.advanceTax, currencySymbol)],
        ['Self-Assessment Tax', formatInr(rec.selfAssessmentTax, currencySymbol)],
        ['Total Tax Paid', formatInr(rec.totalPaid, currencySymbol)],
      ],
    },
    {
      title: 'Summary Report',
      rows: [
        ['Financial Year', rec.taxYear ? `FY ${rec.taxYear}` : 'Unavailable'],
        ['Assessment Year', rec.assessmentYear],
        ['Selected Tax Regime', rec.regimeLabel],
        ['Gross Total Income', formatInr(rec.grossTotalIncome, currencySymbol)],
        ['Total Eligible Deductions', formatInr(rec.totalDeductions, currencySymbol)],
        ['Taxable Income', formatInr(rec.taxableIncome, currencySymbol)],
        ['Base Tax Liability', formatInr(rec.baseTax, currencySymbol)],
        ['Applicable Rebate (u/s 87A)', formatInr(rec.rebate, currencySymbol)],
        ['Surcharge', formatInr(rec.surcharge, currencySymbol)],
        ['Health and Education Cess (4%)', formatInr(rec.cess, currencySymbol)],
        ['Total Tax Payable', formatInr(rec.estimatedTax, currencySymbol)],
        ['Total Tax Paid', formatInr(rec.totalPaid, currencySymbol)],
        ['Due Amount', formatInr(rec.dueAmount, currencySymbol)],
        ['Potential Refund', formatInr(rec.potentialRefund, currencySymbol)],
        ['Created Date', formatTaxDate(rec.createdAt)],
        ['Last Updated Date', formatTaxDate(rec.updatedAt)],
      ],
    },
  ];
};

const escapeCsvCell = (value) => {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

export const exportSavedRecordToCsv = (rec) => {
  if (!rec) return;
  const groups = getRecordDetailGroups(rec);
  const rows = [['Section', 'Field', 'Value']];
  groups.forEach((group) => {
    group.rows.forEach(([label, val]) => {
      rows.push([group.title, label, val]);
    });
  });

  const csvContent = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const prefix = rec.kind === 'itr1' ? 'ITR1_Saved_Calculation' : 'Annual_Tax_Breakdown';
  link.download = `${prefix}_FY_${rec.taxYear || 'Record'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const printSavedRecord = (rec) => {
  if (!rec) return;
  const groups = getRecordDetailGroups(rec);
  const title = rec.kind === 'itr1'
    ? `ITR-1 Sahaj Saved Calculation — FY ${rec.taxYear} (${rec.assessmentYear})`
    : `Annual Tax Breakdown — FY ${rec.taxYear} (${rec.assessmentYear})`;

  const sectionsHtml = groups
    .map(
      (g) => `
      <h3 style="margin:18px 0 8px;color:#0F172A;border-bottom:1px solid #CBD5E1;padding-bottom:4px;font-size:14px;">${g.title}</h3>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        ${g.rows
          .map(
            ([label, val]) => `
            <tr>
              <td style="padding:6px 4px;border-bottom:1px solid #F1F5F9;color:#475569;">${label}</td>
              <td style="padding:6px 4px;border-bottom:1px solid #F1F5F9;text-align:right;font-weight:700;color:#0F172A;">${val}</td>
            </tr>`
          )
          .join('')}
      </table>`
    )
    .join('');

  const printWin = window.open('', '_blank', 'width=820,height=700');
  if (!printWin) return;
  printWin.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${title}</title>
        <style>body{font-family:Inter,system-ui,sans-serif;padding:28px;color:#0F172A;}</style>
      </head>
      <body>
        <h2 style="margin:0 0 4px;">${title}</h2>
        <p style="margin:0 0 16px;color:#64748B;font-size:12px;">CLIKS Personal Finance — Saved Tax Record</p>
        ${sectionsHtml}
      </body>
    </html>
  `);
  printWin.document.close();
  printWin.focus();
  printWin.print();
};
