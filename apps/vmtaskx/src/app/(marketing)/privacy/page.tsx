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
    <div className="space-y-16 pb-24">
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            GOVERNANCE PROTOCOL
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            Security <span className="text-[var(--brand)] font-black">by design.</span>
          </h1>
          <p className="mt-8 max-w-3xl text-2xl text-white/50 font-medium leading-relaxed italic">
            This summary explains how VM TaskX orchestrates and protects customer data within our immutable infrastructure.
          </p>
        </div>
      </section>

      <section className="space-y-8">
        {PRIVACY_SECTIONS.map((section) => (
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
          <h2 className="text-4xl font-bold text-white tracking-tighter sm:text-6xl">Full documentation required?</h2>
          <p className="mx-auto max-w-2xl text-xl text-white/40 font-medium leading-relaxed italic">
            Contact our security squad for DPA, SOC-2 reports, and architecture reviews.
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
