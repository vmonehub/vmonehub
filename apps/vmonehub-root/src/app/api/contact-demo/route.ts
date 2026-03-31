import { NextResponse } from 'next/server';
import { sendMail, TO_EMAIL } from '@/lib/mailer';

type DemoPayload = {
  name?: string;
  email?: string;
  phone?: string;
  company?: string;
  module?: string;
  message?: string;
  website?: string; // honeypot
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[6-9]\d{9}$/;

export async function POST(request: Request) {
  let payload: DemoPayload;

  try {
    payload = (await request.json()) as DemoPayload;
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid request payload.' },
      { status: 400 },
    );
  }

  const name = (payload.name || '').trim();
  const email = (payload.email || '').trim().toLowerCase();
  const phone = (payload.phone || '').trim();
  const company = (payload.company || '').trim();
  const module = (payload.module || '').trim();
  const message = (payload.message || '').trim();
  const honeypot = (payload.website || '').trim();

  // Honeypot
  if (honeypot.length > 0) {
    return NextResponse.json({ ok: true, message: 'Request accepted.' }, { status: 200 });
  }

  // Required fields
  if (!name || !email || !phone) {
    return NextResponse.json(
      { ok: false, message: 'Name, email, and phone are required.' },
      { status: 422 },
    );
  }

  if (!emailRegex.test(email)) {
    return NextResponse.json(
      { ok: false, message: 'Please enter a valid email address.' },
      { status: 422 },
    );
  }

  if (!phoneRegex.test(phone)) {
    return NextResponse.json(
      { ok: false, message: 'Please enter a valid 10-digit Indian mobile number.' },
      { status: 422 },
    );
  }

  try {
    await sendMail({
      to: TO_EMAIL,
      subject: `Demo Request – ${name}${company ? ` · ${company}` : ''}`,
      html: `
        <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; border-radius: 12px; overflow: hidden;">
          <div style="background: #10b981; padding: 2rem; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 1.5rem;">🎯 Demo Booking Request</h1>
            <p style="color: #d1fae5; margin: 0.5rem 0 0;">VMOneHub · New Demo Lead</p>
          </div>
          <div style="padding: 2rem; background: white;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600; width: 140px;">Name</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${name}</td></tr>
              <tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Email</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;"><a href="mailto:${email}">${email}</a></td></tr>
              <tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Phone</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${phone}</td></tr>
              ${company ? `<tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Company</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${company}</td></tr>` : ''}
              ${module ? `<tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Module</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #065f46; font-weight: 700;">${module}</td></tr>` : ''}
              ${message ? `<tr><td style="padding: 0.75rem 0; color: #64748b; font-weight: 600; vertical-align: top;">Message</td><td style="padding: 0.75rem 0; color: #0f172a;">${message.replace(/\n/g, '<br/>')}</td></tr>` : ''}
            </table>
          </div>
          <div style="background: #f1f5f9; padding: 1rem 2rem; text-align: center;">
            <p style="color: #94a3b8; font-size: 0.8rem; margin: 0;">VMOneHub Demo Request · ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.error('[contact-demo] Email send failed:', err);
    return NextResponse.json(
      { ok: false, message: 'Failed to send your request. Please try again or email us directly.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    message: `Thanks ${name}! We have received your demo request and will reach out within 24 hours.`,
  });
}
