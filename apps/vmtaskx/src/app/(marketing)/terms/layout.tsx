import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Terms of Service',
  description:
    'Read VM TaskX service terms covering account responsibilities, billing, acceptable use, platform availability, and support commitments.',
  path: '/terms',
  keywords: [
    'VM TaskX terms',
    'service terms',
    'SaaS acceptable use policy',
    'platform agreement',
  ],
});

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children;
}
