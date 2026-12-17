import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context';
import { storageService } from '../services/storageService';

export const storageUsageKey = ['individual-storage-usage'];

function formatUsage(bytes) {
    if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2) + ' GB';
    if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(2) + ' MB';
    if (bytes > 0 && bytes < 1024) return Math.max(0.01, bytes / 1024).toFixed(2) + ' KB';
    return Math.round(bytes / 1024) + ' KB';
}

export function useStorageUsage() {
    const { user, token, isAuthenticated, isLoading, isSwitchingAccount } = useAuth();
    const accountId = user?.id ?? user?._id;
    const email = user?.email?.trim().toLowerCase();
    const sessionPending = Boolean(isLoading || isSwitchingAccount);
    const enabled = Boolean(isAuthenticated && token && email && !sessionPending);
    const query = useQuery({
        queryKey: [...storageUsageKey, accountId ?? null, email ?? null],
        enabled,
        queryFn: async ({ signal }) => {
            if (localStorage.getItem('books_auth_token') !== token) {
                throw new Error('The active account changed.');
            }
            const usage = await storageService.getStorageUsage(signal);
            if (!usage || usage.userEmail?.trim().toLowerCase() !== email ||
                (accountId != null && usage.files?.some(file => file.user_id != null && String(file.user_id) !== String(accountId)))) {
                throw new Error('Storage usage could not be verified for this account.');
            }
            if (!Number.isFinite(usage.totalCapacityBytes) || usage.totalCapacityBytes <= 0 ||
                !Number.isFinite(usage.usedBytes) || usage.usedBytes < 0 ||
                !Array.isArray(usage.moduleBreakdown)) {
                throw new Error('The server did not return storage usage.');
            }
            const usedPercent = (usage.usedBytes / usage.totalCapacityBytes) * 100;
            if (!Number.isFinite(usedPercent)) {
                throw new Error('The server returned invalid storage usage.');
            }
            return {
                ...usage,
                usedPercent,
                usedFormatted: formatUsage(usage.usedBytes),
                totalCapacityFormatted: (usage.totalCapacityBytes / 1024 ** 3).toFixed(2) + ' GB',
                freeFormatted: formatUsage(Math.max(0, usage.totalCapacityBytes - usage.usedBytes)),
            };
        },
        refetchOnMount: 'always',
        refetchOnWindowFocus: 'always',
    });
    return {
        data: enabled ? query.data : undefined,
        isPending: sessionPending || (enabled && query.isPending),
        hasStorageSession: enabled,
        isError: enabled && query.isError,
        error: enabled ? query.error : null,
    };
}
