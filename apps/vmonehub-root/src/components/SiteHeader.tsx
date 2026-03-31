'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import styles from './SiteHeader.module.css';
import { productUrl } from '@/lib/products';

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 920) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const navItems: { label: string; href: string }[] = [];

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          <img src="/logo.png" alt="VMOneHub" className={styles.logoImg} />
          <span className={styles.brandText}>VMOneHub</span>
        </Link>

        <nav className={`${styles.nav} ${menuOpen ? styles.navOpen : ''}`}>
          {navItems.map((item) => (
            <Link 
              key={item.href} 
              href={item.href} 
              className={styles.navLink} 
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <a href={productUrl('billx')} className={styles.mobileStart} onClick={() => setMenuOpen(false)}>
            Start Free
          </a>
          <Link href="/book-demo" className={styles.mobileDemo} onClick={() => setMenuOpen(false)}>
            Book Demo
          </Link>
        </nav>

        <div className={styles.actions}>
          <Link href="/book-demo" className={styles.bookDemo}>
            Book Demo
          </Link>
          <a href={productUrl('billx')} className={styles.startFree}>
            Start Free
          </a>
          <button 
            className={styles.menuButton} 
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
    </header>
  );
}
