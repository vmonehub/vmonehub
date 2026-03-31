'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuthSession, readAuthToken, readAuthUser, TaskxAuthUser } from '@/lib/auth';

export default function PortalLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<TaskxAuthUser | null>(null);

  useEffect(() => {
    const token = readAuthToken();
    if (!token) {
      router.replace('/auth/login');
      return;
    }

    setUser(readAuthUser());
    setReady(true);
  }, [router]);

  const logout = () => {
    clearAuthSession();
    router.replace('/auth/login');
  };

  if (!ready) {
    return (
      <main className="auth-shell">
        <section className="auth-card">Loading workspace...</section>
      </main>
    );
  }

  return (
    <main className="portal-shell">
      <div className="portal-frame">
        <header className="portal-header">
          <div className="portal-header-left">
            <h2>VM TaskX Workspace</h2>
            <p>
              {user?.email || 'Authenticated user'}
              {user?.tenantId ? ` | Tenant: ${user.tenantId}` : ''}
            </p>
          </div>
          <button className="btn btn-ghost" onClick={logout} type="button">
            Logout
          </button>
        </header>
        <section className="portal-content">{children}</section>
      </div>
    </main>
  );
}
