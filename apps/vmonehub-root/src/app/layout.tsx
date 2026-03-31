import type { Metadata } from 'next';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import './globals.css';

const domainBase = process.env.NEXT_PUBLIC_DOMAIN_BASE || 'vmonehub.com';
const siteUrl = `https://www.${domainBase}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'VMOneHub | Unified Business Operating System for Billing, ERP & Operations',
    template: '%s | VMOneHub',
  },
  description:
    'VMOneHub is a unified SaaS ecosystem for modern Indian businesses. Manage GST billing (BillX), task management (TaskX), and enterprise resources (ERPX) from a single platform.',
  keywords: [
    'Business OS',
    'GST Billing India',
    'ERP Software',
    'Task Management',
    'Unified Business Tools',
    'VmBillX',
    'VmTaskX',
    'VmERPX',
    'SaaS Ecosystem',
    'SMB Software',
    'India business software',
    'Compliance tools',
    'Resource management'
  ],
  openGraph: {
    title: 'VMOneHub | Unified Business Operating System',
    description:
      'Manage billing, tasks, and enterprise resources in one unified platform. Explore the VMOneHub ecosystem: BillX, TaskX, and ERPX.',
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
        <SiteHeader />
        <main className="page-shell page-main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
