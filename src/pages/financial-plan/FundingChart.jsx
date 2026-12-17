const sources = [
    ['Scholarship', '#15803d'],
    ['Education Loan', '#2563eb'],
    ['Amount Already Paid', '#7c3aed'],
    ['Existing Savings', '#0d9488'],
    ['Remaining Funding Required', '#ea780c'],
];

export default function FundingChart({ result, formatCurrency, category }) {
    if (!result.cost) return <p>Enter valid expenses to see your funding breakdown.</p>;
    const slices = result.breakdown.map((amount, index) => {
        const [title, color] = sources[index];
        const label = index === 0 && category === 'Healthcare' ? 'Insurance Coverage'
            : index === 1 ? 'Loan Funding'
            : index === 3 && category === 'Retirement' ? 'Projected Savings' : title;
        const percent = amount / result.cost * 100;
        const start = result.breakdown.slice(0, index).reduce((sum, value) => sum + value, 0) / result.cost * 100;
        const stop = `${color} ${start}% ${start + percent}%`;
        return { label, color, amount, percent, stop };
    });
    return (
        <div className="edu-breakdown">
            <div className="edu-ring" aria-hidden="true" style={{ background: 'conic-gradient(' + slices.map(s => s.stop).join(',') + ')' }} />
            <ul>
                {slices.filter((_, i) => i === 0 ? ['Education', 'Healthcare'].includes(category)
                    : i === 1 ? ['Education', 'Home', 'Vehicle'].includes(category) : true)
                    .map(({ label, color, amount, percent }) => (
                    <li key={label}>
                        <i style={{ background: color }} />
                        <span>{label}</span>
                        <b>{formatCurrency(amount)} ({Number(percent.toFixed(2))}%)</b>
                    </li>
                ))}
            </ul>
        </div>
    );
}