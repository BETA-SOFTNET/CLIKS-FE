const WORKSPACE_STORAGE_KEY = 'cliks_active_workspace';
const VALID_WORKSPACES = new Set(['books', 'payments', 'social']);

export function detectWorkspaceFromPath(pathname = '') {
    if (!pathname) return null;
    if (
        pathname === '/' ||
        pathname.startsWith('/home') ||
        pathname.startsWith('/finance') ||
        pathname.startsWith('/payments')
    ) {
        return 'payments';
    }
    if (pathname.startsWith('/public') || pathname.startsWith('/social')) {
        return 'social';
    }
    if (
        (pathname.startsWith('/books') && pathname !== '/books/profile') ||
        pathname === '/auditor' ||
        pathname.startsWith('/ca') ||
        pathname.startsWith('/manage-subids') ||
        pathname.startsWith('/inventory/branches') ||
        pathname === '/branches' ||
        pathname.startsWith('/settings/branches') ||
        pathname.startsWith('/customization')
    ) {
        return 'books';
    }
    return null;
}

export function persistWorkspace(workspace) {
    if (!VALID_WORKSPACES.has(workspace) || typeof window === 'undefined') return;
    try {
        window.sessionStorage.setItem(WORKSPACE_STORAGE_KEY, workspace);
    } catch {
        // Ignore storage restrictions
    }
}

export function resolveSubscriptionWorkspace(location) {
    const searchParams = new URLSearchParams(location?.search || '');
    const fromQuery = searchParams.get('workspace');
    if (VALID_WORKSPACES.has(fromQuery)) return fromQuery;

    const fromState = location?.state?.workspace;
    if (VALID_WORKSPACES.has(fromState)) return fromState;

    if (typeof window !== 'undefined') {
        try {
            const fromStorage = window.sessionStorage.getItem(WORKSPACE_STORAGE_KEY);
            if (VALID_WORKSPACES.has(fromStorage)) return fromStorage;
        } catch {
            // Ignore storage restrictions
        }
    }

    return 'books';
}
