import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Solutions for Startups, Enterprises, and Agencies',
  description:
    'See how VM TaskX adapts to startup, enterprise, and agency operating models with configurable workflows and role-aware execution controls.',
  path: '/solutions',
  keywords: [
    'startup project management',
    'enterprise workflow platform',
    'agency task management',
    'role based workflow software',
  ],
});

export default function SolutionsLayout({ children }: { children: ReactNode }) {
  return children;
}
