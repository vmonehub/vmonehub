import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'About VM TaskX',
  description:
    'Learn the VM TaskX vision, mission, and company journey behind an AI-ready, multi-tenant work management platform for modern organizations.',
  path: '/about',
  keywords: [
    'about VM TaskX',
    'work management company',
    'workflow platform mission',
    'multi-tenant SaaS company',
  ],
});

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}
