import type { Metadata } from 'next';

export const SITE_NAME = 'VM TaskX';
export const DEFAULT_SITE_URL = 'https://www.vmtaskx.com';
export const DEFAULT_DESCRIPTION =
  'VM TaskX is an intelligent, multi-tenant work management platform for tasks, projects, collaboration, workflow automation, and delivery analytics.';

export const DEFAULT_KEYWORDS = [
  'VM TaskX',
  'task management software',
  'project management platform',
  'workflow automation',
  'multi-tenant SaaS',
  'team collaboration',
  'kanban board',
  'work management',
  'enterprise task management',
];

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withPrefix = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withPrefix.endsWith('/') ? withPrefix.slice(0, -1) : withPrefix;
}

export function getSiteUrl(): string {
  const candidate = String(process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  if (!candidate) return DEFAULT_SITE_URL;

  try {
    const url = new URL(candidate);
    const pathname = url.pathname.replace(/\/$/, '');
    return `${url.origin}${pathname}`;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

type BuildPageMetadataInput = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
};

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
}: BuildPageMetadataInput): Metadata {
  const canonicalPath = normalizePath(path);
  const mergedKeywords = [...DEFAULT_KEYWORDS, ...(keywords || [])];

  return {
    title,
    description,
    keywords: mergedKeywords,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      type: 'website',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
            'max-video-preview': -1,
            'max-image-preview': 'none',
            'max-snippet': -1,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-video-preview': -1,
            'max-image-preview': 'large',
            'max-snippet': -1,
          },
        },
  };
}
