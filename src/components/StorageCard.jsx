import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Cloud } from 'lucide-react';
import { storageUsageKey, useStorageUsage } from '../hooks/useStorageUsage';
import { STORAGE_CHANGED_EVENT } from '../services/storageService';

export const STORAGE_PATH = '/books/storage';
const STORAGE_MANAGEMENT_URL = 'https://storage.beta-softnet.com/';

export default function StorageCard() {
    const queryClient = useQueryClient();
    const { data: usage, isError } = useStorageUsage();

    useEffect(() => {
        const refresh = () => queryClient.invalidateQueries({ queryKey: storageUsageKey });
        window.addEventListener(STORAGE_CHANGED_EVENT, refresh);
        return () => window.removeEventListener(STORAGE_CHANGED_EVENT, refresh);
    }, [queryClient]);

    const radius = 15;
    const circumference = 2 * Math.PI * radius;
    const percent = usage?.usedPercent ?? 0;
    const strokeOffset = circumference * (1 - Math.min(100, percent) / 100);
    const usageLabel = usage
        ? `${usage.usedFormatted} of ${usage.totalCapacityFormatted} used`
        : '0 KB of 5.00 GB used';
    const status = !usage ? 'Unverified placeholder' : isError ? 'Last verified usage' : '';
    const usageDescription = [status, usageLabel, Math.round(percent) + '%'].filter(Boolean).join(', ');
    return (
        <a
            className="sidebar-storage-card"
            style={{ textDecoration: 'none' }}
            aria-label="Storage"
            title={status ? status + '. Open Beta Storage Management' : 'Open Beta Storage Management'}
            aria-description={usageDescription}
            href={STORAGE_MANAGEMENT_URL}
            target="_blank"
            rel="noopener noreferrer"
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Cloud size={17} color="#2563EB" strokeWidth={2.2} style={{ flexShrink: 0 }} />
                    <span className="sidebar-storage-title">Storage</span>
                </div>
                <div className="sidebar-storage-sub">{usageLabel}</div>
            </div>
            <div className="sidebar-storage-ring" aria-hidden="true">
                <svg viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="18" cy="18" r={radius} fill="none" stroke="#DBEAFE" strokeWidth="3" />
                    <circle cx="18" cy="18" r={radius} fill="none" stroke="#2563EB" strokeWidth="3"
                        strokeDasharray={circumference} strokeDashoffset={strokeOffset} strokeLinecap="round"
                        style={{ transition: 'stroke-dashoffset 0.3s ease' }} />
                </svg>
                <span className="sidebar-storage-ring-percent">{Math.round(percent)}%</span>
            </div>
        </a>
    );
}
