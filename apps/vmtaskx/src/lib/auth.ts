export type TaskxAuthUser = {
  id?: string;
  userId?: string;
  email?: string;
  role?: string;
  tenantId?: string | null;
  tenantIds?: string[];
  appAccess?: string[];
  products?: string[];
};

const TOKEN_KEY = 'token';
const USER_KEY = 'user';

function isBrowser() {
  return typeof window !== 'undefined';
}

export function saveAuthSession(token: string, user: TaskxAuthUser) {
  if (!isBrowser()) return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.sessionStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  if (!isBrowser()) return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(USER_KEY);
}

export function readAuthToken(): string | null {
  if (!isBrowser()) return null;
  const token =
    window.sessionStorage.getItem(TOKEN_KEY) ||
    window.localStorage.getItem(TOKEN_KEY);
  const normalized = String(token || '').trim();
  return normalized || null;
}

export function readAuthUser(): TaskxAuthUser | null {
  if (!isBrowser()) return null;
  const raw =
    window.sessionStorage.getItem(USER_KEY) ||
    window.localStorage.getItem(USER_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as TaskxAuthUser;
  } catch {
    return null;
  }
}

export function getAuthHeaders() {
  const token = readAuthToken();
  const user = readAuthUser();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const tenantId = String(user?.tenantId || '').trim();
  if (tenantId) {
    headers['x-tenant-id'] = tenantId;
  }

  return headers;
}
