export default function EducationPlanner({ values, field, update, amount }) {
    const unit = values.frequency || 'Semester';
    return (
        <section>
            <h3>Education Expenses</h3>
            <div className="edu-grid">
                {field('course', 'Course Name', 'e.g. Computer Science')}
                <label>Fee Frequency
                    <select value={unit} onChange={update('frequency')}>
                        <option value="Semester">Per Semester</option>
                        <option value="Year">Per Year</option>
                    </select>
                </label>
                {field('periods', 'Total ' + unit + 's', 'Number of ' + unit.toLowerCase() + 's')}
                {field('tuition', 'Tuition Fee per ' + unit, amount)}
                {field('hostel', 'Hostel Fee per ' + unit, amount)}
                {field('other', 'Other Expenses per ' + unit, 'Books, travel, exam fees')}
            </div>
        </section>
    );
}
