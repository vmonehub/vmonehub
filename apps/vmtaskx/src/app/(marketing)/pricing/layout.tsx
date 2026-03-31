import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Pricing Plans for Teams and Enterprises',
  description:
    'Compare VM TaskX Starter, Growth, and Enterprise plans. Scale from core task management to advanced automation, analytics, and governance.',
  path: '/pricing',
  keywords: [
    'task management pricing',
    'project management subscription',
    'enterprise SaaS pricing',
    'workflow software plans',
  ],
});

export default function PricingLayout({ children }: { children: ReactNode }) {
  return children;
}
