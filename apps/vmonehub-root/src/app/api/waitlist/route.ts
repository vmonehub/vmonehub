import { NextResponse } from 'next/server';
import { vmProducts } from '@/lib/products';

type WaitlistPayload = {
  name?: string;
  email?: string;
  company?: string;
  productKey?: string;
  website?: string;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const waitlistApiUrl =
  process.env.WAITLIST_API_URL || 'http://localhost:4000/public/waitlist';
const waitlistApiKey = process.env.WAITLIST_API_KEY || '';

export async function POST(request: Request) {
  let payload: WaitlistPayload;

  try {
    payload = (await request.json()) as WaitlistPayload;
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid request payload.' },
      { status: 400 },
    );
  }

  const name = (payload.name || '').trim();
  const email = (payload.email || '').trim().toLowerCase();
  const company = (payload.company || '').trim();
  const productKey = (payload.productKey || '').trim();
  const honeypot = (payload.website || '').trim();

  if (honeypot.length > 0) {
    return NextResponse.json({ ok: true, message: 'Request accepted.' }, { status: 200 });
  }

  if (!name || !email || !productKey) {
    return NextResponse.json(
      { ok: false, message: 'Name, email, and product are required.' },
      { status: 422 },
    );
  }

  if (!emailRegex.test(email)) {
    return NextResponse.json(
      { ok: false, message: 'Please enter a valid email address.' },
      { status: 422 },
    );
  }

  const product = vmProducts.find((item) => item.key === productKey);
  if (!product) {
    return NextResponse.json(
      { ok: false, message: 'Unknown product selection.' },
      { status: 422 },
    );
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (waitlistApiKey.trim().length > 0) {
    headers['x-waitlist-key'] = waitlistApiKey.trim();
  }

  try {
    const upstreamResponse = await fetch(waitlistApiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name,
        email,
        company,
        productKey,
        productName: product.name,
        sourceApp: 'vmonehub-root',
        sourcePath: '/contact',
        referrer: request.headers.get('referer') || undefined,
      }),
      signal: AbortSignal.timeout(5000),
    });

    const upstreamBody = (await upstreamResponse.json()) as {
      ok?: boolean;
      leadId?: string;
      message?: string;
    };

    if (!upstreamResponse.ok || upstreamBody.ok !== true) {
      return NextResponse.json(
        {
          ok: false,
          message: upstreamBody.message || 'Failed to persist waitlist request.',
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      leadId: upstreamBody.leadId,
      message: upstreamBody.message || `Thanks. You are registered for ${product.name}.`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Waitlist service is temporarily unavailable.' },
      { status: 503 },
    );
  }
}
