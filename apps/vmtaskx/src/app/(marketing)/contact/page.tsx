import Link from 'next/link';

const CONTACT_CHANNELS = [
  {
    title: 'Sales Inquiries',
    value: 'sales@vmtaskx.com',
    detail: 'Plan selection, enterprise proposals, and product walkthroughs',
  },
  {
    title: 'Support',
    value: 'support@vmtaskx.com',
    detail: 'Technical issues, onboarding help, and account assistance',
  },
  {
    title: 'Partnerships',
    value: 'partners@vmtaskx.com',
    detail: 'Technology, channel, and implementation collaborations',
  },
];

export default function ContactPage() {
  return (
    <div className="space-y-20 pb-24 md:space-y-32">
      {/* Header Context */}
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            COMMUNICATION PORTAL
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            Secure <span className="text-[var(--brand)] font-black">mission</span> support.
          </h1>
          <p className="mt-8 max-w-3xl text-2xl text-white/50 font-medium leading-relaxed italic">
            We are here to help you architect, launch, and scale your custom work management operating model with absolute precision.
          </p>
        </div>
      </section>

      {/* Contact Channels */}
      <section className="grid gap-10 lg:grid-cols-3">
        {CONTACT_CHANNELS.map((item) => (
          <article
            key={item.title}
            className="rounded-[3rem] border border-white/10 bg-black/60 p-10 hover:border-[var(--brand)]/50 transition-all group shadow-2xl"
          >
            <h2 className="text-[11px] font-black uppercase tracking-[0.4em] text-white/30 font-bold mb-8 group-hover:text-[var(--brand)] transition-colors">
              {item.title}
            </h2>
            <p className="text-2xl font-bold text-white tracking-tighter mb-4 underline cursor-pointer hover:text-[var(--brand)] transition-colors">
              {item.value}
            </p>
            <p className="text-lg text-white/50 font-medium leading-relaxed italic border-t border-white/5 pt-8 mt-8">
              {item.detail}
            </p>
          </article>
        ))}
      </section>

      {/* CTA Section */}
      <section className="rounded-[4rem] border border-white/10 bg-white/[0.03] p-20 text-center relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/10 via-transparent to-[var(--brand-strong)]/5 blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-10">
          <h2 className="text-5xl font-bold text-white tracking-tighter sm:text-7xl">Initiate your workspace.</h2>
          <p className="mx-auto max-w-2xl text-2xl text-white/40 font-medium leading-relaxed italic">
            Join the squads scaling their operational velocity with VM TaskX.
          </p>
          <div className="flex flex-wrap justify-center gap-10">
             <Link
                href="/?auth=signup"
                className="px-16 py-8 rounded-[3rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-[0.4em] shadow-[0_50px_120px_rgba(13,159,127,0.6)] hover:scale-105 active:scale-95 transition-all text-center"
              >
                Start Free Trial
              </Link>
              <Link
                href="/pricing"
                className="px-16 py-8 rounded-[3rem] bg-white/10 border border-white/20 text-white/80 text-sm font-black uppercase tracking-[0.4em] hover:text-white hover:bg-white/20 transition-all text-center"
              >
                View Plans
              </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
