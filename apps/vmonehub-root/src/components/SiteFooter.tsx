import Link from 'next/link';

const year = new Date().getFullYear();

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <span className="footer-logo" aria-hidden="true">VM</span>
        <div>
          <p className="footer-title">VMOneHub</p>
          <p className="footer-copy">One platform. Every business tool.</p>
        </div>
      </div>

      <div className="footer-links">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/contact">Contact</Link>
      </div>

      <p className="footer-copy-right">© {year} VMOneHub. All rights reserved.</p>
    </footer>
  );
}
