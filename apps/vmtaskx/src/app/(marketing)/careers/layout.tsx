import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Careers at VM TaskX',
  description:
    'Join VM TaskX and help build intelligent work management experiences across frontend, backend, platform reliability, and product design.',
  path: '/careers',
  keywords: [
    'VM TaskX careers',
    'SaaS engineering jobs',
    'product design jobs',
    'remote tech roles',
  ],
});

export default function CareersLayout({ children }: { children: ReactNode }) {
  return children;
}
