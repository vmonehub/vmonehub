'use client';

import { FormEvent, Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = useMemo(() => String(searchParams.get('token') || '').trim(), [searchParams]);
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!token) {
      setError('Invalid reset token.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(', ')
          : String(payload?.message || 'Reset failed');
        setError(message);
        return;
      }

      setSuccess('Password reset successful. Redirecting to login...');
      setTimeout(() => router.replace('/auth/login'), 1200);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <h1 className="brand-title">Set New Password</h1>
        <p className="brand-subtitle">Update your VM TaskX password.</p>

        <form className="form-grid" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="newPassword">New password</label>
            <input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="confirmPassword">Confirm password</label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </div>

          {error ? <p className="error-text">{error}</p> : null}
          {success ? <p style={{ color: 'var(--ok)', margin: 0 }}>{success}</p> : null}

          <button className="btn btn-primary" disabled={loading} type="submit">
            {loading ? 'Updating password...' : 'Reset Password'}
          </button>
        </form>

        <p className="helper-link">
          Back to <Link href="/auth/login">login</Link>
        </p>
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="auth-shell">
          <section className="auth-card">Loading reset token...</section>
        </main>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
