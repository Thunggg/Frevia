import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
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
    } catch (error: any) {
      this.logger.error(error);
      throw new InternalServerErrorException([
        { message: error?.message, path: 'email' },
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
}
