import { ResendTransport, SmtpTransport } from "@nestjs/mail";

/** Resend in production, Mailpit (docker compose) in development. */
export const mailTransport = () =>
  process.env.RESEND_API_KEY
    ? new ResendTransport({ apiKey: process.env.RESEND_API_KEY })
    : new SmtpTransport({
        host: "localhost",
        port: Number(process.env.SMTP_PORT ?? 51025),
        secure: false,
      });
