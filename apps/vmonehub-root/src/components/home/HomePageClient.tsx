'use client';

import React, { useState, FormEvent } from 'react';
import Link from 'next/link';
import { motion } from '@/lib/framer-motion';
import styles from './HomePageClient.module.css';
import { siteConfig } from '@/lib/config';

type ContactState = 'IDLE' | 'SUBMITTING' | 'SUCCESS' | 'ERROR';

interface RevealProps {
  children: React.ReactNode;
  width?: "fit-content" | "100%";
  className?: string;
  delay?: number;
  style?: React.CSSProperties;
}

const Reveal = ({ children, width = "100%", className = "", delay = 0.2, style }: RevealProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      style={{ width, ...style }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export function HomePageClient() {
  const [activeSegment, setActiveSegment] = useState<'startup' | 'sme' | 'enterprise'>('startup');

  // Homepage CTA form state
  const [ctaForm, setCtaForm] = useState({ name: '', email: '', phone: '', module: '' });
  const [ctaErrors, setCtaErrors] = useState<Record<string, string>>({});
  const [ctaState, setCtaState] = useState<ContactState>('IDLE');
  const [ctaMsg, setCtaMsg] = useState('');

  function validateCta() {
    const errs: Record<string, string> = {};
    if (!ctaForm.name.trim()) errs.name = 'Required';
    if (!ctaForm.email.trim()) { errs.email = 'Required'; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ctaForm.email)) errs.email = 'Invalid email';
    if (!ctaForm.phone.trim()) { errs.phone = 'Required'; }
    else if (!/^[6-9]\d{9}$/.test(ctaForm.phone)) errs.phone = 'Enter valid 10-digit number';
    return errs;
  }

  async function onCtaSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const errs = validateCta();
    if (Object.keys(errs).length > 0) { setCtaErrors(errs); return; }
    setCtaState('SUBMITTING');
    try {
      const res = await fetch('/api/contact-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: ctaForm.name, email: ctaForm.email, phone: ctaForm.phone, module: ctaForm.module }),
      });
      const body = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !body.ok) throw new Error(body.message || 'Submission failed.');
      setCtaState('SUCCESS');
      setCtaMsg(body.message || 'Request received! We will contact you soon.');
      setCtaForm({ name: '', email: '', phone: '', module: '' });
    } catch (err) {
      setCtaState('ERROR');
      setCtaMsg(err instanceof Error ? err.message : 'Something went wrong.');
    }
  }

  const segments = {
    startup: {
      title: "Scale at speed",
      description: "Everything you need to move from idea to IPO without the technical debt.",
      features: ["Instant Billing Setup", "Automated Task Workflows", "Lean Resource Planning"],
      metric: "50%",
      metricLabel: "Faster GTM"
    },
    sme: {
      title: "Streamline operations",
      description: "Connect your teams and data to eliminate silos and drive consistent growth.",
      features: ["Unified Data Dashboard", "Team Collaboration Tools", "Integrated ERP Modules"],
      metric: "35%",
      metricLabel: "Cost Reduction"
    },
    enterprise: {
      title: "Global efficiency",
      description: "Robust, secure, and highly customizable infrastructure for complex organizations.",
      features: ["SSO & Role-Based Access", "Advanced Analytics", "Custom ERP Integration"],
      metric: "10x",
      metricLabel: "Scalability"
    }
  };

  return (
    <div className={styles.home}>
      {/* Hero Section */}
      <section className={styles.heroSection} style={{ textAlign: 'center', paddingBottom: '4rem' }}>
        <Reveal style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className={styles.liveBadge}>
            <span className={styles.liveDot} />
            Now Live · VM BillX
          </div>
          <h1 className={styles.heroTitle}>
            One Platform.<br />
            <span className="text-gradient">Every Business Tool.</span>
          </h1>
          <p className={styles.heroSubtitle} style={{ maxWidth: '800px', margin: '1.5rem auto' }}>
            VMOneHub is a premium SaaS ecosystem powering modern businesses across billing, fleet, HR, CRM, and beyond — all under one unified identity.
          </p>
          <div className={styles.heroActions} style={{ justifyContent: 'center' }}>
            <Link href="https://billx.vmonehub.com" className={styles.primaryButton} target="_blank">Open VM BillX</Link>
            <Link href="/book-demo" className={styles.secondaryButton}>Book Demo</Link>
          </div>

          <div className={styles.heroMetrics}>
            <div className={styles.metricItem}>
              <span className={styles.metricValue}>14+</span>
              <span className={styles.metricLabel}>Modules Planned</span>
            </div>
            <div className={styles.metricItem}>
              <span className={styles.metricValue}>1</span>
              <span className={styles.metricLabel}>Live Now</span>
            </div>
            <div className={styles.metricItem}>
              <span className={styles.metricValue}>∞</span>
              <span className={styles.metricLabel}>Possibilities</span>
            </div>
          </div>
        </Reveal>


      </section>

      {/* VM BillX Showcase */}
      <section className={styles.sectionCard} style={{ background: 'var(--slate-50)', padding: '3rem 1.5rem' }}>
        <div className="page-shell">
          <div className={styles.showcaseGrid}>
            <Reveal style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
              <div className={styles.showcaseHeader} style={{ justifyContent: 'center' }}>
                <span className={styles.showcaseBadge}>Available Now</span>
                <h2 style={{ margin: 0 }}>Start with VM BillX</h2>
              </div>
              <p style={{ fontSize: '1.2rem', color: 'var(--slate-600)', marginBottom: '2rem' }}>
                VM BillX is our flagship GST billing and invoicing platform built specifically for growing Indian businesses. 
                Generate GST invoices in 8 seconds, manage GST returns, and get paid faster.
              </p>
              <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem', textAlign: 'left' }}>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--brand)' }}>✓</span> GST invoice in 8 seconds
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--brand)' }}>✓</span> Multi-tenant business management
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--brand)' }}>✓</span> Mobile-ready on iOS & Android
                </li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--brand)' }}>✓</span> Instant PDF generation & sharing
                </li>
              </ul>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                <Link href="https://billx.vmonehub.com" className={styles.primaryButton} target="_blank">Open BillX App ↗</Link>
                <Link href="#industry" className={styles.secondaryButton}>Learn More</Link>
              </div>
            </Reveal>


          </div>
        </div>
      </section>

      {/* Performance Metrics (Graphical) */}
      <section className={styles.statsSection}>
        <div className={styles.statsGrid}>
          <Reveal className={styles.statCard}>
            <div className={styles.statGraphic}>
               <svg viewBox="0 0 36 36" className={styles.circularChart}>
                <path className={styles.circleBg} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <path className={styles.circle} strokeDasharray="97, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <text x="18" y="20.35" className={styles.percentage}>97%</text>
              </svg>
            </div>
            <div className={styles.statLabel}>Payments Collected On-Time</div>
          </Reveal>
          <Reveal className={styles.statCard} delay={0.1}>
            <div className={styles.statGraphic}>
              <div className={styles.timerGraphic}>
                <span className={styles.timerNumber}>08</span>
                <span className={styles.timerUnit}>sec</span>
              </div>
            </div>
            <div className={styles.statLabel}>Avg. GST Invoice Time</div>
          </Reveal>
          <Reveal className={styles.statCard} delay={0.2}>
            <div className={styles.statGraphic}>
              <div className={styles.pulseGraphic}>
                <div className={styles.pulseRing} />
                <span style={{ fontSize: '1.5rem' }}>⚡</span>
              </div>
            </div>
            <div className={styles.statLabel}>1-Click GST E-Filing</div>
          </Reveal>
          <Reveal className={styles.statCard} delay={0.3}>
            <div className={styles.statGraphic}>
               <div className={styles.lineChartMini}>
                  <div style={{ height: '30%', width: '15%' }} />
                  <div style={{ height: '50%', width: '15%' }} />
                  <div style={{ height: '40%', width: '15%' }} />
                  <div style={{ height: '80%', width: '15%' }} />
                  <div style={{ height: '100%', width: '15%', background: 'var(--brand)' }} />
               </div>
            </div>
            <div className={styles.statLabel}>Revenue Growth Velocity</div>
          </Reveal>
        </div>
      </section>

      <main className="page-shell page-main">
        {/* Ecosystem Bento */}
        <section id="ecosystem" className={styles.sectionCard}>
          <div className={styles.sectionHead}>
            <Reveal style={{ textAlign: 'center', margin: '0 auto' }}>
              <h2 id="products-heading">The Full Enterprise Suite</h2>
              <p>Specialized tools designed to work in perfect harmony across your entire organization.</p>
            </Reveal>
          </div>

          <div className={styles.ecosystemGrid}>
            <Reveal className={styles.ecosystemCard} delay={0.1}>
              <h3>VmBillX</h3>
              <p>Advanced billing with 8-second GST invoicing, automated reminders, and seamless e-way bill integration.</p>
              <a href="https://billx.vmonehub.com" className={styles.inlineCta} target="_blank" rel="noopener noreferrer">Explore BillX →</a>
            </Reveal>

            <Reveal className={styles.ecosystemCard} delay={0.2}>
              <h3>VmTaskX</h3>
              <p>Coordinate teams with intelligent Kanban boards, automated recurring tasks, and real-time workload tracking.</p>
              <a href="https://taskx.vmonehub.com" className={styles.inlineCta} target="_blank" rel="noopener noreferrer">Explore TaskX →</a>
            </Reveal>

            <Reveal className={styles.ecosystemCard} delay={0.3}>
              <h3>VmERPX</h3>
              <p>Unified enterprise resources. Manage multi-godown inventory, supplier ledgers, and complex resource planning.</p>
              <a href="https://erpx.vmonehub.com" className={styles.inlineCta} target="_blank" rel="noopener noreferrer">Explore ERPX →</a>
            </Reveal>

            <Reveal className={styles.ecosystemCard} delay={0.4} style={{ background: 'var(--slate-900)', color: 'white' }}>
              <div className={styles.ecosystemIcon} style={{ background: 'rgba(255,255,255,0.1)', color: 'white' }}>➕</div>
              <h3>Specialized Modules</h3>
              <p style={{ color: 'var(--slate-400)' }}>Tailored solutions for every industry. VmFleetX, VmInvoX, and VmHRX are coming soon.</p>
              <div style={{ marginTop: 'auto', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className={styles.tag}>VmFleetX (Coming Soon)</span>
                <span className={styles.tag}>VmInvoX (Coming Soon)</span>
                <span className={styles.tag}>VmHRX (Coming Soon)</span>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Industry Solutions */}
        <section id="industry" className={styles.sectionCard} style={{ background: 'var(--slate-900)', color: 'white', borderRadius: '4rem', padding: '6rem 4rem', margin: '0 0 6rem' }}>
          <div className={styles.sectionHead} style={{ marginBottom: '6rem', textAlign: 'center', width: '100%' }}>
            <Reveal style={{ margin: '0 auto', width: '100%' }}>
              <h2 style={{ color: 'white', textAlign: 'center' }}>Built for your Industry</h2>
              <p style={{ color: 'var(--slate-400)', textAlign: 'center', margin: '0 auto' }}>VmOneHub is optimized for specialized workflows across complex sectors.</p>
            </Reveal>
          </div>

          <div className={styles.industryGrid}>
            {[
              { name: 'Retail & Wholesale', icon: '🏪', desc: 'Point-of-sale, barcode support, and omnichannel inventory.' },
              { name: 'Manufacturing', icon: '🏭', desc: 'Raw material tracking, production stages, and labor management.' },
              { name: 'Logistics & Fleet', icon: '🚛', desc: 'Vehicle maintenance, route optimization, and driver settlements.' },
              { name: 'Medical & Pharmacy', icon: '💊', desc: 'Expiry alerts, batch management, and generic name search.' },
              { name: 'Restaurants & Cafes', icon: '🍽️', desc: 'Table management, KOT system, and automated recipe costing.' },
              { name: 'Construction', icon: '🏗️', desc: 'Site-wise accounting, contractor billing, and material requisition.' }
            ].map((ind, idx) => (
              <Reveal key={ind.name} className={styles.industryCard} delay={idx * 0.05}>
                <div className={styles.industryIcon}>{ind.icon}</div>
                <div className={styles.industryInfo}>
                  <h4>{ind.name}</h4>
                  <p>{ind.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Why VMOneHub? Section */}
        <section className={styles.sectionCard}>
          <div className={styles.sectionHead}>
            <Reveal style={{ textAlign: 'center', margin: '0 auto' }}>
              <span className={styles.showcaseBadge} style={{ marginBottom: '1rem' }}>Built Different</span>
              <h2>Why VMOneHub?</h2>
              <p>One platform. Every business tool. Purpose-built for performance.</p>
            </Reveal>
          </div>

          <div className={styles.principlesGrid}>
            {[
              { title: "Built for Bharat", icon: "🇮🇳", desc: "Every product is designed from the ground up for Indian businesses — GST compliance, local language support, and workflows that match how India actually works." },
              { title: "Speed Obsessed", icon: "⚡", desc: "We believe great software should feel instant. From sub-second invoice generation to real-time inventory updates, speed is a feature, not an afterthought." },
              { title: "Security First", icon: "🔒", desc: "Enterprise-grade data encryption, role-based permissions, and isolated tenant environments — your business data is always protected and completely yours." },
              { title: "Simplicity at Core", icon: "🎯", desc: "We strip away complexity. Our interfaces are clean, our APIs are predictable, and our onboarding takes minutes — not days." },
              { title: "Mobile Native", icon: "📱", desc: "Indian business owners work on the go. Every VM product ships with a mobile companion — same data, same controls, optimised for touch." },
              { title: "Partner Ecosystem", icon: "🤝", desc: "We partner with CAs, resellers, and business consultants to extend our reach. Your trusted advisor can manage your VMOneHub account on your behalf." }
            ].map((principle, idx) => (
              <Reveal key={idx} className={styles.principleCard} delay={idx * 0.1}>
                <div className={styles.principleIcon}>{principle.icon}</div>
                <h3>{principle.title}</h3>
                <p>{principle.desc}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Our Story / Mission Section */}
        <section className={styles.sectionCard} style={{ background: 'var(--slate-900)', color: 'white', borderRadius: '2rem', padding: '6rem 4rem' }}>
          <div className={styles.missionContent}>
            <Reveal style={{ textAlign: 'center', maxWidth: '900px', margin: '0 auto' }}>
              <span className={styles.showcaseBadge} style={{ background: 'rgba(255,255,255,1)', color: 'var(--slate-900)', marginBottom: '1rem' }}>Our Mission</span>
              <h2 style={{ color: 'white', fontSize: '3rem', marginBottom: '1.5rem' }}>Making powerful business software accessible to every Indian SMB</h2>
              <div className={styles.missionText} style={{ textAlign: 'center', color: 'var(--slate-400)', fontSize: '1.15rem', lineHeight: '1.8' }}>
                <p style={{ marginBottom: '1.5rem' }}>
                  Millions of Indian businesses still run on spreadsheets, manual ledgers, and disconnected tools. We believe every business — from a street-side shop to a multi-city enterprise — deserves the same technology edge.
                </p>
                <p>
                  VMOneHub brings together best-in-class billing, fleet tracking, HR, CRM, and more — all connected through a single identity and tenant model. No juggling multiple vendors or logins. Just tools that work, together.
                </p>
              </div>
            </Reveal>

            <div style={{ marginTop: '5rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '4rem' }}>
              <div className={styles.sectionHead}>
                <h3 style={{ color: 'white', fontSize: '1.5rem', fontWeight: '500' }}>Indian SMBs lack integrated business software</h3>
              </div>
              <div className={styles.missionStatsGrid}>
                <div className={styles.missionStat}>
                  <h4>85%</h4>
                  <p>On-time payments with automated invoice reminders</p>
                </div>
                <div className={styles.missionStat}>
                  <h4>97%</h4>
                  <p>Average system uptime across all VM modules</p>
                </div>
                <div className={styles.missionStat}>
                  <h4>8s</h4>
                  <p>Average time to generate a GST invoice in VM BillX</p>
                </div>
                <div className={styles.missionStat}>
                  <h4>2.8×</h4>
                  <p>Faster stock rotation with real-time inventory</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section className={styles.sectionCard}>
          <div className={styles.sectionHead}>
            <Reveal style={{ textAlign: 'center', margin: '0 auto' }}>
              <h2>How It Works</h2>
              <p>One Platform. Many Products. Simple onboarding.</p>
            </Reveal>
          </div>

          <div className={styles.principlesGrid}>
            {[
              { step: "01", title: "Root Domain Discovery", desc: "Visit vmonehub.com to explore every product in the ecosystem and understand what each one does." },
              { step: "02", title: "Single Sign-On", desc: "Create one VM account. Use it to access every product — VM BillX, VM FleetX, VM HrX — with the same login." },
              { step: "03", title: "Subdomain Product Access", desc: "Each product lives on its own clean subdomain (e.g. billx.vmonehub.com) for isolated, fast performance." }
            ].map((item, idx) => (
              <Reveal key={idx} className={styles.principleCard} delay={idx * 0.1}>
                <div style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--brand)' }}>{item.step}</div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Our Journey Section */}
        <section className={styles.sectionCard}>
          <div className={styles.sectionHead}>
            <Reveal style={{ textAlign: 'center', margin: '0 auto' }}>
              <h2>Our Journey</h2>
              <p>Building the future of Indian business software in the open.</p>
            </Reveal>
          </div>

          <div className={styles.timeline}>
            {[
              { year: "2024", title: "The Vision", desc: "VMOneHub was conceived to build a unified SaaS ecosystem for Indian SMBs that rivals global platforms like Zoho." },
              { year: "2025", title: "Architecture Built", desc: "Multi-tenant infrastructure: SSO, subdomain isolation, role-based access, and mobile-first API architecture." },
              { year: "2026", title: "VM BillX Goes Live", desc: "Our flagship GST billing product launched publicly — helping thousands of Indian businesses invoice faster." },
              { year: "Next", title: "Ecosystem Expansion", desc: "Fleet management, task automation, HR payroll, and CRM — all on the same identity backbone." }
            ].map((item, idx) => (
              <Reveal key={idx} className={styles.timelineItem} delay={idx * 0.1}>
                <div className={styles.timelineYear}>{item.year}</div>
                <div className={styles.timelineContent}>
                  <h4>{item.title}</h4>
                  <p style={{ color: 'var(--slate-600)' }}>{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Final CTA / Contact Form */}
        <section id="book-demo" className={styles.sectionCard} style={{ scrollMarginTop: '100px' }}>
          <Reveal className={styles.contactPanel}>
            <div className={styles.contactContent}>
              <h2 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>Talk to Sales or Book a Demo</h2>
              <p style={{ color: 'var(--slate-500)', fontSize: '1.1rem', marginBottom: '2rem' }}>
                Fill in your details and our team will reach you within 24 hours, or
                {' '}<Link href="/book-demo" style={{ color: 'var(--brand-deep)', fontWeight: 700 }}>book a full demo</Link> for a personalised walkthrough.
              </p>

              {ctaState === 'SUCCESS' ? (
                <div style={{ textAlign: 'center', padding: '2rem', background: 'var(--brand-muted)', borderRadius: '1rem' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>✅</div>
                  <p style={{ fontWeight: 700, color: 'var(--brand-deep)', fontSize: '1.1rem' }}>{ctaMsg}</p>
                </div>
              ) : (
                <form className={styles.demoForm} onSubmit={onCtaSubmit} noValidate>
                  <div className={styles.formGrid}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <input
                        type="text"
                        placeholder="Full Name *"
                        value={ctaForm.name}
                        onChange={(e) => { setCtaForm(p => ({ ...p, name: e.target.value })); setCtaErrors(p => ({ ...p, name: '' })); }}
                        className={styles.inputField}
                        style={ctaErrors.name ? { borderColor: '#ef4444' } : {}}
                      />
                      {ctaErrors.name && <span style={{ color: '#ef4444', fontSize: '0.78rem' }}>{ctaErrors.name}</span>}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <input
                        type="email"
                        placeholder="Work Email *"
                        value={ctaForm.email}
                        onChange={(e) => { setCtaForm(p => ({ ...p, email: e.target.value })); setCtaErrors(p => ({ ...p, email: '' })); }}
                        className={styles.inputField}
                        style={ctaErrors.email ? { borderColor: '#ef4444' } : {}}
                      />
                      {ctaErrors.email && <span style={{ color: '#ef4444', fontSize: '0.78rem' }}>{ctaErrors.email}</span>}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <input
                        type="tel"
                        placeholder="Phone Number (10 digits) *"
                        maxLength={10}
                        value={ctaForm.phone}
                        onChange={(e) => { setCtaForm(p => ({ ...p, phone: e.target.value.replace(/\D/g, '') })); setCtaErrors(p => ({ ...p, phone: '' })); }}
                        className={styles.inputField}
                        style={ctaErrors.phone ? { borderColor: '#ef4444' } : {}}
                      />
                      {ctaErrors.phone && <span style={{ color: '#ef4444', fontSize: '0.78rem' }}>{ctaErrors.phone}</span>}
                    </div>
                    <select
                      className={styles.inputField}
                      value={ctaForm.module}
                      onChange={(e) => setCtaForm(p => ({ ...p, module: e.target.value }))}
                    >
                      <option value="">Module of Interest</option>
                      <option>VM BillX (Live)</option>
                      <option>VM TaskX (Waitlist)</option>
                      <option>VM FleetX (Waitlist)</option>
                      <option>VM ERPX (Waitlist)</option>
                      <option>VM HRX (Waitlist)</option>
                      <option>Partner Onboarding</option>
                    </select>
                  </div>
                  {ctaState === 'ERROR' && (
                    <p style={{ color: '#ef4444', fontSize: '0.85rem', margin: '0.75rem 0' }}>{ctaMsg}</p>
                  )}
                  <button
                    type="submit"
                    className={styles.primaryButton}
                    style={{ width: '100%', marginTop: '1.5rem' }}
                    disabled={ctaState === 'SUBMITTING'}
                  >
                    {ctaState === 'SUBMITTING' ? 'Sending...' : 'Book Demo / Join Waitlist'}
                  </button>
                </form>
              )}

              <div className={styles.contactInfo}>
                <div className={styles.infoItem}>
                  <span>📧</span> {siteConfig.email.info}
                </div>
                <div className={styles.infoItem}>
                  <span>📍</span> {siteConfig.location}
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <a href={siteConfig.whatsapp.url} className={styles.whatsappFab} target="_blank" rel="noreferrer">
        <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      </a>
    </div>
  );
}
