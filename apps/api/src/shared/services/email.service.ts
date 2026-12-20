import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { AuthMessage } from '@shared/types';
import nodemailer from 'nodemailer';
import { envConfig } from '../config/validate-env';

@Injectable()
export class EmailService {
  private transporter;
  private readonly logger = new Logger(EmailService.name);

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      auth: {
        user: envConfig.EMAIL_USERNAME,
        pass: envConfig.EMAIL_PASSWORD,
      },
    });
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async sendOTP({ email, code }: { email: string; code: string }) {
    try {
      const mainOptions = {
        from: 'Frevia Team',
        to: email,
        subject: 'Verify email',
        html: `<p>You have got a new message</b><ul><li>Username:${email}</li><li>Code:${code}</li></ul>`,
      };

      await this.transporter.sendMail(mainOptions);
    } catch (error: unknown) {
      this.logger.error('Failed to send OTP email', error);
      throw new InternalServerErrorException([
        { message: AuthMessage.FAILED_TO_SEND_OTP, path: 'email' },
      ]);
    }
  }

  async sendIdentityVerificationResult({
    email,
    displayName,
    approved,
    reviewNotes,
  }: {
    email: string;
    displayName?: string | null;
    approved: boolean;
    reviewNotes?: string | null;
  }) {
    if (!email) return;
    const safeName = this.escapeHtml(displayName?.trim() || email);
    const safeNotes = reviewNotes?.trim()
      ? this.escapeHtml(reviewNotes.trim())
      : null;
    const subject = approved
      ? '[Frevia] Xác minh danh tính (CCCD) đã được phê duyệt'
      : '[Frevia] Xác minh danh tính (CCCD) bị từ chối';
    const badgeColor = approved ? '#16a34a' : '#dc2626';
    const badgeBg = approved ? '#dcfce7' : '#fee2e2';
    const statusText = approved
      ? 'ĐÃ PHÊ DUYỆT (APPROVED)'
      : 'BỊ TỪ CHỐI (REJECTED)';
    const bodyText = approved
      ? 'Hồ sơ xác minh danh tính (CCCD) của bạn đã được quản trị viên phê duyệt thành công. Bạn hiện đã có thể sử dụng đầy đủ các tính năng trên Frevia.'
      : 'Hồ sơ xác minh danh tính (CCCD) của bạn chưa được phê duyệt. Vui lòng kiểm tra lý do bên dưới và thực hiện xác minh lại trên Frevia.';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; color: #111827;">
        <h2 style="margin: 0 0 12px; color: #0069D3;">Frevia — Xác minh danh tính</h2>
        <p style="margin: 0 0 16px;">Xin chào <strong>${safeName}</strong>,</p>
        <div style="display: inline-block; padding: 6px 12px; border-radius: 999px; background: ${badgeBg}; color: ${badgeColor}; font-weight: 700; font-size: 13px; margin-bottom: 16px;">
          ${statusText}
        </div>
        <p style="margin: 0 0 14px; line-height: 1.6;">${bodyText}</p>
        ${
          safeNotes
            ? `<div style="background: #f9fafb; border-left: 4px solid ${badgeColor}; padding: 12px 14px; border-radius: 6px; margin: 0 0 16px;">
                <div style="font-size: 12px; color: #6b7280; margin-bottom: 4px;">Ghi chú từ quản trị viên:</div>
                <div style="white-space: pre-wrap; font-size: 14px;">${safeNotes}</div>
              </div>`
            : ''
        }
        <p style="margin: 16px 0 0; font-size: 12px; color: #6b7280;">Trân trọng,<br/>Đội ngũ Frevia</p>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from: `"Frevia Team" <${envConfig.EMAIL_USERNAME}>`,
        to: email,
        subject,
        html,
      });
      this.logger.log(
        `Sent identity verification email to ${email} (approved=${approved})`,
      );
    } catch (error: any) {
      this.logger.error(
        `Failed to send identity verification email to ${email}: ${error?.message ?? error}`,
      );
    }
  }

  async sendJobAlertNotification({
    email,
    displayName,
    alertName,
    frequency,
    jobs,
  }: {
    email: string;
    displayName?: string | null;
    alertName?: string | null;
    frequency: 'INSTANT' | 'DAILY' | 'WEEKLY';
    jobs: Array<{
      title: string;
      slug: string;
      budgetMin?: number | null;
      budgetMax?: number | null;
    }>;
  }) {
    if (!email || jobs.length === 0) return;

    const appUrl = (
      process.env.NEXT_URL ||
      process.env.CLIENT_URL ||
      'http://localhost:3003'
    ).replace(/\/+$/, '');
    const safeName = this.escapeHtml(displayName?.trim() || email);
    const safeAlertName = alertName?.trim()
      ? this.escapeHtml(alertName.trim())
      : null;

    const subject =
      jobs.length === 1
        ? `[Frevia] New matching job: ${jobs[0].title}`
        : `[Frevia] ${jobs.length} new jobs match your alert${alertName?.trim() ? ` "${alertName.trim()}"` : ''}`;

    const freqLabel =
      frequency === 'INSTANT'
        ? 'Instant Job Alert'
        : frequency === 'WEEKLY'
          ? 'Weekly Job Digest'
          : 'Daily Job Digest';

    const formatBudget = (min?: number | null, max?: number | null) => {
      if (min != null && max != null && min !== max) {
        return `$${min.toLocaleString('en-US')} - $${max.toLocaleString('en-US')}`;
      }
      if (max != null) return `$${max.toLocaleString('en-US')}`;
      if (min != null) return `$${min.toLocaleString('en-US')}`;
      return 'Negotiable';
    };

    const jobItemsHtml = jobs
      .map((job) => {
        const safeTitle = this.escapeHtml(job.title);
        const safeHref = `${appUrl}/freelancer/jobs/${encodeURIComponent(job.slug)}`;
        const budget = formatBudget(job.budgetMin, job.budgetMax);
        return `
          <li style="margin-bottom: 12px; padding: 12px 14px; border: 1px solid #e5e7eb; border-radius: 8px; background: #f9fafb; list-style: none;">
            <a href="${safeHref}" style="color: #0069D3; font-weight: 600; font-size: 15px; text-decoration: none;">${safeTitle}</a>
            <div style="margin-top: 4px; font-size: 13px; color: #4b5563;">Budget: <strong>${budget}</strong></div>
          </li>
        `;
      })
      .join('');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; color: #111827;">
        <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0069D3; margin-bottom: 6px;">${freqLabel}</div>
        <h2 style="margin: 0 0 12px; color: #111827;">New Matching Jobs on Frevia</h2>
        <p style="margin: 0 0 16px; line-height: 1.6;">
          Hi <strong>${safeName}</strong>, we found <strong>${jobs.length}</strong> new open job${jobs.length > 1 ? 's' : ''} matching your alert${safeAlertName ? ` <strong>"${safeAlertName}"</strong>` : ''}:
        </p>
        <ul style="padding: 0; margin: 0 0 18px;">${jobItemsHtml}</ul>
        <a href="${appUrl}/freelancer/job-alerts" style="display: inline-block; padding: 10px 18px; background: #0069D3; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 13px;">
          Manage Job Alerts
        </a>
        <p style="margin: 18px 0 0; font-size: 12px; color: #6b7280;">Best regards,<br/>Frevia Team</p>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from: `"Frevia Team" <${envConfig.EMAIL_USERNAME}>`,
        to: email,
        subject,
        html,
      });
      this.logger.log(
        `Sent ${frequency} job alert email to ${email} (${jobs.length} job(s))`,
      );
    } catch (error: any) {
      this.logger.error(
        `Failed to send job alert email to ${email}: ${error?.message ?? error}`,
      );
    }
  }
}
