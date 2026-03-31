import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Product Features for Modern Delivery Teams',
  description:
    'Explore VM TaskX capabilities across task execution, collaboration, analytics, and workflow automation in a single high-performance workspace.',
  path: '/product',
  keywords: [
    'task management features',
    'kanban workflow software',
    'project collaboration tools',
    'workflow automation platform',
  ],
});

export default function ProductLayout({ children }: { children: ReactNode }) {
  return children;
}
