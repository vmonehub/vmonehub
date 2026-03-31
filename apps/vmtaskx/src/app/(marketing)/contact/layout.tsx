import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Contact Sales, Support, and Partnerships',
  description:
    'Contact the VM TaskX team for product demos, support, enterprise proposals, security questionnaires, and partnership discussions.',
  path: '/contact',
  keywords: [
    'contact VM TaskX',
    'task management demo',
    'enterprise SaaS support',
    'workflow platform sales',
  ],
});

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
