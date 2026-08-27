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
    <div className="space-y-16 pb-24">
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            SERVICE PROTOCOL
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            Terms of <span className="text-[var(--brand)] font-black">Engagement.</span>
          </h1>
          <p className="mt-8 max-w-3xl text-2xl text-white/50 font-medium leading-relaxed italic">
            This is a concise summary of the VM TaskX operational agreement. Formal contractual language is provided in dedicated customer mission files.
          </p>
        </div>
      </section>

      <section className="space-y-8">
        {TERMS_SECTIONS.map((section) => (
          <article
            key={section.title}
            className="rounded-[2.5rem] border border-white/10 bg-black/60 p-10 hover:border-[var(--brand)]/50 transition-all shadow-2xl"
          >
            <h2 className="text-2xl font-bold text-white tracking-tighter mb-4">{section.title}</h2>
            <p className="text-lg text-white/60 font-medium leading-relaxed italic">{section.content}</p>
          </article>
        ))}
      </section>

      <section className="rounded-[4rem] border border-white/10 bg-white/[0.03] p-20 text-center relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/10 via-transparent to-[var(--brand-strong)]/5 blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-10">
          <h2 className="text-4xl font-bold text-white tracking-tighter sm:text-6xl">Questions about engagement?</h2>
          <p className="mx-auto max-w-2xl text-xl text-white/40 font-medium leading-relaxed italic">
            Our squad is ready to share mission architecture templates and answer commercial contract questions.
          </p>
          <Link
            href="/contact"
            className="rounded-[2.5rem] border border-[var(--brand)]/40 bg-[var(--brand)]/10 px-12 py-6 text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)] hover:bg-[var(--brand)] hover:text-white shadow-[0_40px_80px_rgba(13,159,127,0.3)] transition-all"
          >
            Secure Contact
          </Link>
        </div>
      </section>
    </div>
  );
}
