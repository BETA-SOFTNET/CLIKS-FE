import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Cloud } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { storageUsageKey, useStorageUsage } from '../hooks/useStorageUsage';
import { STORAGE_CHANGED_EVENT } from '../services/storageService';

export const STORAGE_PATH = '/books/storage';

export default function StorageCard() {
    const location = useLocation();
    const queryClient = useQueryClient();
    const { data: usage, isPending, isError } = useStorageUsage();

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
        ? `${usage.usedFormatted} of ${usage.totalCapacityFormatted} used${isError ? ' (last known)' : ''}`
        : isPending ? 'Loading usage?' : 'Usage unavailable';
    const usageDescription = usage ? `${usageLabel}, ${Math.round(percent)}%` : `${usageLabel}. 0% is unverified.`;
    return (
        <Link
            className="sidebar-storage-card"
            style={{ textDecoration: 'none' }}
            aria-label="Storage"
            aria-haspopup="dialog"
            title="Click to view Storage Allocation & Breakdown"
            aria-description={usageDescription}
            to={STORAGE_PATH}
            state={location.pathname === STORAGE_PATH ? location.state : { storageBackground: location }}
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
        </Link>
    );
}
