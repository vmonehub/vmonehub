import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
    private transporter: nodemailer.Transporter;
    private readonly logger = new Logger(MailService.name);

    constructor() {
        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.ethereal.email',
            port: Number(process.env.SMTP_PORT) || 587,
            secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
            },
        });
    }

    private resolveWebBaseUrl() {
        const configuredBaseUrl =
            String(process.env.WEB_PUBLIC_URL || '').trim() ||
            String(process.env.FRONTEND_URL || '').trim() ||
            String(process.env.APP_WEB_URL || '').trim();

        if (configuredBaseUrl) {
            return configuredBaseUrl.replace(/\/+$/, '');
        }

        const domain = String(process.env.DOMAIN || '').trim();
        if (domain) {
            const scheme = String(process.env.WEB_PUBLIC_SCHEME || '').trim() || 'https';
            const withScheme = /^https?:\/\//i.test(domain)
                ? domain
                : `${scheme}://${domain}`;
            return withScheme.replace(/\/+$/, '');
        }

        const fallback = 'http://localhost:3000';
        if (process.env.NODE_ENV === 'production') {
            this.logger.warn(
                `No WEB_PUBLIC_URL, FRONTEND_URL, APP_WEB_URL, or DOMAIN configured. Falling back to ${fallback} for password reset links.`,
            );
        }
        return fallback;
    }

    async sendPasswordResetEmail(
        to: string,
        resetToken: string,
        options?: { portal?: string },
    ) {
        const fromStr = process.env.SMTP_FROM || '"VM BillX Support" <support@vmtechlabs.com>';
        const baseUrl = this.resolveWebBaseUrl();
        const portal = String(options?.portal || '').trim().toLowerCase();
        const resetParams = new URLSearchParams({
            token: resetToken,
            ...(portal ? { portal } : {}),
        });
        const resetUrl = `${baseUrl}/auth/reset-password?${resetParams.toString()}`;

        const mailOptions = {
            from: fromStr,
            to,
            subject: 'VM BillX - Password Reset Request',
            text: `You requested a password reset. Please go to this link to reset your password: ${resetUrl}`,
            html: `
        <div style="font-family: Arial, sans-serif; max-w-md; margin: auto;">
          <h2>Password Reset Request</h2>
          <p>You requested a password reset for your VM BillX account.</p>
          <p>Click the button below to reset your password. This link will expire in 1 hour.</p>
          <a href="${resetUrl}" style="display: inline-block; padding: 10px 20px; background-color: #0070f3; color: white; text-decoration: none; border-radius: 5px;">Reset Password</a>
          <p style="margin-top: 20px; font-size: 12px; color: #666;">If you did not request this, please ignore this email.</p>
        </div>
      `,
        };

        try {
            // If no real SMTP config is provided, we still "send" but log it clearly
            if (!process.env.SMTP_USER) {
                this.logger.warn('No SMTP_USER configured. Logging password reset link instead of sending email.');
                this.logger.log(`[START MOCK EMAIL]`);
                this.logger.log(`To: ${to}`);
                this.logger.log(`Reset URL: ${resetUrl}`);
                this.logger.log(`[END MOCK EMAIL]`);
                return true;
            }

            const info = await this.transporter.sendMail(mailOptions);
            this.logger.log(`Password reset email sent to ${to}: ${info.messageId}`);
            return true;
        } catch (error) {
            this.logger.error(`Failed to send password reset email to ${to}`, error);
            throw new Error('Failed to send email');
        }
    }
}
