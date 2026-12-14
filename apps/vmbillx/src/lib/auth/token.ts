export type AuthTokenClaims = {
    sub?: string;
    id?: string;
    userId?: string;
    role?: string;
    tenantId?: string | null;
    tenantIds?: string[];
    tenantRolesById?: Record<string, string>;
    branchId?: string | null;
    appAccess?: string[];
    products?: string[];
    globalAuth?: boolean;
    username?: string;
    phone?: string;
    name?: string;
    exp?: number;
    iat?: number;
};

function decodeBase64Url(value: string): string | null {
    try {
        const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
        const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
        const binary = atob(padded);
        const bytes = Array.from(binary, (char) =>
            `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`,
        ).join('');
        return decodeURIComponent(bytes);
    } catch {
        return null;
    }
}

export function parseAuthToken(token: string | null | undefined): AuthTokenClaims | null {
    const raw = String(token || '').trim();
    if (!raw) return null;
    const parts = raw.split('.');
    if (parts.length < 2) return null;
    const payloadRaw = decodeBase64Url(parts[1]);
    if (!payloadRaw) return null;
    try {
        return JSON.parse(payloadRaw) as AuthTokenClaims;
    } catch {
        return null;
    }
}

export function getTokenFromStorage(): string | null {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem('token') || window.localStorage.getItem('token');
}

export function getAuthClaimsFromStorage(): AuthTokenClaims | null {
    return parseAuthToken(getTokenFromStorage());
}

function getStoredUser(): Record<string, unknown> | null {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem('user') || window.localStorage.getItem('user');
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
}

export function getAuthTenantIdFromStorage(): string | null {
    const claims = getAuthClaimsFromStorage();
    const fromJwt = String(claims?.tenantId || '').trim();
    if (fromJwt) return fromJwt;
    // Fall back to activeTenantId in the stored user object
    const user = getStoredUser();
    return String(user?.activeTenantId || '').trim() || null;
}

export function getAuthTenantIdsFromStorage(): string[] {
    const claims = getAuthClaimsFromStorage();
    if (!Array.isArray(claims?.tenantIds)) return [];
    return claims.tenantIds
        .map((tenantId) => String(tenantId || '').trim())
        .filter(Boolean);
}

export function getAuthRoleFromStorage(): string {
    const claims = getAuthClaimsFromStorage();
    const fromJwt = String(claims?.role || '').trim();
    if (fromJwt) return fromJwt;
    // Fall back to activeTenantRole in the stored user object
    const user = getStoredUser();
    return String(user?.activeTenantRole || '').trim();
}

export function getAuthEmailFromStorage(): string {
    const claims = getAuthClaimsFromStorage();
    return String(claims?.username || '').trim();
}
