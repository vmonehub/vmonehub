import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Authentication',
  description:
    'Access VM TaskX securely with login, signup, and password recovery flows.',
  path: '/auth/login',
  noIndex: true,
  keywords: ['secure login', 'account signup', 'password reset'],
});

export default function AuthLayout({ children }: { children: ReactNode }) {
  return children;
}
