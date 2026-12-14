import { useQuery } from '@tanstack/react-query';
import { Car, CheckCircle2, GraduationCap, House, Plane, Plus, Shield, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatEntryDisplayDate, parseEntryAmount } from '../../../lib/bookEntry';
import { formatFinancialCurrency } from '../../../lib/formatCurrency';
import { getWalletDeadline, localDateKey } from '../../../lib/walletDeadline';
import { goalWalletService } from '../../../services';
import { isWalletClaimed } from '../../../services/goalWalletService';
import './FinancialGoals.css';

const goalIcons = [
    [/emergency|medical|health/i, Shield],
    [/education|school|college|tuition/i, GraduationCap],
    [/vacation|travel|holiday/i, Plane],
    [/house|home|property/i, House],
    [/\b(car|vehicle|bike)\b/i, Car],
];

function getGoal(wallet, today) {
    const target = Math.max(0, parseEntryAmount(wallet.target_amount) ?? 0);
    const saved = parseEntryAmount(wallet.current_amount) ?? 0;
    const complete = isWalletClaimed({ ...wallet, current_amount: saved, target_amount: target });
    const remaining = complete ? 0 : Math.max(0, target - saved);
    const { date, label } = getWalletDeadline(wallet.target_date, today, complete);
    let monthly = 0;
    if (date) {
        const [year, month, day] = date.split('-').map(Number);
        const [currentYear, currentMonth, currentDay] = today.split('-').map(Number);
        const months = (year - currentYear) * 12 + month - currentMonth + Number(day > currentDay);
        monthly = remaining / Math.max(1, months);
    }
    const Icon = complete ? CheckCircle2 : goalIcons.find(([pattern]) => pattern.test(wallet.category || wallet.name))?.[1] ?? Target;
    return { id: wallet.id, name: wallet.name, target, saved, remaining, date, label: complete ? 'Target Met' : label, monthly, Icon, progress: target > 0 ? saved / target * 100 : 0 };
}

const percent = value => Number.isFinite(value)
    ? `${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}%`
    : '0%';

export default function FinancialGoals({ currencySymbol, enabled, isSwitchingAccount }) {
    const wallets = useQuery({ queryKey: ['purpose-wallets'], queryFn: () => goalWalletService.getWallets(), enabled });
    const today = localDateKey();
    const hasData = enabled && !isSwitchingAccount && Array.isArray(wallets.data);
    const goals = hasData
        ? wallets.data.map(wallet => getGoal(wallet, today))
            .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'))
        : [];
    const totals = goals.reduce((sum, goal) => ({
        target: sum.target + goal.target,
        saved: sum.saved + goal.saved,
        remaining: sum.remaining + goal.remaining,
        monthly: sum.monthly + goal.monthly,
    }), { target: 0, saved: 0, remaining: 0, monthly: 0 });
    const money = value => formatFinancialCurrency(value, currencySymbol, { maximumFractionDigits: 2 });
    const loading = isSwitchingAccount || (enabled && wallets.isPending);
    const failed = !loading && (!enabled || wallets.isError);
    const metrics = [
        ['Goals Created', goals.length],
        ['Total Goal Value', money(totals.target)],
        ['Total Amount Saved', money(totals.saved)],
        ['Remaining Amount', money(totals.remaining)],
        ['Monthly Contribution Required', money(totals.monthly)],
        ['Overall Progress (%)', percent(totals.target > 0 ? totals.saved / totals.target * 100 : 0)],
    ];

    return (
        <section className="goals-card" aria-labelledby="goals-title">
            <header className="goals-header" data-tour="accounting-financial-goals-heading">
                <div className="goals-heading">
                    <span><Target size={22} aria-hidden="true" /></span>
                    <div>
                    <h3 id="goals-title">Segregation Goals</h3>
                    <p>Track your financial goals and overall savings progress.</p>
                    </div>
                </div>
                {enabled && <Link className="goals-add" to="/payments/segregation" state={{ createGoal: true }}>
                    <Plus size={16} aria-hidden="true" /> Add Goal
                </Link>}
            </header>
            {goals.length < 3 ? (
                <div className="goals-preview" role="region" aria-label="Goal timeline">
                    <div className="goals-track" aria-hidden="true" />
                    <p role="status">{loading ? 'Loading goals…' : 'Create more than 2 goals to see timeline.'}</p>
                </div>
            ) : (
                <div className="goals-scroll" tabIndex={0} role="region" aria-label="Goal timeline">
                    <ol className="goals-track" role="list">
                        {goals.map(({ id, name, date, label, saved, target, progress, Icon }) => (
                            <li key={id}>
                                <div className="goals-marker"><Icon size={19} aria-hidden="true" /></div>
                                <div className="goals-milestone">
                                    <h4>{name}</h4>
                                    <p>{date ? <time dateTime={date}>{formatEntryDisplayDate(date)}</time> : 'No target date'}</p>
                                    {label && <p>{label}</p>}
                                    <dl>
                                        <div><dt>Saved</dt><dd>{money(saved)}</dd></div>
                                        <div><dt>Target</dt><dd>{money(target)}</dd></div>
                                    </dl>
                                    {target > 0 && <>
                                        <progress aria-label={`${name} progress`} max={100} value={Math.max(0, Math.min(100, progress))} />
                                        <p>{percent(progress)} saved</p>
                                    </>}
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
            {failed && (
                <p className="goals-note" role="alert">Unable to load financial goals. {hasData ? 'Showing the last successful update.' : 'Zero values are unconfirmed.'}</p>
            )}
            <dl className="goals-summary">
                {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            {goals.some(goal => goal.remaining > 0 && (!goal.date || goal.date <= today)) && (
                <p className="goals-note">Balances due today or overdue are included in full. Goals without a target date are excluded from the monthly contribution.</p>
            )}
        </section>
    );
}
