import nodemailer from 'nodemailer';
import { siteConfig } from './config';

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.zoho.in';
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '465', 10);
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const FROM_EMAIL = process.env.FROM_EMAIL || SMTP_USER || 'noreply@vmonehub.com';
export const TO_EMAIL = siteConfig.email.info;

export function createTransporter() {
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

export async function sendMail(options: {
  to?: string;
  subject: string;
  html: string;
}) {
  if (!SMTP_USER || !SMTP_PASS) {
    console.warn('[mailer] SMTP_USER or SMTP_PASS not set. Email not sent.');
    // In dev/test, just resolve successfully
    return { messageId: 'dev-noop' };
  }

  const transporter = createTransporter();
  return transporter.sendMail({
    from: `"VMOneHub" <${FROM_EMAIL}>`,
    to: options.to ?? TO_EMAIL,
    subject: options.subject,
    html: options.html,
  });
}
