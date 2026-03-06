import Link from 'next/link';
import { productUrl } from '@/lib/products';

const navItems = [
  { href: '/', label: 'Home' },
  { href: '/products', label: 'Products' },
  { href: '/roadmap', label: 'Roadmap' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand-link" aria-label="VMOneHub Home">
        <span className="brand-dot" aria-hidden="true" />
        <span className="brand-text">VMOneHub</span>
      </Link>

      <nav className="site-nav" aria-label="Primary">
        {navItems.map((item) => (
          <Link key={item.href} href={item.href} className="nav-link">
            {item.label}
          </Link>
        ))}
      </nav>

      <a className="header-cta" href={productUrl('billx')}>
        Open BillX
      </a>
    </header>
  );
}
