import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <p className="footer-title">VMOneHub</p>
        <p className="footer-copy">
          One platform to discover and launch every VM SaaS app.
        </p>
      </div>

      <div className="footer-links">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/contact">Contact</Link>
      </div>
    </footer>
  );
}
