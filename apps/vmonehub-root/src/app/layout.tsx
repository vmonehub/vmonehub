import type { Metadata } from 'next';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import './globals.css';

const domainBase = process.env.NEXT_PUBLIC_DOMAIN_BASE || 'vmonehub.com';
const siteUrl = `https://www.${domainBase}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'VMOneHub | Premium SaaS Product Suite',
    template: '%s | VMOneHub',
  },
  description:
    'VMOneHub is the root platform for VM SaaS apps. Discover VM BillX, VM TaskX, VM FleetX, and upcoming product launches.',
  openGraph: {
    title: 'VMOneHub | Premium SaaS Product Suite',
    description:
      'Discover the VM product ecosystem and launch each app through dedicated VMOneHub subdomains.',
    type: 'website',
    url: siteUrl,
    siteName: 'VMOneHub',
  },
  alternates: {
    canonical: siteUrl,
  },
  icons: {
    icon: [
      { url: "/icon.png?v=5", type: "image/png" },
    ],
    shortcut: "/icon.png?v=5",
    apple: "/icon.png?v=5",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <div className="page-shell">
          <SiteHeader />
          <main className="page-main">{children}</main>
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
