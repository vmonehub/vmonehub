import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import PortalLayoutClient from './portal-layout-client';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Workspace',
  description:
    'Secure VM TaskX workspace for authenticated users to manage projects, teams, and tasks.',
  path: '/portal',
  noIndex: true,
  keywords: ['authenticated workspace', 'tenant portal', 'task operations'],
});

export default function PortalLayout({ children }: { children: ReactNode }) {
  return <PortalLayoutClient>{children}</PortalLayoutClient>;
}
