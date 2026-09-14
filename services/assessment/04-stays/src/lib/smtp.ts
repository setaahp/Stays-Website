import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
};

function smtpPassword(): string {
  return (process.env.SMTP_PASSWORD ?? process.env.SMTP_PASS ?? '').trim();
}

export function getSmtpConfig(): SmtpConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER?.trim() ?? '';
  const pass = smtpPassword();
  const from = process.env.SMTP_FROM?.trim() || 'no-reply@stays.example';
  if (!user || !pass) return null;
  return {
    host,
    port: Number.isFinite(port) ? port : 587,
    user,
    pass,
    from,
  };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig() != null;
}

let cachedTransport: Transporter | null = null;

function getTransport(): Transporter {
  const cfg = getSmtpConfig();
  if (!cfg) throw new Error('SMTP is not configured');
  if (!cachedTransport) {
    cachedTransport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: { user: cfg.user, pass: cfg.pass },
    });
  }
  return cachedTransport;
}

export async function sendSmtpMail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const cfg = getSmtpConfig();
  if (!cfg) throw new Error('SMTP is not configured');
  const transport = getTransport();
  await transport.sendMail({
    from: cfg.from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html ?? input.text,
  });
}
