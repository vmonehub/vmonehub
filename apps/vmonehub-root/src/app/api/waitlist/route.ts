import { NextResponse } from 'next/server';
import { vmProducts } from '@/lib/products';
import { sendMail, TO_EMAIL } from '@/lib/mailer';

type WaitlistPayload = {
  name?: string;
  email?: string;
  phone?: string;
  company?: string;
  productKey?: string;
  website?: string;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[6-9]\d{9}$/; // 10-digit Indian mobile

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
  const phone = (payload.phone || '').trim();
  const company = (payload.company || '').trim();
  const productKey = (payload.productKey || '').trim();
  const honeypot = (payload.website || '').trim();

  // Honeypot check
  if (honeypot.length > 0) {
    return NextResponse.json({ ok: true, message: 'Request accepted.' }, { status: 200 });
  }

  // Required fields
  if (!name || !email || !phone || !productKey) {
    return NextResponse.json(
      { ok: false, message: 'Name, email, phone, and product are required.' },
      { status: 422 },
    );
  }

  // Email validation
  if (!emailRegex.test(email)) {
    return NextResponse.json(
      { ok: false, message: 'Please enter a valid email address.' },
      { status: 422 },
    );
  }

  // Phone validation — exactly 10 digits, starting with 6-9
  if (!phoneRegex.test(phone)) {
    return NextResponse.json(
      { ok: false, message: 'Please enter a valid 10-digit Indian mobile number.' },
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

  // Send notification email
  try {
    await sendMail({
      to: TO_EMAIL,
      subject: `New Waitlist Registration – ${product.name}`,
      html: `
        <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; border-radius: 12px; overflow: hidden;">
          <div style="background: #065f46; padding: 2rem; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 1.5rem;">📋 New Waitlist Signup</h1>
            <p style="color: #d1fae5; margin: 0.5rem 0 0;">VMOneHub · ${product.name}</p>
          </div>
          <div style="padding: 2rem; background: white;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600; width: 140px;">Name</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${name}</td></tr>
              <tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Email</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;"><a href="mailto:${email}">${email}</a></td></tr>
              <tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Phone</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${phone}</td></tr>
              ${company ? `<tr><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600;">Company</td><td style="padding: 0.75rem 0; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${company}</td></tr>` : ''}
              <tr><td style="padding: 0.75rem 0; color: #64748b; font-weight: 600;">Product</td><td style="padding: 0.75rem 0; color: #065f46; font-weight: 700;">${product.name}</td></tr>
            </table>
          </div>
          <div style="background: #f1f5f9; padding: 1rem 2rem; text-align: center;">
            <p style="color: #94a3b8; font-size: 0.8rem; margin: 0;">VMOneHub Waitlist · ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.error('[waitlist] Email send failed:', err);
    // Don't block the user — still return success
  }

  return NextResponse.json({
    ok: true,
    message: `Thanks ${name}! You are registered for ${product.name}. We will contact you soon.`,
  });
}
