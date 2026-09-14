import { isLocalProductionSimulation, isProductionNodeEnv } from './demoSandbox.js';
import { formatIranPhoneLocal, normalizeIranPhone } from './phoneIran.js';

export type SmsProvider = 'kavenegar' | 'melipayamak' | 'ghasedak' | 'console';

function smsProvider(): SmsProvider {
  const raw = (process.env.SMS_PROVIDER ?? 'console').trim().toLowerCase();
  if (raw === 'kavenegar' || raw === 'melipayamak' || raw === 'ghasedak' || raw === 'console') {
    return raw;
  }
  return 'console';
}

function smsApiKey(): string {
  return (process.env.SMS_API_KEY ?? '').trim();
}

function smsSenderLine(): string {
  return (process.env.SMS_SENDER_LINE ?? '').trim();
}

export function isSmsConfigured(): boolean {
  const provider = smsProvider();
  if (provider === 'console') return !isProductionNodeEnv() || isLocalProductionSimulation();
  return smsApiKey().length > 0;
}

async function sendViaKavenegar(receptor: string, message: string): Promise<void> {
  const apiKey = smsApiKey();
  if (!apiKey) throw new Error('SMS API key is not configured');
  const sender = smsSenderLine();
  const params = new URLSearchParams({ receptor, message });
  if (sender) params.set('sender', sender);
  const url = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/sms/send.json?${params}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Kavenegar SMS failed (${res.status}): ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as { return?: { status?: number; message?: string } };
  const status = data.return?.status;
  if (status != null && status !== 200) {
    throw new Error(data.return?.message ?? 'Kavenegar SMS rejected');
  }
}

async function sendViaMelipayamak(receptor: string, message: string): Promise<void> {
  const apiKey = smsApiKey();
  const sender = smsSenderLine();
  if (!apiKey || !sender) throw new Error('Melipayamak requires SMS_API_KEY and SMS_SENDER_LINE');
  const body = {
    username: process.env.SMS_USERNAME?.trim() || apiKey,
    password: process.env.SMS_PASSWORD?.trim() || apiKey,
    to: receptor,
    from: sender,
    text: message,
  };
  const res = await fetch('https://rest.payamak-panel.com/api/SendSMS/SendSMS', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Melipayamak SMS failed (${res.status})`);
  }
}

export async function sendSms(phone: string, message: string): Promise<void> {
  const normalized = normalizeIranPhone(phone);
  if (!normalized) throw new Error('Invalid phone number');
  const local = formatIranPhoneLocal(normalized);
  const provider = smsProvider();

  if (provider === 'console' || (!smsApiKey() && (!isProductionNodeEnv() || isLocalProductionSimulation()))) {
    const tag = isLocalProductionSimulation() ? 'local-production' : 'dev';
    console.warn(`[stays] SMS (${tag}) → ${local}: ${message}`);
    return;
  }

  switch (provider) {
    case 'kavenegar':
      await sendViaKavenegar(local, message);
      return;
    case 'melipayamak':
      await sendViaMelipayamak(local, message);
      return;
    case 'ghasedak':
      throw new Error('Ghasedak SMS provider is not implemented yet');
    default:
      throw new Error('SMS provider is not configured');
  }
}

export async function sendPhoneOtpSms(phone: string, code: string): Promise<void> {
  const minutes = Math.max(1, Math.round(otpExpirySeconds() / 60));
  const message = `کد تأیید ساباط: ${code}\nاعتبار: ${minutes} دقیقه`;
  await sendSms(phone, message);
}

export function otpExpirySeconds(): number {
  const raw = Number(process.env.OTP_EXPIRY_SECONDS ?? 300);
  return Number.isFinite(raw) && raw >= 60 ? raw : 300;
}

export function otpMaxAttempts(): number {
  const raw = Number(process.env.OTP_MAX_ATTEMPTS ?? 5);
  return Number.isFinite(raw) && raw >= 1 ? Math.min(raw, 10) : 5;
}
