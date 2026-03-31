import Link from 'next/link';
import { productUrl } from '@/lib/products';
import styles from './SiteFooter.module.css';

const year = new Date().getFullYear();

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.grid}>
        <section className={styles.brandColumn}>
          <img src="/logo.png" alt="VMOneHub" className={styles.footerLogo} />
          <p className={styles.copy}>
            The unified business operating system for billing, task execution, and global operations.
          </p>
        </section>

        <section>
          <p className={styles.heading}>Ecosystem</p>
          <div className={styles.links}>
            <a href={productUrl('billx')}>VmBillX</a>
            <a href={productUrl('taskx')}>VmTaskX</a>
            <Link href="/roadmap">VmERPX</Link>
          </div>
        </section>

        <section>
          <p className={styles.heading}>Company</p>
          <div className={styles.links}>
            <Link href="/about">About Us</Link>
            <Link href="/contact">Careers</Link>
            <Link href="/contact">Contact</Link>
          </div>
        </section>

        <section>
          <p className={styles.heading}>Legal</p>
          <div className={styles.links}>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms of Service</Link>
          </div>
        </section>

        <section>
          <p className={styles.heading}>Social</p>
          <div className={styles.links}>
            <a href="https://linkedin.com" target="_blank" rel="noreferrer">LinkedIn</a>
            <a href="https://twitter.com" target="_blank" rel="noreferrer">Twitter</a>
          </div>
        </section>
      </div>

      <div className={styles.bottomRow}>
        <span>© {year} VMOneHub Inc. All rights reserved.</span>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <span>English</span>
          <span>India</span>
        </div>
      </div>
    </footer>
  );
}
