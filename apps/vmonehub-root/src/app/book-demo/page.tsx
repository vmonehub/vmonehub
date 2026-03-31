'use client';

import React, { useState, FormEvent } from 'react';
import Link from 'next/link';
import styles from './BookDemo.module.css';
import { siteConfig } from '@/lib/config';

type FormState = 'IDLE' | 'SUBMITTING' | 'SUCCESS' | 'ERROR';

const MODULES = [
  'VM BillX – GST Billing & Invoicing',
  'VM TaskX – Task & Project Management',
  'VM FleetX – Fleet & Vehicle Management',
  'VM ERPX – Enterprise Resource Planning',
  'VM HRX – HR & Payroll',
  'Full Suite – All Modules',
  'Other / Not Sure Yet',
];

export default function BookDemoPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    module: '',
    message: '',
    website: '', // honeypot
  });
  const [state, setState] = useState<FormState>('IDLE');
  const [statusMsg, setStatusMsg] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Name is required.';
    if (!form.email.trim()) {
      errs.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!form.phone.trim()) {
      errs.phone = 'Phone is required.';
    } else if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
      errs.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    return errs;
  }

  function handleChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setState('SUBMITTING');
    setStatusMsg('');

    try {
      const res = await fetch('/api/contact-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !body.ok) throw new Error(body.message || 'Submission failed.');

      setState('SUCCESS');
      setStatusMsg(body.message || 'Demo request sent! We will contact you within 24 hours.');
      setForm({ name: '', email: '', phone: '', company: '', module: '', message: '', website: '' });
    } catch (err) {
      setState('ERROR');
      setStatusMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
  }

  return (
    <div className={styles.page}>
      {/* Hero */}
      <section className={styles.hero}>
        <div className={styles.heroBadge}>
          <span className={styles.heroDot} />
          Free · No Commitment
        </div>
        <h1 className={styles.heroTitle}>
          Book a <span className={styles.gradient}>Live Demo</span>
        </h1>
        <p className={styles.heroSubtitle}>
          See VMOneHub in action. Our team will walk you through the platform and answer every question — live, personalised, and free.
        </p>

        <div className={styles.trustRow}>
          <div className={styles.trustItem}><span>⚡</span>Response within 24 hrs</div>
          <div className={styles.trustItem}><span>🎯</span>Tailored to your business</div>
          <div className={styles.trustItem}><span>🔒</span>No credit card needed</div>
        </div>
      </section>

      {/* Main content */}
      <section className={styles.body}>
        <div className={styles.grid}>
          {/* Left — form */}
          <div className={styles.formCard}>
            {state === 'SUCCESS' ? (
              <div className={styles.successState}>
                <div className={styles.successIcon}>✅</div>
                <h2>Request Received!</h2>
                <p>{statusMsg}</p>
                <button className={styles.btnPrimary} onClick={() => setState('IDLE')}>
                  Submit Another
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate>
                {/* Honeypot */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website}
                  onChange={(e) => handleChange('website', e.target.value)}
                  style={{ display: 'none' }}
                />

                <h2 className={styles.formTitle}>Tell us about yourself</h2>
                <p className={styles.formSubtitle}>We will prepare a personalised demo based on your details.</p>

                <div className={styles.formRow}>
                  <div className={styles.field}>
                    <label htmlFor="demo-name">Full Name <span className={styles.req}>*</span></label>
                    <input
                      id="demo-name"
                      type="text"
                      placeholder="Rajesh Kumar"
                      value={form.name}
                      onChange={(e) => handleChange('name', e.target.value)}
                      className={errors.name ? styles.inputError : ''}
                    />
                    {errors.name && <span className={styles.errorMsg}>{errors.name}</span>}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="demo-company">Company Name</label>
                    <input
                      id="demo-company"
                      type="text"
                      placeholder="ABC Enterprises Pvt. Ltd."
                      value={form.company}
                      onChange={(e) => handleChange('company', e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.formRow}>
                  <div className={styles.field}>
                    <label htmlFor="demo-email">Work Email <span className={styles.req}>*</span></label>
                    <input
                      id="demo-email"
                      type="email"
                      placeholder="rajesh@company.com"
                      value={form.email}
                      onChange={(e) => handleChange('email', e.target.value)}
                      className={errors.email ? styles.inputError : ''}
                    />
                    {errors.email && <span className={styles.errorMsg}>{errors.email}</span>}
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="demo-phone">Phone Number <span className={styles.req}>*</span></label>
                    <div className={styles.phoneWrap}>
                      <span className={styles.phonePrefix}>+91</span>
                      <input
                        id="demo-phone"
                        type="tel"
                        placeholder="9876543210"
                        maxLength={10}
                        value={form.phone}
                        onChange={(e) => handleChange('phone', e.target.value.replace(/\D/g, ''))}
                        className={errors.phone ? styles.inputError : ''}
                      />
                    </div>
                    {errors.phone && <span className={styles.errorMsg}>{errors.phone}</span>}
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="demo-module">Module of Interest</label>
                  <select
                    id="demo-module"
                    value={form.module}
                    onChange={(e) => handleChange('module', e.target.value)}
                  >
                    <option value="">Select a module...</option>
                    {MODULES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label htmlFor="demo-message">What would you like to see? (Optional)</label>
                  <textarea
                    id="demo-message"
                    rows={4}
                    placeholder="e.g. GST invoicing workflow, multi-branch setup, inventory tracking..."
                    value={form.message}
                    onChange={(e) => handleChange('message', e.target.value)}
                  />
                </div>

                {state === 'ERROR' && (
                  <div className={styles.alertError}>{statusMsg}</div>
                )}

                <button
                  type="submit"
                  className={styles.btnPrimary}
                  disabled={state === 'SUBMITTING'}
                >
                  {state === 'SUBMITTING' ? (
                    <><span className={styles.spinner} /> Sending Request...</>
                  ) : (
                    '🎯 Book My Free Demo'
                  )}
                </button>

                <p className={styles.formNote}>
                  By submitting, you agree to be contacted by our team. No spam, ever.
                </p>
              </form>
            )}
          </div>

          {/* Right — info */}
          <div className={styles.infoPanel}>
            <div className={styles.infoCard}>
              <h3>What to expect</h3>
              <ul className={styles.expectList}>
                {[
                  { icon: '📞', text: 'A call from our team within 24 hours' },
                  { icon: '🖥️', text: 'Live walkthrough of the product' },
                  { icon: '❓', text: 'Q&A tailored to your business needs' },
                  { icon: '📋', text: 'Custom onboarding plan if you like it' },
                ].map((item) => (
                  <li key={item.text}>
                    <span>{item.icon}</span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={styles.infoCard}>
              <h3>Contact us directly</h3>
              <div className={styles.contactList}>
                <a href={`mailto:${siteConfig.email.sales}`} className={styles.contactItem}>
                  <span>📧</span>
                  <div>
                    <div className={styles.contactLabel}>Email</div>
                    <div className={styles.contactValue}>{siteConfig.email.sales}</div>
                  </div>
                </a>
                <a href={siteConfig.whatsapp.url} target="_blank" rel="noreferrer" className={styles.contactItem}>
                  <span>💬</span>
                  <div>
                    <div className={styles.contactLabel}>WhatsApp</div>
                    <div className={styles.contactValue}>{siteConfig.whatsapp.display}</div>
                  </div>
                </a>
                <div className={styles.contactItem}>
                  <span>📍</span>
                  <div>
                    <div className={styles.contactLabel}>Location</div>
                    <div className={styles.contactValue}>{siteConfig.location}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.statsRow}>
              {[
                { val: '8s', label: 'GST Invoice' },
                { val: '97%', label: 'Uptime' },
                { val: '14+', label: 'Modules' },
              ].map((s) => (
                <div key={s.label} className={styles.statChip}>
                  <strong>{s.val}</strong>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Back link */}
      <div className={styles.backRow}>
        <Link href="/" className={styles.backLink}>← Back to Home</Link>
      </div>
    </div>
  );
}
