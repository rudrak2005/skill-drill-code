import {
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from "@nestjs/common";
import nodemailer, { type Transporter } from "nodemailer";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
}

function parseSender(raw: string): { name?: string; email: string } {
  const match = raw.match(/^\s*(.+?)\s*<([^>]+)>\s*$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, "").trim() || undefined,
      email: match[2].trim(),
    };
  }
  return { email: raw.trim() };
}

@Injectable()
export class EmailDeliveryService implements OnModuleInit {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private transporter: Transporter | null = null;
  private resendApiKey: string | null = null;
  private brevoApiKey: string | null = null;

  onModuleInit(): void {
    const brevoKey = process.env.BREVO_API_KEY?.trim();
    if (brevoKey) {
      this.brevoApiKey = brevoKey;
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      this.resendApiKey = resendKey;
    }

    const host = process.env.SMTP_HOST?.trim();
    const production = process.env.NODE_ENV === "production";

    if (!host) {
      if (!this.resendApiKey && !this.brevoApiKey) {
        if (production) {
          throw new Error(
            "BREVO_API_KEY, RESEND_API_KEY, or SMTP_HOST must be configured in production.",
          );
        }

        this.logger.warn(
          "Email provider is not configured. Auth emails will use development-only terminal links.",
        );
      }
      return;
    }

    const port = Number(process.env.SMTP_PORT ?? "587");

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("SMTP_PORT must be a valid port number.");
    }

    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }

  async sendVerification(
    email: string,
    displayName: string,
    otp: string,
  ): Promise<void> {
    const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
    const verifyUrl = new URL("/verify-email", origin).toString();

    await this.send({
      to: email,
      subject: `${otp} is your SkillDrillCode verification code`,
      text: `Hello ${displayName}, your SkillDrillCode verification OTP is: ${otp}. This code expires in 15 minutes.`,
      html: `
        <p>Hello ${escapeHtml(displayName)},</p>
        <p>Use the 6-digit verification code below to finish creating your SkillDrillCode account:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0;color:#111827;">${escapeHtml(otp)}</p>
        <p>This code expires in 15 minutes. If you did not create this account, you can ignore this message.</p>
      `,
      developmentEvent: "auth.email.verification.dev",
      link: `${verifyUrl} (OTP: ${otp})`,
    });
  }

  async sendPasswordReset(
    email: string,
    displayName: string,
    otp: string,
  ): Promise<void> {
    const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
    const resetUrl = new URL("/reset-password", origin).toString();

    await this.send({
      to: email,
      subject: `${otp} is your SkillDrillCode password reset code`,
      text: `Hello ${displayName}, your SkillDrillCode password reset OTP is: ${otp}. This code expires in 15 minutes.`,
      html: `
        <p>Hello ${escapeHtml(displayName)},</p>
        <p>Use the 6-digit verification code below to reset your SkillDrillCode password:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0;color:#111827;">${escapeHtml(otp)}</p>
        <p>This code expires in 15 minutes. If you did not request a password reset, you can ignore this message.</p>
      `,
      developmentEvent: "auth.email.password-reset.dev",
      link: `${resetUrl} (OTP: ${otp})`,
    });
  }

  private buildLink(path: string, token: string): string {
    const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
    const url = new URL(path, origin);
    url.searchParams.set("token", token);
    return url.toString();
  }

  private async send(options: {
    to: string;
    subject: string;
    text: string;
    html: string;
    developmentEvent: string;
    link: string;
  }): Promise<void> {
    if (this.brevoApiKey) {
      const rawFrom =
        process.env.BREVO_FROM?.trim() ||
        process.env.SMTP_FROM?.trim() ||
        "";
      if (!rawFrom) {
        this.logger.warn("BREVO_API_KEY is set but BREVO_FROM/SMTP_FROM is missing.");
      } else {
        try {
          const sender = parseSender(rawFrom);
          const res = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
              "api-key": this.brevoApiKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              sender: sender.name
                ? { name: sender.name, email: sender.email }
                : { email: sender.email },
              to: [{ email: options.to }],
              subject: options.subject,
              textContent: options.text,
              htmlContent: options.html,
            }),
            signal: AbortSignal.timeout(10_000),
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            this.logger.warn(`Brevo HTTP ${res.status}: ${errText.slice(0, 180)}`);
            throw new Error(`Brevo HTTP ${res.status}`);
          }
          return;
        } catch {
          this.logger.warn("Auth email delivery via Brevo failed; checking fallback.");
          if (!this.resendApiKey && !this.transporter) {
            throw new ServiceUnavailableException(
              "Email delivery is temporarily unavailable.",
            );
          }
        }
      }
    }

    if (this.resendApiKey) {
      const from =
        process.env.RESEND_FROM?.trim() ||
        process.env.SMTP_FROM?.trim() ||
        "SkillDrillCode <onboarding@resend.dev>";

      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [options.to],
            subject: options.subject,
            text: options.text,
            html: options.html,
          }),
          signal: AbortSignal.timeout(10_000),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          this.logger.warn(`Resend HTTP ${res.status}: ${errText.slice(0, 180)}`);
          throw new Error(`Resend HTTP ${res.status}`);
        }
        return;
      } catch {
        this.logger.warn("Auth email delivery via Resend failed; checking SMTP fallback.");
        if (!this.transporter) {
          this.logger.error("Auth email delivery via Resend failed and no SMTP fallback is configured.");
          throw new ServiceUnavailableException(
            "Email delivery is temporarily unavailable.",
          );
        }
      }
    }

    if (!this.transporter) {
      if (process.env.NODE_ENV === "production") {
        throw new ServiceUnavailableException(
          "Email delivery is temporarily unavailable.",
        );
      }

      // Link logging is permitted only for local development.
      this.logger.warn(
        JSON.stringify({
          event: options.developmentEvent,
          link: options.link,
        }),
      );

      return;
    }

    const from = process.env.SMTP_FROM;

    if (!from) {
      throw new Error("SMTP_FROM must be configured when SMTP is enabled.");
    }

    try {
      await this.transporter.sendMail({
        from,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
    } catch (err) {
      // Never log the email body, recipient, or raw token here.
      const msg = err instanceof Error ? err.message : "unknown";
      this.logger.error(`Auth email delivery failed via SMTP: ${msg.slice(0, 180)}`);
      throw new ServiceUnavailableException(
        "Email delivery is temporarily unavailable.",
      );
    }
  }
}