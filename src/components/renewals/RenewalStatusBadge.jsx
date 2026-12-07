import React from 'react';
import {
    Car,
    Shield,
    HeartPulse,
    Umbrella,
    FileBadge,
    Globe,
    Laptop,
    Users,
    FileText,
    BookOpenCheck,
} from 'lucide-react';

const CATEGORY_ICON_MAP = {
    'Driving Licence': Car,
    Passport: BookOpenCheck,
    'Vehicle Insurance': Shield,
    'Health Insurance': HeartPulse,
    'Life Insurance': Umbrella,
    'Vehicle Registration': FileBadge,
    'Software Subscription': Laptop,
    Membership: Users,
    'Domain and Hosting': Globe,
    'Other Documents': FileText,
};

export function getCategoryIcon(category) {
    return CATEGORY_ICON_MAP[category] || FileText;
}

const STATUS_CLASS_MAP = {
    Active: 'renewal-status-active',
    'Expiring Soon': 'renewal-status-expiring',
    Expired: 'renewal-status-expired',
};

export function RenewalStatusBadge({ status }) {
    const className = STATUS_CLASS_MAP[status] || STATUS_CLASS_MAP.Active;
    return (
        <span className={`renewal-status-pill ${className}`}>
            <span className="renewal-status-dot" aria-hidden="true" />
            {status}
        </span>
    );
}

export default RenewalStatusBadge;
