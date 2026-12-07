/**
 * Isolated Prototype Storage Adapter for CLIKS Renewal Tracker.
 *
 * Backend `/api/v1/renewals` endpoints do not exist yet, so non-sensitive renewal
 * metadata is persisted locally in browser storage per authenticated user ID.
 *
 * SECURITY INVARIANT:
 * Never persist uploaded passport/driving-licence images, PDF binaries, raw OCR text,
 * or sensitive document numbers in localStorage. Sensitive fields stay strictly
 * in volatile session memory (cleared on reload/logout).
 */

const STORAGE_PREFIX = 'cliks_renewals_proto_v1_';
const ALERT_ACK_PREFIX = 'cliks_renewal_alerts_ack_';

// Ephemeral in-memory session cache for sensitive fields (e.g. documentNumber)
const sessionSensitiveMap = new Map();

function getStorageKey(uid = 'guest') {
    return `${STORAGE_PREFIX}${uid || 'guest'}`;
}

function getAlertAckKey(uid = 'guest') {
    return `${ALERT_ACK_PREFIX}${uid || 'guest'}`;
}

/**
 * Strip all sensitive/binary/OCR fields before writing metadata to localStorage.
 */
export function sanitizeRenewalForPersistence(item) {
    return {
        id: String(item.id),
        title: String(item.title || '').trim(),
        category: String(item.category || 'Other Documents'),
        hasDocumentNumber: Boolean(item.documentNumber || item.hasDocumentNumber),
        issueDate: item.issueDate || '',
        expiryDate: item.expiryDate || '',
        renewalCost: item.renewalCost !== undefined && item.renewalCost !== '' ? Number(item.renewalCost) || 0 : 0,
        reminderDays: Number(item.reminderDays) || 30,
        frequency: String(item.frequency || 'Yearly'),
        notes: String(item.notes || '').trim(),
        lastRenewedAt: item.lastRenewedAt || null,
        renewalHistory: Array.isArray(item.renewalHistory)
            ? item.renewalHistory.map((h) => ({
                id: String(h.id),
                renewedAt: h.renewedAt,
                previousExpiryDate: h.previousExpiryDate || '',
                newExpiryDate: h.newExpiryDate || '',
                cost: Number(h.cost) || 0,
                notes: String(h.notes || ''),
            }))
            : [],
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: item.updatedAt || new Date().toISOString(),
    };
}

function hydrateSessionFields(item) {
    const volatile = sessionSensitiveMap.get(String(item.id));
    return {
        ...item,
        documentNumber: volatile?.documentNumber || '',
    };
}

function readPersistedList(uid) {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
        const raw = window.localStorage.getItem(getStorageKey(uid));
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(sanitizeRenewalForPersistence) : [];
    } catch {
        return [];
    }
}

function writePersistedList(uid, list) {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const sanitized = list.map(sanitizeRenewalForPersistence);
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(sanitized));
}

export const renewalPrototypeStorage = {
    list(uid) {
        return readPersistedList(uid).map(hydrateSessionFields);
    },

    create(payload, uid) {
        const list = readPersistedList(uid);
        const id = payload.id || `ren_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const now = new Date().toISOString();

        if (payload.documentNumber) {
            sessionSensitiveMap.set(String(id), { documentNumber: String(payload.documentNumber).trim() });
        }

        const record = sanitizeRenewalForPersistence({
            ...payload,
            id,
            createdAt: now,
            updatedAt: now,
            renewalHistory: payload.renewalHistory || [],
        });

        writePersistedList(uid, [record, ...list]);
        return hydrateSessionFields(record);
    },

    update(id, updates, uid) {
        const strId = String(id);
        const list = readPersistedList(uid);
        const existing = list.find((item) => item.id === strId);
        if (!existing) {
            throw new Error('Renewal record not found.');
        }

        if (Object.prototype.hasOwnProperty.call(updates, 'documentNumber')) {
            const docNum = String(updates.documentNumber || '').trim();
            if (docNum) {
                sessionSensitiveMap.set(strId, { documentNumber: docNum });
            } else {
                sessionSensitiveMap.delete(strId);
            }
        }

        const updated = sanitizeRenewalForPersistence({
            ...existing,
            ...updates,
            id: strId,
            hasDocumentNumber: Object.prototype.hasOwnProperty.call(updates, 'documentNumber')
                ? Boolean(updates.documentNumber)
                : existing.hasDocumentNumber,
            updatedAt: new Date().toISOString(),
        });

        writePersistedList(
            uid,
            list.map((item) => (item.id === strId ? updated : item))
        );
        return hydrateSessionFields(updated);
    },

    remove(id, uid) {
        const strId = String(id);
        sessionSensitiveMap.delete(strId);
        const list = readPersistedList(uid);
        writePersistedList(
            uid,
            list.filter((item) => item.id !== strId)
        );
        return { deleted: true, id: strId };
    },

    markRenewed(id, { newExpiryDate, cost, notes }, uid) {
        const strId = String(id);
        const list = readPersistedList(uid);
        const existing = list.find((item) => item.id === strId);
        if (!existing) {
            throw new Error('Renewal record not found.');
        }

        const now = new Date().toISOString();
        const historyEntry = {
            id: `hist_${Date.now()}`,
            renewedAt: now,
            previousExpiryDate: existing.expiryDate || '',
            newExpiryDate,
            cost: cost !== undefined && cost !== '' ? Number(cost) || 0 : existing.renewalCost || 0,
            notes: String(notes || '').trim(),
        };

        const updated = sanitizeRenewalForPersistence({
            ...existing,
            expiryDate: newExpiryDate,
            renewalCost: cost !== undefined && cost !== '' ? Number(cost) || 0 : existing.renewalCost,
            lastRenewedAt: now,
            updatedAt: now,
            renewalHistory: [historyEntry, ...(existing.renewalHistory || [])],
        });

        writePersistedList(
            uid,
            list.map((item) => (item.id === strId ? updated : item))
        );
        return hydrateSessionFields(updated);
    },

    getDismissedAlerts(uid) {
        if (typeof window === 'undefined' || !window.localStorage) return [];
        try {
            const raw = window.localStorage.getItem(getAlertAckKey(uid));
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    },

    dismissAlert(alertKey, uid) {
        if (typeof window === 'undefined' || !window.localStorage || !alertKey) return [];
        const current = this.getDismissedAlerts(uid);
        const next = Array.from(new Set([...current, String(alertKey)]));
        window.localStorage.setItem(getAlertAckKey(uid), JSON.stringify(next));
        return next;
    },

    clearSessionSensitiveData() {
        sessionSensitiveMap.clear();
    },
};

export default renewalPrototypeStorage;
