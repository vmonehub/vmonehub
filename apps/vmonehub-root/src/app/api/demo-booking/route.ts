import { NextResponse } from 'next/server';

type DemoBookingPayload = {
  name?: string;
  email?: string;
  company?: string;
  businessType?: string;
  preferredDate?: string;
  preferredTime?: string;
  source?: string;
  website?: string;
};

const demoBookingApiUrl =
  process.env.DEMO_BOOKING_API_URL || 'https://www.vmonehub.com/public/demo-booking';
const demoBookingApiKey = process.env.DEMO_BOOKING_API_KEY || '';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedBusinessTypes = new Set(['startup', 'sme', 'enterprise']);
const allowedTimes = new Set(['10:00', '12:00', '13:00', '15:00', '16:00', '17:00']);

function normalizeDate(input: string) {
  const trimmed = input.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export async function POST(request: Request) {
  let payload: DemoBookingPayload;

  try {
    payload = (await request.json()) as DemoBookingPayload;
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid request payload.' },
      { status: 400 },
    );
  }

  const name = (payload.name || '').trim();
  const email = (payload.email || '').trim().toLowerCase();
  const company = (payload.company || '').trim();
  const businessType = (payload.businessType || '').trim().toLowerCase();
  const preferredDate = normalizeDate(payload.preferredDate || '');
  const preferredTime = (payload.preferredTime || '').trim();
  const source = (payload.source || 'homepage').trim();
  const honeypot = (payload.website || '').trim();

  if (honeypot.length > 0) {
    return NextResponse.json({ ok: true, message: 'Request accepted.' }, { status: 200 });
  }

  if (!name || !email || !preferredDate || !preferredTime) {
    return NextResponse.json(
      { ok: false, message: 'Name, email, date, and time are required.' },
      { status: 422 },
    );
  }

  if (!emailRegex.test(email)) {
    return NextResponse.json(
      { ok: false, message: 'Please enter a valid email address.' },
      { status: 422 },
    );
  }

  if (businessType && !allowedBusinessTypes.has(businessType)) {
    return NextResponse.json(
      { ok: false, message: 'Invalid business type.' },
      { status: 422 },
    );
  }

  if (!allowedTimes.has(preferredTime)) {
    return NextResponse.json(
      { ok: false, message: 'Invalid preferred time.' },
      { status: 422 },
    );
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (demoBookingApiKey.trim()) {
    headers['x-demo-booking-key'] = demoBookingApiKey.trim();
  }

  try {
    const upstreamResponse = await fetch(demoBookingApiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name,
        email,
        company,
        businessType: businessType || undefined,
        preferredDate,
        preferredTime,
        sourceApp: 'vmonehub-root',
        sourcePath: source,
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
          message: upstreamBody.message || 'Demo booking service is temporarily unavailable.',
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      leadId: upstreamBody.leadId,
      message: upstreamBody.message || 'Demo request submitted successfully.',
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Demo booking service is temporarily unavailable.' },
      { status: 503 },
    );
  }
}
