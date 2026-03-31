import Link from 'next/link';

const TERMS_SECTIONS = [
  {
    title: 'Service Scope',
    content:
      'VM TaskX provides multi-tenant work management capabilities including task orchestration, collaboration, analytics, and automation.',
  },
  {
    title: 'Account Responsibility',
    content:
      'Customers are responsible for credential security, access governance, and lawful use of the platform by authorized users.',
  },
  {
    title: 'Availability and Support',
    content:
      'Platform availability targets, support channels, and response commitments are governed by the selected plan and applicable SLA.',
  },
  {
    title: 'Acceptable Use',
    content:
      'Usage that violates law, disrupts service integrity, or compromises security controls is prohibited and may result in suspension.',
  },
  {
    title: 'Billing and Cancellation',
    content:
      'Billing terms, renewals, and cancellation windows follow your active subscription agreement and invoicing cycle.',
  },
  {
    title: 'Liability and Updates',
    content:
      'Service terms may evolve as the platform expands. Material updates are communicated through official customer channels.',
  },
];

export default function TermsPage() {
  return (
    <div className="space-y-10 pb-8">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          Terms of Service
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          Platform usage and service terms
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          This is a concise terms summary for VM TaskX usage. Formal contractual
          language is provided in customer agreements.
        </p>
      </section>

      <section className="space-y-4">
        {TERMS_SECTIONS.map((section) => (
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
        <h2 className="text-3xl font-semibold text-white">Questions about legal terms?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          Our team can share agreement templates and answer commercial contract questions.
        </p>
        <Link
          href="/contact"
          className="mt-6 inline-flex rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
        >
          Contact Team
        </Link>
      </section>
    </div>
  );
}
