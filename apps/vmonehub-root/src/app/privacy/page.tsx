import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'VMOneHub privacy policy for website visitors, waitlist submissions, and platform inquiries.',
};

export default function PrivacyPage() {
  return (
    <section className="section-block legal-block">
      <h1>Privacy Policy</h1>
      <p>
        VMOneHub collects minimal personal information for product inquiries, waitlist registration, and
        support contact. Data is processed for communication, onboarding, and service improvement.
      </p>
      <p>
        We do not sell personal data. Data access is restricted to authorized teams for sales,
        operations, and support purposes.
      </p>
      <p>
        For data requests, contact <a href="mailto:privacy@vmonehub.com">privacy@vmonehub.com</a>.
      </p>
    </section>
  );
}
