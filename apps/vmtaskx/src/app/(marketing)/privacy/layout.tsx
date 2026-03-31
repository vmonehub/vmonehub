import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description:
    'Review how VM TaskX collects, uses, protects, and retains customer and operational data across its multi-tenant SaaS platform.',
  path: '/privacy',
  keywords: [
    'VM TaskX privacy policy',
    'SaaS data protection',
    'tenant data security',
    'platform privacy practices',
  ],
});

export default function PrivacyLayout({ children }: { children: ReactNode }) {
  return children;
}
