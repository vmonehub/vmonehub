const AUTH_STORAGE_KEYS = ['token', 'user', 'admin_token'] as const;

export function clearAuthSession() {
    if (typeof window === 'undefined') return;

    for (const key of AUTH_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
    }
}

export function hasActiveSession() {
    if (typeof window === 'undefined') return false;
    return Boolean(window.localStorage.getItem('token') || window.sessionStorage.getItem('token'));
}

export function logoutAndRedirect(loginPath: string) {
    if (typeof window === 'undefined') return;
    clearAuthSession();
    window.location.replace(loginPath);
}

export function enforceAuthOrRedirect(loginPath: string) {
    if (typeof window === 'undefined') return true;
    if (hasActiveSession()) return true;
    logoutAndRedirect(loginPath);
    return false;
}
