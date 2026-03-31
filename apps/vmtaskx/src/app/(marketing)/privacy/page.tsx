import Link from 'next/link';

const PRIVACY_SECTIONS = [
  {
    title: 'Data Collection',
    content:
      'VM TaskX collects account, usage, and operational metadata required to deliver platform functionality, security, and support.',
  },
  {
    title: 'Data Usage',
    content:
      'Collected data is used for authentication, tenant isolation, analytics, service reliability, and customer support resolution.',
  },
  {
    title: 'Data Protection',
    content:
      'We enforce encryption in transit and at rest, role-based access controls, audit logs, and infrastructure hardening policies.',
  },
  {
    title: 'Data Sharing',
    content:
      'Customer data is never sold. Limited processors are used strictly for infrastructure and service delivery with contractual safeguards.',
  },
  {
    title: 'Retention and Deletion',
    content:
      'Retention follows contractual and regulatory requirements. Customers may request deletion based on account lifecycle and policy terms.',
  },
];

export default function PrivacyPage() {
  return (
    <div className="space-y-10 pb-8">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          Privacy Policy
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          Your data, protected by design
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          This summary explains how VM TaskX processes and protects customer data.
          It is intended as a concise product policy overview.
        </p>
      </section>

      <section className="space-y-4">
        {PRIVACY_SECTIONS.map((section) => (
          <article
            key={section.title}
            className="rounded-2xl border border-white/15 bg-slate-900/35 p-5"
          >
            <h2 className="text-xl font-semibold text-white">{section.title}</h2>
            <p className="mt-2 text-slate-300">{section.content}</p>
          </article>
        ))}
      </section>

      <section className="rounded-3xl border border-white/20 p-8 text-center">
        <h2 className="text-3xl font-semibold text-white">Need full legal documentation?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          Contact our team for DPA, security review responses, and compliance details.
        </p>
        <Link
          href="/contact"
          className="mt-6 inline-flex rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
        >
          Contact Legal & Security
        </Link>
      </section>
    </div>
  );
}
