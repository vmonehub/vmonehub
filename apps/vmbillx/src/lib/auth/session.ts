import { getTokenFromStorage, parseAuthToken } from '@/lib/auth/token';

const AUTH_STORAGE_KEYS = ['token', 'user', 'admin_token', 'admin_user'] as const;
const AUTH_IDENTITY_KEY = 'vm_auth_identity';

type SessionIdentity = {
    userId: string;
    role: string | null;
};

function buildIdentityFromToken(token: string): SessionIdentity | null {
    const claims = parseAuthToken(token);
    if (!claims) return null;

    const userId = String(claims.sub || claims.id || claims.userId || '').trim();
    if (!userId) return null;

    const role = String(claims.role || '').trim() || null;
    return { userId, role };
}

function readIdentityFromSession(): SessionIdentity | null {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(AUTH_IDENTITY_KEY);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return {
            userId: String(parsed?.userId || '').trim(),
            role: String(parsed?.role || '').trim() || null,
        };
    } catch {
        return null;
    }
}

function persistIdentity(identity: SessionIdentity) {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(AUTH_IDENTITY_KEY, JSON.stringify(identity));
}

function isSameIdentity(a: SessionIdentity, b: SessionIdentity) {
    return (
        a.userId === b.userId
        && a.role === b.role
    );
}

export function clearAuthSession() {
    if (typeof window === 'undefined') return;

    for (const key of AUTH_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
    }
    window.sessionStorage.removeItem(AUTH_IDENTITY_KEY);
}

export function syncSessionIdentity() {
    if (typeof window === 'undefined') return false;

    const token = getTokenFromStorage();
    if (!token) {
        window.sessionStorage.removeItem(AUTH_IDENTITY_KEY);
        return false;
    }

    const tokenIdentity = buildIdentityFromToken(token);
    if (!tokenIdentity) {
        clearAuthSession();
        return false;
    }

    const storedIdentity = readIdentityFromSession();
    if (!storedIdentity) {
        persistIdentity(tokenIdentity);
        return true;
    }

    if (!storedIdentity.userId) {
        persistIdentity(tokenIdentity);
        return true;
    }

    if (!isSameIdentity(storedIdentity, tokenIdentity)) {
        clearAuthSession();
        return false;
    }

    return true;
}

export function seedSessionIdentityFromToken() {
    if (typeof window === 'undefined') return false;
    const token = getTokenFromStorage();
    if (!token) return false;
    const identity = buildIdentityFromToken(token);
    if (!identity) return false;
    persistIdentity(identity);
    return true;
}

export function hasActiveSession() {
    if (typeof window === 'undefined') return false;
    return syncSessionIdentity();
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
