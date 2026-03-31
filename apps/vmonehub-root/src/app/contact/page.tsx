import type { Metadata } from 'next';
import { WaitlistForm } from '@/components/WaitlistForm';
import { siteConfig } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Contact',
  description:
    'Contact VMOneHub sales and partnerships team or join the waitlist for upcoming product launches.',
};

type ContactPageProps = {
  searchParams: Promise<{ product?: string | string[] }>;
};

export default async function ContactPage({ searchParams }: ContactPageProps) {
  const params = await searchParams;
  const productParam = params.product;
  const defaultProductKey = typeof productParam === 'string' ? productParam : undefined;

  return (
    <>
      <section className="page-intro">
        <p className="hero-eyebrow">Contact and Waitlist</p>
        <h1>Talk to Sales or Join Product Waitlist</h1>
        <p style={{ margin: '0.8rem 0 0', color: 'var(--text-muted)', fontSize: 'clamp(0.94rem, 1.5vw, 1.06rem)', lineHeight: 1.7, maxWidth: '64ch' }}>
          For planned products, use this form to register interest. For enterprise plans, include your
          company details and team size in your message after submission.
        </p>
      </section>

      <section className="section-block contact-panel">
        <article className="contact-aside">
          <h2>VMOneHub Sales Desk</h2>
          <p>
            Use waitlist for upcoming products. For live VM BillX deployments with GST invoices in 8
            seconds and partner onboarding,
            email <a href={`mailto:${siteConfig.email.sales}`}>{siteConfig.email.sales}</a>.
          </p>
        </article>

        <WaitlistForm defaultProductKey={defaultProductKey} />
      </section>
    </>
  );
}
