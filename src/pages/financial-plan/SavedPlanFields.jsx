import { useCurrency } from '../../context';
import { categories, retirementFields } from './planCalculations';

export default function SavedPlanFields({ draft }) {
    const { formatCurrency } = useCurrency();
    const { category } = draft;
    const values = draft[category];
    const config = categories[category];
    const unit = values.frequency || 'Semester';
    const fields = [];
    function add(label, value, money = false) {
        if (value == null || value === '') return;
        fields.push([label, money ? formatCurrency(value) : String(value)]);
    }
    add(config.text, values.detail);
    if (category === 'Education') {
        add('Course', values.course);
        add('Total ' + unit + 's', values.periods);
        add('Tuition per ' + unit, values.tuition, true);
        add('Hostel per ' + unit, values.hostel, true);
        add('Other expenses per ' + unit, values.other, true);
        add('Scholarship', values.scholarship, true);
        add('Moratorium (months)', values.moratorium);
        if (Number(values.moratorium)) add('Moratorium interest', values.interest === 'capitalize' ? 'Added to principal' : 'Paid during moratorium');
    }
    if (category === 'Other') {
        add('Custom planner', values.customName);
        for (const field of values.fields || []) add(field.label, values[field.id], true);
    }
    if (category === 'Travel') {
        add('Travellers', values.travellers);
        add('Cost basis', values.basis === 'person' ? 'Per person' : 'Trip total');
    }
    if (category === 'Retirement') {
        for (const [key, label] of Object.entries(retirementFields)) add(label, values[key], key === 'living' || key === 'pension');
    }
    if (category === 'Vehicle') add('Vehicle type', values.type || 'Car');
    for (const label of config.expenses || []) add(label, values[label], true);
    add('Insurance coverage', values.insurance, true);
    add('Down payment', values.down, true);
    add('Monthly essential expenses', values.essential, true);
    add('Coverage (months)', values.coverage);
    if (Number(values.loan)) {
        add('Loan funding', values.loan, true);
        add('Annual interest (%)', values.rate);
        add('Tenure (years)', values.years);
    }
    return (
        <section>
            <h3>Plan Details</h3>
            <dl className="plan-fields">
                {fields.map(([label, value], index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
        </section>
    );
}
