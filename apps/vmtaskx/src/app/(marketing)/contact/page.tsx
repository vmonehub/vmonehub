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
    <div className="space-y-10 pb-8">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          Contact
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          Get in touch with the VM TaskX team
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          We are here to help you design, launch, and scale your work
          management operating model.
        </p>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {CONTACT_CHANNELS.map((item) => (
          <article
            key={item.title}
            className="rounded-2xl border border-white/15 bg-slate-900/35 p-5"
          >
            <h2 className="text-xl font-semibold text-white">{item.title}</h2>
            <p className="mt-3 text-cyan-200">{item.value}</p>
            <p className="mt-2 text-sm text-slate-300">{item.detail}</p>
          </article>
        ))}
      </section>

      <section className="rounded-3xl border border-white/20 p-8 text-center">
        <h2 className="text-3xl font-semibold text-white">Ready to start with VM TaskX?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          Create your workspace and invite your team in minutes.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/?auth=signup"
            className="hero-btn-glow rounded-2xl border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-6 py-3 font-semibold text-white"
          >
            Start Free Trial
          </Link>
          <Link
            href="/pricing"
            className="rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
          >
            View Pricing
          </Link>
        </div>
      </section>
    </div>
  );
}
