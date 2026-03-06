import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'VMOneHub website and product suite terms of service.',
};

export default function TermsPage() {
  return (
    <section className="section-block legal-block">
      <h1>Terms of Service</h1>
      <p>
        Access to VMOneHub products is subject to product-specific agreements, subscription plans,
        and acceptable use requirements.
      </p>
      <p>
        Users must maintain account security, provide accurate registration details, and comply with
        legal obligations for their jurisdiction.
      </p>
      <p>
        For legal queries, contact <a href="mailto:legal@vmonehub.com">legal@vmonehub.com</a>.
      </p>
    </section>
  );
}
