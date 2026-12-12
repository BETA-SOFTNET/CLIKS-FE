import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/auth-context';
import { settingsService } from '../services/settingsService';

export function useAppearanceSettings() {
    const { user } = useAuth();
    const identity = user?.id ?? user?.user_id ?? user?.email;
    const owner = identity == null ? null : String(identity);
    const queryKey = ['settings', owner];
    const query = useQuery({
        queryKey,
        queryFn: async () => {
            const response = await settingsService.getSettings();
            const data = response?.data ?? response;
            return data?.settings ?? data ?? {};
        },
        enabled: Boolean(owner),
        staleTime: 60_000,
        refetchOnWindowFocus: false,
    });
    return { ...query, owner, queryKey };
}
