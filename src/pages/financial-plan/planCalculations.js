import { calculateEducation, calculateFunding } from './educationCalculations';

function template(name, keywords, labels) {
    return { name, keywords, fields: labels.map(label => ({ label, type: 'money', rule: 'expense' })) };
}

export const templates = [
    template('Pet Care', ['pet', 'pets', 'dog', 'cat', 'puppy', 'kitten', 'animal care'], ['Pet Purchase Cost', 'Vaccination Cost', 'Food Expenses', 'Grooming Cost', 'Medical Expenses', 'Accessories Cost']),
    template('Business Startup', ['business', 'startup', 'start up', 'new venture', 'company launch'], ['Registration Cost', 'Equipment Cost', 'Office Rent', 'Marketing Expenses', 'Working Capital', 'Other Expenses']),
    template('Home Renovation', ['renovation', 'renovate', 'remodel', 'remodelling', 'remodeling', 'home improvement', 'refurbishment'], ['Material Cost', 'Labour Cost', 'Painting Cost', 'Electrical Work Cost', 'Plumbing Cost', 'Furniture Cost']),
    template('Festival', ['festival', 'festive', 'diwali', 'eid', 'christmas', 'holi'], ['Shopping Expenses', 'Food Expenses', 'Decoration Cost', 'Gift Expenses', 'Travel Expenses']),
    template('Relocation', ['relocation', 'relocate', 'moving', 'move', 'shifting'], ['Transportation Cost', 'Packing Cost', 'Rental Deposit', 'Moving Charges', 'Temporary Accommodation Cost']),
    template('Gadget Purchase', ['gadget', 'phone', 'mobile', 'smartphone', 'laptop', 'computer', 'tablet', 'electronics'], ['Product Cost', 'Accessories Cost', 'Warranty Cost', 'Delivery Charges']),
];

function suggested(name) {
    const definition = templates.find(t => t.name === name);
    return { expenses: definition.fields.map(f => f.label) };
}

export const categories = {
    Education: {},
    Wedding: {
        date: 'Wedding Date',
        expenses: ['Venue Cost', 'Catering Cost', 'Decoration Cost', 'Clothing & Jewellery Cost', 'Photography Cost', 'Entertainment Cost', 'Other Expenses'],
    },
    Travel: {
        text: 'Destination', date: 'Travel Date',
        expenses: ['Transportation Cost', 'Accommodation Cost', 'Food Expenses', 'Activities & Entertainment Cost', 'Travel Insurance', 'Other Expenses'],
    },
    Healthcare: {
        text: 'Treatment Name', date: 'Expected Treatment Date',
        expenses: ['Consultation Cost', 'Hospital Charges', 'Surgery / Treatment Cost', 'Medicine Expenses', 'Diagnostic Test Cost', 'Other Medical Expenses'],
    },
    Home: {
        text: 'Property Name',
        expenses: ['Property Cost', 'Registration Charges', 'Renovation Cost', 'Furnishing Cost', 'Other Expenses'],
    },
    Vehicle: {
        text: 'Vehicle Name',
        expenses: ['Vehicle Price', 'Registration Charges', 'Insurance Cost', 'Accessories Cost', 'Other Expenses'],
    },
    Retirement: {},
    'Birthday / Celebration': {
        text: 'Event Name', date: 'Event Date',
        expenses: ['Venue Cost', 'Food Expenses', 'Decoration Cost', 'Gift Expenses', 'Entertainment Cost', 'Other Expenses'],
    },
    Emergency: {},
    'Home Renovation': suggested('Home Renovation'),
    Relocation: suggested('Relocation'),
    Childcare: { text: 'Child Name', expenses: ['Daycare Cost', 'Caregiver Cost', 'Food Expenses', 'Clothing Cost', 'Medical Expenses', 'Other Expenses'] },
    'Pet Care': suggested('Pet Care'),
    Festival: suggested('Festival'),
    'Gadget Purchase': suggested('Gadget Purchase'),
    'Business Startup': suggested('Business Startup'),
    'Career Development': { text: 'Career Goal', expenses: ['Training Cost', 'Certification Fees', 'Books & Materials', 'Equipment Cost', 'Travel Expenses', 'Other Expenses'] },
    'Family Support': { text: 'Family Member', expenses: ['Housing Support', 'Living Expenses', 'Medical Support', 'Education Support', 'Other Expenses'] },
    'Charity & Donations': { text: 'Cause or Organisation', expenses: ['Donation Amount', 'Supplies Cost', 'Fundraising Expenses', 'Other Expenses'] },
    Other: {},
};

export const generic = template('Custom', [], ['Primary Expense', 'Other Expenses']);
const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function suggestTemplate(name) {
    const words = ' ' + normalize(name) + ' ';
    return templates.find(t => t.keywords.some(word => words.includes(' ' + word + ' '))) || generic;
}

export const retirementFields = {
    age: 'Current Age', retire: 'Retirement Age', life: 'Expected Life Expectancy',
    living: 'Current Monthly Living Expenses', inflation: 'Expected Inflation Rate (%)',
    pension: 'Expected Monthly Pension', growth: 'Expected Investment Return (%)',
};

export function calculatePlan(category, values) {
    if (category === 'Education') return calculateEducation(values);
    const errors = {};
    const extras = [];
    const read = (key, whole = false, required = false) => {
        const raw = String(values[key] ?? '').trim();
        if (!raw && !required) return 0;
        const n = Number(raw);
        if (!/^([0-9]+\.?[0-9]{0,2}|\.[0-9]{1,2})$/.test(raw) || !Number.isSafeInteger(Math.round(n * 100))) {
            errors[key] = 'Enter a non-negative number with up to two decimals.';
        } else if (whole && (!Number.isInteger(n) || n < 1)) {
            errors[key] = 'Enter a positive whole number.';
        }
        return errors[key] ? 0 : n;
    };
    const round = n => Math.round(n * 100) / 100;
    const config = categories[category];
    let cost = 0;
    let savings = read('savings');
    if (category === 'Other') {
        const names = new Set();
        for (const field of values.fields || []) {
            const name = normalize(field.label);
            if (!name || names.has(name)) errors[field.id + 'name'] = 'Enter a unique expense name.';
            names.add(name);
            if (field.rule === 'expense') cost += read(field.id);
        }
    } else if (category === 'Emergency') {
        cost = read('essential') * read('coverage', true, Boolean(values.essential));
        extras.push(['Required Emergency Fund', cost]);
    } else if (category === 'Retirement') {
        if (!Object.keys(retirementFields).some(key => values[key])) return { errors, awaitingAssumptions: true };
        const age = read('age', true, true);
        const retire = read('retire', true, true);
        const life = read('life', true, true);
        const living = read('living', false, true);
        const pension = read('pension');
        const inflation = 1 + read('inflation', false, true) / 100;
        const growth = 1 + read('growth', false, true) / 100;
        if (retire <= age) errors.retire = 'Retirement age must exceed current age.';
        if (life <= retire || life > 150) errors.life = 'Enter an age after retirement, up to 150.';
        if (Object.keys(errors).length) return { errors };
        const firstMonth = living * inflation ** (retire - age);
        let expenses = 0;
        // Present value at retirement of each uncovered monthly payment, starting immediately.
        for (let month = 0; month < (life - retire) * 12; month++) {
            const bill = firstMonth * inflation ** (month / 12);
            expenses += bill;
            cost += Math.max(0, bill - pension) / growth ** (month / 12);
        }
        savings = round(savings * growth ** (retire - age));
        extras.push(['Estimated Monthly Expenses at Retirement', firstMonth], ['Estimated Retirement Expenses', expenses], ['Required Retirement Corpus', cost]);
    } else {
        cost = config.expenses.reduce((sum, key) => sum + read(key), 0);
        if (category === 'Travel') {
            const travellers = read('travellers', true, values.basis === 'person');
            if (values.basis === 'person') cost *= travellers;
        }
    }
    const purchase = category === 'Home' || category === 'Vehicle';
    const down = purchase ? read('down') : 0;
    if (purchase && down > read(config.expenses[0])) errors.down = 'Down payment exceeds the purchase price.';
    const paid = round(read('paid') + down);
    if (Object.keys(errors).length) return { errors };
    if (![cost, savings, paid, ...extras.map(([, value]) => value)].every(n => Number.isSafeInteger(Math.round(n * 100)))) {
        return { errors: { total: 'These amounts or projections are too large.' } };
    }
    const result = calculateFunding({
        paid, savings,
        scholarship: category === 'Healthcare' ? values.insurance : undefined,
        loan: purchase ? values.loan : undefined, rate: values.rate, years: values.years,
    }, round(cost));
    if (result.errors.scholarship) result.errors.insurance = result.errors.scholarship;
    if (result.cost === undefined) return result;
    if (purchase) extras.push(['Total Purchase Cost', result.cost], ['Required Personal Funding', Math.max(0, result.cost - result.loan)]);
    if (category === 'Healthcare') extras.push(['Estimated Total Medical Cost', result.cost], ['Out-of-Pocket Cost After Insurance', result.net]);
    return { ...result, extras };
}
