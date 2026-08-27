import type { Metadata } from 'next';
import './globals.css';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_KEYWORDS,
  SITE_NAME,
  buildPageMetadata,
  getSiteUrl,
} from '@/lib/seo';

const siteUrl = getSiteUrl();
const defaultHomeMetadata = buildPageMetadata({
  title: 'Work Smarter. Deliver Faster. Scale Without Chaos.',
  description: DEFAULT_DESCRIPTION,
  path: '/',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: SITE_NAME,
    template: '%s | VM TaskX',
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: DEFAULT_KEYWORDS,
  authors: [{ name: 'VM TaskX Team', url: siteUrl }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  icons: {
    icon: [{ url: '/icon.png', type: 'image/png' }],
    shortcut: '/icon.png',
    apple: '/icon.png',
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: '/',
  },
  openGraph: defaultHomeMetadata.openGraph,
  twitter: defaultHomeMetadata.twitter,
  robots: defaultHomeMetadata.robots,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('vmtaskx-theme') || 'theme-stealth-dark';
                  document.documentElement.classList.add(theme);
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning className="antialiased min-h-screen bg-black">{children}</body>
    </html>
  );
}
