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
    <div className="space-y-10 pb-8">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          Careers
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          Help build the future of intelligent work execution
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          Join a team focused on product craftsmanship, platform rigor, and
          meaningful impact for modern organizations.
        </p>
      </section>

      <section className="grid gap-4">
        {OPEN_ROLES.map((role) => (
          <article
            key={role.title}
            className="rounded-2xl border border-white/15 bg-slate-900/35 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-white">{role.title}</h2>
              <span className="rounded-full border border-cyan-300/35 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-100">
                {role.location}
              </span>
            </div>
            <p className="mt-2 text-slate-300">{role.detail}</p>
          </article>
        ))}
      </section>

      <section className="rounded-3xl border border-white/20 p-8 text-center">
        <h2 className="text-3xl font-semibold text-white">Interested in joining?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          Send your profile and role interest. We will get back with next steps.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/contact"
            className="hero-btn-glow rounded-2xl border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-6 py-3 font-semibold text-white"
          >
            Apply Now
          </Link>
          <Link
            href="/about"
            className="rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
          >
            Learn About Us
          </Link>
        </div>
      </section>
    </div>
  );
}
