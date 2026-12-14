import { checkedDraft, checkedEntry } from '../pages/financial-plan/localPlan';

function openDatabase() {
    return new Promise((resolve, reject) => {
        if (!globalThis.indexedDB) throw new Error('IndexedDB is unavailable. Enable site storage and retry.');
        const request = indexedDB.open('cliks-my-plans', 1);
        let blocked = false;
        request.onupgradeneeded = () => {
            const store = request.result.createObjectStore('plans', { keyPath: ['userId', 'accountId', 'id'] });
            store.createIndex('owner', ['userId', 'accountId']);
        };
        request.onblocked = () => {
            blocked = true;
            reject(new Error('Close other CLIKS tabs and retry opening plan storage.'));
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => blocked ? request.result.close() : resolve(request.result);
    });
}

// Resolve only on commit, including when quota checks fail after a successful put.
async function transaction(mode, run) {
    const db = await openDatabase();
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction('plans', mode);
            let result, failure;
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(failure || tx.error || new Error('Plan storage was interrupted.'));
            const store = tx.objectStore('plans');
            const { request, finish } = run(store);
            request.onsuccess = () => {
                try { result = finish(request.result, store); }
                catch (error) { failure = error; tx.abort(); }
            };
        });
    } finally { db.close(); }
}

export function myPlansStorage(scope) {
    const [userId, accountId] = JSON.parse(scope).map(String);
    const owner = [userId, accountId];
    function change(plan, update) {
        return transaction('readwrite', store => ({
            request: store.get([...owner, plan.id]),
            finish(current) {
                if (!current || current.version !== plan.version) throw new Error('Plan changed in another tab. Reload before continuing.');
                if (!update) {
                    store.delete([...owner, plan.id]);
                    return null;
                }
                const next = { ...current, ...update(current), version: current.version + 1, updatedAt: new Date().toISOString() };
                checkedDraft(next.draft, next.history);
                store.put(next);
                return next;
            },
        }));
    }
    return {
        list: () => transaction('readonly', store => ({
            request: store.index('owner').getAll(owner),
            finish: rows => rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        })),
        create(draft) {
            return transaction('readwrite', store => {
                const now = new Date().toISOString();
                const row = { userId, accountId, id: crypto.randomUUID(), version: 1, createdAt: now, updatedAt: now,
                    draft: checkedDraft(draft, []), history: [] };
                return { request: store.add(row), finish: () => row };
            });
        },
        edit: (plan, draft) => change(plan, current => ({ draft: checkedDraft(draft, current.history) })),
        remove: plan => change(plan),
        record: (plan, entry) => change(plan, current => ({
            history: [...current.history, { ...checkedEntry(entry), id: crypto.randomUUID(), createdAt: new Date().toISOString() }],
        })),
    };
}
