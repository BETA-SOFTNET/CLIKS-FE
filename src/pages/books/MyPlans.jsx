import { useAuth } from '../../context';
import PlansDashboard from '../financial-plan/LifeEventPlannerTab';

export default function MyPlans() {
    const { user } = useAuth();
    const owner = user?.id ?? user?._id ?? user?.email ?? user?.username;
    const devBypass = import.meta.env.DEV && import.meta.env.MODE === 'development' &&
        !import.meta.env.VITEST && import.meta.env.VITE_DEV_AUTH_BYPASS === 'true';
    if (!devBypass && owner == null) return <p role="alert">Sign in to access My Plans.</p>;
    const scope = devBypass ? '["dev-only","dev-only"]' :
        JSON.stringify([String(owner), String(user.active_account_id ?? user.activeAccountId ?? user.account_id ?? user.accountId ?? user.account?.id ?? owner)]);
    return (
        <div className="my-plans-page">
            <PlansDashboard key={scope} scope={scope} />
        </div>
    );
}
