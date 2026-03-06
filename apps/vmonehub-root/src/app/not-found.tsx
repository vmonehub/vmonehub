import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <section className="section-block legal-block">
      <h1>Page Not Found</h1>
      <p>The page you requested does not exist. Continue from the VMOneHub root pages.</p>
      <Link href="/" className="btn btn-primary">
        Go to Home
      </Link>
    </section>
  );
}
