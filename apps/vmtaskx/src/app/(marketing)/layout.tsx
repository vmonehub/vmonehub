import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import MarketingShell from '@/components/marketing/marketing-shell';
import { buildPageMetadata, getSiteUrl } from '@/lib/seo';

const siteUrl = getSiteUrl();

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'VM TaskX',
  url: siteUrl,
  logo: `${siteUrl}/icon.svg`,
};

const softwareSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'VM TaskX',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  url: siteUrl,
  description:
    'VM TaskX is an intelligent, multi-tenant work management platform for tasks, projects, collaboration, workflow automation, and delivery analytics.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
    availability: 'https://schema.org/InStock',
  },
};

export const metadata: Metadata = buildPageMetadata({
  title: 'Work Smarter. Deliver Faster. Scale Without Chaos.',
  description:
    'VM TaskX helps teams plan, assign, track, and deliver work with intelligent workflows, collaboration, and real-time performance visibility.',
  path: '/',
  keywords: [
    'intelligent work management platform',
    'workflow orchestration',
    'delivery tracking software',
    'team productivity platform',
  ],
});

export default function MarketingLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
      />
      <MarketingShell>{children}</MarketingShell>
    </>
  );
}
