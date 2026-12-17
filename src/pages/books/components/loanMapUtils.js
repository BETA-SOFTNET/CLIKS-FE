export const LOAN_TYPES = [
    'Personal Loan',
    'Home Loan',
    'Car Loan',
    'Bike Loan',
    'Education Loan',
    'Gold Loan',
    'Credit Card Debt',
    'Other',
];

const EPSILON = 0.005;
const MAX_PROJECTION_MONTHS = 1200;

function firstValue(record, keys) {
    for (const key of keys) {
        if (record?.[key] !== undefined && record[key] !== null) return record[key];
    }
    return null;
}

function optionalNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeLoan(record = {}) {
    const rawRemindersEnabled = firstValue(record, ['reminders_enabled', 'reminder_enabled', 'remindersEnabled']);
    return {
        ...record,
        id: record.id,
        name: String(firstValue(record, ['loan_name', 'loanName', 'name']) ?? ''),
        type: String(firstValue(record, ['loan_type', 'loanType', 'type']) ?? 'Other'),
        lenderName: String(firstValue(record, ['lender_name', 'lenderName']) ?? ''),
        originalAmount: optionalNumber(firstValue(record, ['original_amount', 'original_loan_amount', 'originalAmount', 'total_amount'])),
        outstandingPrincipal: optionalNumber(firstValue(record, ['outstanding_principal', 'current_outstanding_principal', 'outstandingPrincipal', 'remaining_amount'])),
        annualInterestRate: optionalNumber(firstValue(record, ['annual_interest_rate', 'interest_rate', 'annualInterestRate'])),
        monthlyEmi: optionalNumber(firstValue(record, ['monthly_emi', 'monthly_payment', 'monthlyEmi'])),
        remainingTenureMonths: optionalNumber(firstValue(record, ['remaining_tenure_months', 'remaining_tenure', 'remainingTenureMonths'])),
        startDate: firstValue(record, ['loan_start_date', 'start_date', 'startDate']) ?? '',
        nextEmiDueDate: firstValue(record, ['next_emi_due_date', 'due_date', 'nextEmiDueDate']) ?? '',
        remindersEnabled: rawRemindersEnabled === true || rawRemindersEnabled === 1 || rawRemindersEnabled === '1' || rawRemindersEnabled === 'true',
        reminderDaysBefore: optionalNumber(firstValue(record, ['reminder_days_before', 'reminderDaysBefore'])) ?? 3,
        remainingPayableCharges: optionalNumber(firstValue(record, ['remaining_payable_charges', 'remainingPayableCharges'])),
        nextEmiStatus: String(firstValue(record, ['next_emi_status', 'nextEmiStatus']) ?? ''),
        notes: String(record.notes ?? ''),
    };
}

export function normalizeRepayment(record = {}) {
    return {
        ...record,
        id: record.id,
        paymentAmount: optionalNumber(firstValue(record, ['payment_amount', 'paymentAmount', 'amount'])),
        paymentDate: firstValue(record, ['payment_date', 'paymentDate', 'date']) ?? '',
        paymentType: String(firstValue(record, ['payment_type', 'paymentType']) ?? ''),
        principalAmount: optionalNumber(firstValue(record, ['principal_amount', 'principalAmount'])) ?? 0,
        interestAmount: optionalNumber(firstValue(record, ['interest_amount', 'interestAmount'])) ?? 0,
        chargesAmount: optionalNumber(firstValue(record, ['charges_amount', 'chargesAmount'])) ?? 0,
        paymentMethod: String(firstValue(record, ['payment_method', 'paymentMethod']) ?? ''),
        notes: String(record.notes ?? ''),
        scheduledDueDate: firstValue(record, ['scheduled_due_date', 'scheduledDueDate']) ?? '',
    };
}

export function isLoanCompleted(loan) {
    const normalized = normalizeLoan(loan);
    return normalized.outstandingPrincipal !== null
        && normalized.outstandingPrincipal <= EPSILON
        && normalized.remainingPayableCharges !== null
        && normalized.remainingPayableCharges <= EPSILON;
}

function dateOnly(value) {
    if (!value) return '';
    const parsed = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return '';
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function getEmiReminderStatus(loan, repayments = [], today = new Date()) {
    const normalized = normalizeLoan(loan);
    const dueDate = dateOnly(normalized.nextEmiDueDate);
    if (!dueDate) return null;
    const dueIsPaid = normalized.nextEmiStatus.toLowerCase() === 'paid'
        || repayments.some((repayment) =>
            normalizeRepayment(repayment).scheduledDueDate === dueDate
            && ['regular_emi', 'regular emi'].includes(normalizeRepayment(repayment).paymentType.toLowerCase()),
        );
    if (dueIsPaid) return 'Paid';

    const currentDate = dateOnly(today.toISOString());
    if (dueDate < currentDate) return 'Overdue';
    if (dueDate === currentDate) return 'Due Today';
    return 'Upcoming';
}

function addMonths(date, months) {
    const result = new Date(date.getFullYear(), date.getMonth() + months, 1);
    const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(date.getDate(), lastDay));
    return result;
}

function formatDate(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function orderLoans(loans, strategy) {
    return [...loans].sort((a, b) => {
        if (strategy === 'avalanche') {
            return b.annualInterestRate - a.annualInterestRate
                || a.outstandingPrincipal - b.outstandingPrincipal;
        }
        return a.outstandingPrincipal - b.outstandingPrincipal
            || b.annualInterestRate - a.annualInterestRate;
    });
}

function simulate(loans, strategy, extraBudget, startDate, rollover) {
    const state = loans.map((loan) => ({
        ...loan,
        balance: loan.outstandingPrincipal,
        charges: loan.remainingPayableCharges,
        completedMonth: loan.outstandingPrincipal + loan.remainingPayableCharges <= EPSILON ? 0 : null,
        schedule: [],
    }));
    let totalInterest = 0;
    let firstMonthAllocations = {};

    if (state.every((loan) => loan.completedMonth === 0)) {
        return { months: 0, totalInterest: 0, schedules: {}, allocations: {}, completionDates: {}, debtFreeDate: formatDate(startDate) };
    }

    for (let month = 1; month <= MAX_PROJECTION_MONTHS; month += 1) {
        const activeAtStart = state.filter((loan) => loan.completedMonth === null);
        if (activeAtStart.length === 0) break;

        const monthRows = new Map();
        for (const loan of activeAtStart) {
            const openingBalance = loan.balance;
            const interest = openingBalance * loan.annualInterestRate / 1200;
            const totalDue = openingBalance + loan.charges + interest;
            const minimumPayment = Math.min(loan.monthlyEmi, totalDue);
            const interestPaid = Math.min(minimumPayment, interest);
            let remainingPayment = minimumPayment - interestPaid;
            const chargesPaid = Math.min(remainingPayment, loan.charges);
            remainingPayment -= chargesPaid;
            const principalPaid = Math.min(remainingPayment, openingBalance);
            loan.balance = Math.max(0, openingBalance - principalPaid);
            loan.charges = Math.max(0, loan.charges - chargesPaid) + (interest - interestPaid);
            totalInterest += interest;

            const row = {
                date: formatDate(addMonths(startDate, month)),
                payment: minimumPayment,
                principal: principalPaid,
                interest,
                charges: chargesPaid,
                remainingBalance: loan.balance + loan.charges,
            };
            monthRows.set(loan.id, row);
            if (loan.balance + loan.charges <= EPSILON) {
                loan.balance = 0;
                loan.charges = 0;
                loan.completedMonth = month;
            }
        }

        let availableExtra = extraBudget;
        if (rollover) {
            availableExtra += state.reduce((sum, loan) => {
                if (loan.completedMonth === null || loan.completedMonth < month) {
                    return sum;
                }
                const row = monthRows.get(loan.id);
                return sum + Math.max(0, loan.monthlyEmi - (row?.payment ?? 0));
            }, 0);
            availableExtra += state.reduce((sum, loan) =>
                loan.completedMonth !== null && loan.completedMonth < month
                    ? sum + loan.monthlyEmi
                    : sum, 0);
        }

        const prioritized = orderLoans(
            state.filter((loan) => loan.completedMonth === null),
            strategy,
        );
        for (const loan of prioritized) {
            if (availableExtra <= EPSILON) break;
            const extraPayment = Math.min(availableExtra, loan.balance + loan.charges);
            if (extraPayment <= 0) continue;
            const extraChargesPaid = Math.min(extraPayment, loan.charges);
            loan.charges = Math.max(0, loan.charges - extraChargesPaid);
            const extraPrincipal = Math.min(extraPayment - extraChargesPaid, loan.balance);
            loan.balance = Math.max(0, loan.balance - extraPrincipal);
            availableExtra -= extraPayment;
            const row = monthRows.get(loan.id);
            row.payment += extraPayment;
            row.principal += extraPrincipal;
            row.charges += extraChargesPaid;
            row.remainingBalance = loan.balance + loan.charges;
            if (loan.balance + loan.charges <= EPSILON) {
                loan.balance = 0;
                loan.charges = 0;
                loan.completedMonth = month;
            }
        }

        for (const loan of state) {
            const row = monthRows.get(loan.id);
            if (row) {
                row.remainingBalance = loan.balance + loan.charges;
                loan.schedule.push(row);
                if (month === 1) firstMonthAllocations[loan.id] = row.payment;
            }
        }

        if (state.every((loan) => loan.completedMonth !== null)) {
            const months = Math.max(...state.map((loan) => loan.completedMonth));
            const completionDates = Object.fromEntries(
                state.map((loan) => [loan.id, loan.completedMonth === 0
                    ? formatDate(startDate)
                    : formatDate(addMonths(startDate, loan.completedMonth))]),
            );
            return {
                months,
                totalInterest,
                schedules: Object.fromEntries(state.map((loan) => [loan.id, loan.schedule])),
                allocations: firstMonthAllocations,
                completionDates,
                debtFreeDate: formatDate(addMonths(startDate, months)),
            };
        }
    }

    return {
        months: null,
        totalInterest: null,
        schedules: Object.fromEntries(state.map((loan) => [loan.id, loan.schedule])),
        allocations: firstMonthAllocations,
        completionDates: Object.fromEntries(
            state.map((loan) => [loan.id, loan.completedMonth === null
                ? null
                : formatDate(addMonths(startDate, loan.completedMonth))]),
        ),
        debtFreeDate: null,
    };
}

export function calculatePayoffPlan(loans = [], strategy = 'snowball', additionalMonthlyBudget = 0, asOfDate = new Date()) {
    const activeLoans = loans.map(normalizeLoan).filter((loan) => !isLoanCompleted(loan));
    const errors = [];
    const extraBudget = additionalMonthlyBudget === '' || additionalMonthlyBudget === null || additionalMonthlyBudget === undefined
        ? 0
        : optionalNumber(additionalMonthlyBudget);
    const startDate = asOfDate instanceof Date && !Number.isNaN(asOfDate.getTime())
        ? asOfDate
        : new Date();

    if (extraBudget === null || extraBudget < 0) {
        errors.push('Additional monthly repayment must be a non-negative amount.');
    }

    for (const loan of activeLoans) {
        if (loan.id === null || loan.id === undefined || loan.id === '') errors.push(`${loan.name || 'A loan'} is missing its server ID.`);
        if (loan.outstandingPrincipal === null || loan.outstandingPrincipal < 0) errors.push(`${loan.name || 'A loan'} has an invalid outstanding balance.`);
        if (loan.annualInterestRate === null || loan.annualInterestRate < 0) errors.push(`${loan.name || 'A loan'} has an invalid interest rate.`);
        if (loan.monthlyEmi === null || loan.monthlyEmi <= 0) errors.push(`${loan.name || 'A loan'} needs a positive monthly EMI to estimate payoff.`);
        if (loan.remainingPayableCharges === null || loan.remainingPayableCharges < 0) errors.push(`${loan.name || 'A loan'} has an invalid remaining charges balance.`);
    }

    if (errors.length > 0) {
        return { errors, activeLoans, order: [], firstLoan: null, allocationByLoan: {}, completionDates: {}, schedules: {}, totalInterest: null, interestSavings: null, estimatedDebtFreeDate: null, estimatedMonths: null, monthsSaved: null };
    }

    const sortedLoans = orderLoans(activeLoans, strategy === 'avalanche' ? 'avalanche' : 'snowball');
    if (sortedLoans.length === 0) {
        return {
            errors: [],
            activeLoans: [],
            order: [],
            firstLoan: null,
            allocationByLoan: {},
            completionDates: {},
            schedules: {},
            totalInterest: 0,
            interestSavings: 0,
            estimatedDebtFreeDate: formatDate(startDate),
            estimatedMonths: 0,
            monthsSaved: 0,
        };
    }

    const selected = simulate(sortedLoans, strategy, extraBudget, startDate, true);
    const baseline = simulate(sortedLoans, strategy, 0, startDate, false);
    const interestSavings = baseline.totalInterest === null || selected.totalInterest === null
        ? null
        : baseline.totalInterest - selected.totalInterest;
    const monthsSaved = baseline.months === null || selected.months === null
        ? null
        : baseline.months - selected.months;

    return {
        errors: [],
        activeLoans: sortedLoans,
        order: sortedLoans,
        firstLoan: sortedLoans[0] ?? null,
        allocationByLoan: selected.allocations,
        completionDates: selected.completionDates,
        schedules: selected.schedules,
        totalInterest: selected.totalInterest,
        interestSavings,
        estimatedDebtFreeDate: selected.debtFreeDate,
        estimatedMonths: selected.months,
        monthsSaved,
    };
}
