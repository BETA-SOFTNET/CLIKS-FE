import React from 'react';
import { AlertTriangle, BellRing, CheckCircle2, ChevronRight, X } from 'lucide-react';
import { formatRenewalDisplayDate } from '../../lib/renewalUtils';

export default function RenewalAlertsBanner({
    alerts = [],
    onDismissAlert,
    onOpenRenewal,
    onNavigateAll,
    compact = false,
}) {
    if (!alerts.length) return null;

    const topAlerts = compact ? alerts.slice(0, 2) : alerts;
    const expiredCount = alerts.filter((a) => a.status === 'Expired').length;
    const expiringCount = alerts.filter((a) => a.status === 'Expiring Soon').length;

    return (
        <section
            aria-label="Renewal expiry reminders"
            className={`renewal-alerts-banner ${compact ? 'renewal-alerts-compact' : ''}`}
        >
            <div className="renewal-alerts-header">
                <div className="renewal-alerts-title-row">
                    {expiredCount > 0 ? (
                        <AlertTriangle size={17} className="text-danger" aria-hidden="true" />
                    ) : (
                        <BellRing size={17} style={{ color: '#D97706' }} aria-hidden="true" />
                    )}
                    <span className="renewal-alerts-heading">
                        {expiredCount > 0 && expiringCount > 0
                            ? `${expiredCount} expired & ${expiringCount} expiring soon`
                            : expiredCount > 0
                                ? `${expiredCount} renewal${expiredCount > 1 ? 's' : ''} expired`
                                : `${expiringCount} renewal${expiringCount > 1 ? 's' : ''} expiring soon`}
                    </span>
                </div>
                {onNavigateAll && (
                    <button
                        type="button"
                        className="renewal-alerts-link"
                        onClick={onNavigateAll}
                    >
                        <span>Open Renewal Tracker</span>
                        <ChevronRight size={14} />
                    </button>
                )}
            </div>

            <div className="renewal-alerts-list">
                {topAlerts.map((alert) => (
                    <div key={alert.alertKey} className="renewal-alert-item">
                        <div className="renewal-alert-main">
                            <span
                                className={`renewal-alert-badge ${
                                    alert.status === 'Expired' ? 'renewal-status-expired' : 'renewal-status-expiring'
                                }`}
                            >
                                {alert.status}
                            </span>
                            <button
                                type="button"
                                className="renewal-alert-name"
                                onClick={() => onOpenRenewal?.(alert.renewalId)}
                            >
                                {alert.title}
                            </button>
                            <span className="renewal-alert-meta">
                                {alert.remainingLabel} ({formatRenewalDisplayDate(alert.expiryDate)})
                            </span>
                        </div>
                        {onDismissAlert && (
                            <button
                                type="button"
                                className="renewal-alert-dismiss"
                                onClick={() => onDismissAlert(alert.alertKey)}
                                title="Acknowledge reminder"
                                aria-label={`Dismiss reminder for ${alert.title}`}
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                ))}
                {compact && alerts.length > 2 && (
                    <div className="renewal-alerts-more">
                        <CheckCircle2 size={13} aria-hidden="true" />
                        <span>+{alerts.length - 2} more active renewal alert(s)</span>
                    </div>
                )}
            </div>
        </section>
    );
}
