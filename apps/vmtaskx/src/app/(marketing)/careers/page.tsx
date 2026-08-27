import Link from 'next/link';

const OPEN_ROLES = [
  {
    title: 'Senior Frontend Engineer',
    location: 'Remote / Hybrid',
    detail: 'Build immersive product experiences across VM TaskX surfaces.',
  },
  {
    title: 'Platform Backend Engineer',
    location: 'Remote / Hybrid',
    detail: 'Scale multi-tenant workflow APIs and reliability systems.',
  },
  {
    title: 'Product Designer',
    location: 'Remote / Hybrid',
    detail: 'Design high-clarity interaction systems for complex work execution.',
  },
];

export default function CareersPage() {
  return (
    <div className="space-y-20 pb-24 md:space-y-32">
      {/* Header Context */}
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            MISSION TALENT
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            Build the <span className="text-[var(--brand)] font-black">future</span><br/>of work execution.
          </h1>
          <p className="mt-8 max-w-3xl text-2xl text-white/50 font-medium leading-relaxed italic">
            Join a squad focused on product craftsmanship, platform rigor, and meaningful mission impact for the world's most complex organizations.
          </p>
        </div>
      </section>

      {/* Roles Grid */}
      <section className="grid gap-8">
        {OPEN_ROLES.map((role) => (
          <article
            key={role.title}
            className="rounded-[3rem] border border-white/10 bg-black/60 p-12 hover:border-[var(--brand)]/50 transition-all group shadow-2xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--brand)]/5 blur-[80px] opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
              <div className="space-y-1">
                <h2 className="text-3xl font-bold text-white tracking-tighter group-hover:text-[var(--brand)] transition-colors">{role.title}</h2>
                <p className="text-lg text-white/40 font-medium italic">{role.detail}</p>
              </div>
              <div className="flex items-center gap-6">
                <span className="rounded-full border border-[var(--brand)]/30 bg-[var(--brand)]/10 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-[var(--brand)] shadow-2xl">
                  {role.location}
                </span>
                <Link
                  href="/contact"
                  className="rounded-2xl border border-white/10 bg-white/5 px-8 py-3 text-[10px] font-black uppercase tracking-widest text-white/60 hover:bg-white/10 hover:text-white transition-all shadow-xl"
                >
                  Initiate Application
                </Link>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* CTA Section */}
      <section className="rounded-[4rem] border border-white/10 bg-white/[0.03] p-20 text-center relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/10 via-transparent to-[var(--brand-strong)]/5 blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-10">
          <h2 className="text-5xl font-bold text-white tracking-tighter sm:text-7xl">Ready for the mission?</h2>
          <p className="mx-auto max-w-2xl text-2xl text-white/40 font-medium leading-relaxed italic">
            Send your profile and operational interest. We will synchronize with you for the next deployment steps.
          </p>
          <div className="flex flex-wrap justify-center gap-10">
             <Link
                href="/contact"
                className="px-16 py-8 rounded-[3rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-[0.4em] shadow-[0_50px_120px_rgba(13,159,127,0.6)] hover:scale-105 active:scale-95 transition-all text-center"
              >
                Apply Now
              </Link>
              <Link
                href="/about"
                className="px-16 py-8 rounded-[3rem] bg-white/10 border border-white/20 text-white/80 text-sm font-black uppercase tracking-[0.4em] hover:text-white hover:bg-white/20 transition-all text-center"
              >
                Learn About Us
              </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
