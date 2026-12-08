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

@Injectable()
export class EmailDeliveryService implements OnModuleInit {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private transporter: Transporter | null = null;
  private resendApiKey: string | null = null;

  onModuleInit(): void {
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      this.resendApiKey = resendKey;
    }

    const host = process.env.SMTP_HOST?.trim();
    const production = process.env.NODE_ENV === "production";

    if (!host) {
      if (!this.resendApiKey) {
        if (production) {
          throw new Error(
            "RESEND_API_KEY or SMTP_HOST must be configured in production.",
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
    token: string,
  ): Promise<void> {
    const link = this.buildLink("/verify-email", token);

    await this.send({
      to: email,
      subject: "Verify your SkillDrillCode account",
      text: `Hello ${displayName}, verify your account using this link: ${link}`,
      html: `
        <p>Hello ${escapeHtml(displayName)},</p>
        <p>Verify your SkillDrillCode account to finish registration.</p>
        <p><a href="${escapeHtml(link)}">Verify email address</a></p>
        <p>This link expires in 24 hours. If you did not create this account,
        you can ignore this message.</p>
      `,
      developmentEvent: "auth.email.verification.dev",
      link,
    });
  }

  async sendPasswordReset(
    email: string,
    displayName: string,
    token: string,
  ): Promise<void> {
    const link = this.buildLink("/reset-password", token);

    await this.send({
      to: email,
      subject: "Reset your SkillDrillCode password",
      text: `Hello ${displayName}, reset your password using this link: ${link}`,
      html: `
        <p>Hello ${escapeHtml(displayName)},</p>
        <p>A password reset was requested for your SkillDrillCode account.</p>
        <p><a href="${escapeHtml(link)}">Reset password</a></p>
        <p>This link expires in 30 minutes. If you did not request a reset,
        ignore this message.</p>
      `,
      developmentEvent: "auth.email.password-reset.dev",
      link,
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