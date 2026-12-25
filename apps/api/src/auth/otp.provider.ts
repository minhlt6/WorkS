import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface OtpDeliveryPayload {
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  channel?: 'EMAIL' | 'SMS' | 'ZALO_ZNS';
  code: string;
  purpose: string;
  expiresInMinutes: number;
}

export interface IOtpDeliveryProvider {
  sendOtp(payload: OtpDeliveryPayload): Promise<void>;
}

export const OTP_DELIVERY_PROVIDER = Symbol('OTP_DELIVERY_PROVIDER');

/**
 * Multi-channel OTP Provider (Email via Resend/SMTP, Zalo ZNS, SMS)
 * with safe structured logger fallback in non-production or when third-party keys are unconfigured.
 */
@Injectable()
export class EmailAndZaloReadyOtpProvider implements IOtpDeliveryProvider {
  private readonly logger = new Logger(EmailAndZaloReadyOtpProvider.name);

  constructor(@Optional() private readonly config?: ConfigService) {}

  async sendOtp(payload: OtpDeliveryPayload): Promise<void> {
    const nodeEnv = this.getEnv('NODE_ENV') ?? 'development';
    const isProd = nodeEnv === 'production';
    const channel =
      payload.channel ??
      (payload.recipientPhone && !payload.recipientEmail ? 'SMS' : 'EMAIL');

    if (channel === 'ZALO_ZNS' && payload.recipientPhone) {
      const sent = await this.trySendZaloZns(payload);
      if (sent) return;
    } else if (channel === 'SMS' && payload.recipientPhone) {
      const sent = await this.trySendSms(payload);
      if (sent) return;
    } else if (payload.recipientEmail) {
      const sentByResend = await this.trySendResendEmail(payload);
      if (sentByResend) return;

      const sentBySmtp = await this.trySendSmtpEmail(payload);
      if (sentBySmtp) return;
    } else if (payload.recipientPhone) {
      const sent = await this.trySendSms(payload);
      if (sent) return;
    }

    const target = payload.recipientEmail ?? payload.recipientPhone ?? 'unknown';
    const displayCode = isProd ? '***REDACTED***' : payload.code;
    this.logger.log({
      event: 'otp_fallback_dispatch',
      channel,
      purpose: payload.purpose,
      target,
      expiresInMinutes: payload.expiresInMinutes,
      code: displayCode,
    });
  }

  private getEnv(key: string): string | undefined {
    const fromConfig = this.config?.get<string>(key);
    if (fromConfig !== undefined && fromConfig !== '') {
      return fromConfig;
    }
    const fromProcess = process.env[key];
    return fromProcess && fromProcess !== '' ? fromProcess : undefined;
  }

  private async trySendResendEmail(payload: OtpDeliveryPayload): Promise<boolean> {
    const apiKey = this.getEnv('RESEND_API_KEY');
    if (!apiKey || !payload.recipientEmail) {
      return false;
    }

    const from =
      this.getEnv('EMAIL_FROM') ??
      this.getEnv('SMTP_FROM') ??
      'CrewLink VN <no-reply@crewlink.vn>';
    const subject = `[CrewLink VN] Mã xác thực OTP (${payload.purpose})`;
    const text = `Mã OTP của bạn là: ${payload.code}. Hiệu lực trong ${payload.expiresInMinutes} phút.`;

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [payload.recipientEmail],
          subject,
          text,
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        this.logger.warn(
          `Resend OTP delivery failed (${response.status}): ${body.slice(0, 200)}`,
        );
        return false;
      }
      return true;
    } catch (err) {
      this.logger.warn(
        `Resend OTP delivery error: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  private async trySendSmtpEmail(payload: OtpDeliveryPayload): Promise<boolean> {
    const host = this.getEnv('SMTP_HOST');
    if (!host || !payload.recipientEmail) {
      return false;
    }

    const port = Number(this.getEnv('SMTP_PORT') ?? 587);
    const user = this.getEnv('SMTP_USER');
    const pass = this.getEnv('SMTP_PASS');
    const from =
      this.getEnv('EMAIL_FROM') ??
      this.getEnv('SMTP_FROM') ??
      user ??
      'no-reply@crewlink.vn';

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: user && pass ? { user, pass } : undefined,
      });

      await transporter.sendMail({
        from,
        to: payload.recipientEmail,
        subject: `[CrewLink VN] Mã xác thực OTP (${payload.purpose})`,
        text: `Mã OTP của bạn là: ${payload.code}. Hiệu lực trong ${payload.expiresInMinutes} phút.`,
      });
      return true;
    } catch (err) {
      this.logger.warn(
        `SMTP OTP delivery error: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  private async trySendZaloZns(payload: OtpDeliveryPayload): Promise<boolean> {
    const accessToken = this.getEnv('ZALO_ZNS_ACCESS_TOKEN');
    if (!accessToken || !payload.recipientPhone) {
      return false;
    }

    const endpoint =
      this.getEnv('ZALO_ZNS_ENDPOINT') ??
      'https://business.openapi.zalo.me/message/template';
    const templateId =
      this.getEnv('ZALO_ZNS_OTP_TEMPLATE_ID') ??
      this.getEnv('ZALO_ZNS_TEMPLATE_ID') ??
      'crewlink_otp';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          access_token: accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone: this.normalizeVietnamPhoneForZalo(payload.recipientPhone),
          template_id: templateId,
          template_data: {
            otp: payload.code,
            purpose: payload.purpose,
            expires_in_minutes: String(payload.expiresInMinutes),
          },
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        this.logger.warn(
          `Zalo ZNS OTP delivery failed (${response.status}): ${body.slice(0, 200)}`,
        );
        return false;
      }
      return true;
    } catch (err) {
      this.logger.warn(
        `Zalo ZNS OTP delivery error: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  private async trySendSms(payload: OtpDeliveryPayload): Promise<boolean> {
    const apiKey = this.getEnv('SMS_API_KEY');
    if (!apiKey || !payload.recipientPhone) {
      return false;
    }

    const endpoint =
      this.getEnv('SMS_API_ENDPOINT') ?? 'https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json';
    const brandName = this.getEnv('SMS_BRANDNAME') ?? 'CrewLinkVN';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ApiKey: apiKey,
          Phone: payload.recipientPhone,
          Brandname: brandName,
          Content: `CrewLink VN: Ma OTP cua ban la ${payload.code} (hieu luc ${payload.expiresInMinutes} phut).`,
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        this.logger.warn(
          `SMS OTP delivery failed (${response.status}): ${body.slice(0, 200)}`,
        );
        return false;
      }
      return true;
    } catch (err) {
      this.logger.warn(
        `SMS OTP delivery error: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  private normalizeVietnamPhoneForZalo(phone: string): string {
    const trimmed = phone.trim();
    if (trimmed.startsWith('+84')) {
      return `84${trimmed.slice(3)}`;
    }
    if (trimmed.startsWith('0')) {
      return `84${trimmed.slice(1)}`;
    }
    return trimmed;
  }
}
