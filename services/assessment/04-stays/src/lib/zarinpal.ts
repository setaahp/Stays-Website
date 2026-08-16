/**
 * ZarinPal PSP client (v4 JSON API).
 * Amounts are always taken from the server booking/payment row — never from the client.
 */

import { zarinpalSandbox } from './zarinpalConfig.js';

export { zarinpalSandbox };
export function zarinpalConfigured(): boolean {
  return Boolean(process.env.ZARINPAL_MERCHANT_ID?.trim());
}

export function zarinpalMerchantId(): string {
  const id = process.env.ZARINPAL_MERCHANT_ID?.trim();
  if (!id) throw new Error('ZARINPAL_MERCHANT_ID is not configured');
  return id;
}

function zarinpalApiBase(): string {
  return zarinpalSandbox()
    ? 'https://sandbox.zarinpal.com/pg/v4/payment'
    : 'https://api.zarinpal.com/pg/v4/payment';
}

export function zarinpalStartPayUrl(authority: string): string {
  const auth = authority.trim();
  if (zarinpalSandbox()) {
    return `https://sandbox.zarinpal.com/pg/StartPay/${auth}`;
  }
  return `https://www.zarinpal.com/pg/StartPay/${auth}`;
}

export function zarinpalCallbackUrl(): string {
  const explicit = process.env.ZARINPAL_CALLBACK_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  const port = process.env.STAYS_SERVICE_PORT || '4013';
  return `http://localhost:${port}/api/v1/stays/payments/zarinpal/callback`;
}

type ZarinpalEnvelope = {
  data?: {
    code?: number;
    message?: string;
    authority?: string;
    fee?: number;
    fee_type?: string;
    ref_id?: number | string;
    card_pan?: string;
    card_hash?: string;
  };
  errors?: unknown;
};

async function zarinpalPost(path: 'request' | 'verify', body: Record<string, unknown>): Promise<ZarinpalEnvelope> {
  const url = `${zarinpalApiBase()}/${path}.json`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as ZarinpalEnvelope;
  return json;
}

export type ZarinpalRequestResult = {
  authority: string;
  paymentUrl: string;
  code: number;
};

/** Create a payment request. `amount` must be the server booking total (IRR rials). */
export async function zarinpalPaymentRequest(input: {
  amount: number;
  description: string;
  callbackUrl?: string;
  metadata?: Record<string, string | number>;
}): Promise<ZarinpalRequestResult> {
  const amount = Math.max(1, Math.floor(Number(input.amount)));
  const envelope = await zarinpalPost('request', {
    merchant_id: zarinpalMerchantId(),
    amount,
    callback_url: input.callbackUrl ?? zarinpalCallbackUrl(),
    description: input.description.slice(0, 500),
    metadata: input.metadata ?? {},
  });
  const code = Number(envelope.data?.code ?? 0);
  const authority = String(envelope.data?.authority ?? '').trim();
  if (code !== 100 || !authority) {
    const errDetail = JSON.stringify(envelope.errors ?? envelope.data ?? envelope);
    throw new Error(`ZarinPal request failed code=${code} ${errDetail}`);
  }
  return {
    authority,
    paymentUrl: zarinpalStartPayUrl(authority),
    code,
  };
}

export type ZarinpalVerifyResult = {
  code: number;
  refId: string | null;
  cardPan: string | null;
  raw: ZarinpalEnvelope;
};

/**
 * Verify a payment with ZarinPal.
 * `amount` MUST be the server-stored amount for this authority (not callback params).
 * Success codes: 100 (first verify) or 101 (already verified).
 */
export async function zarinpalPaymentVerify(input: {
  amount: number;
  authority: string;
}): Promise<ZarinpalVerifyResult> {
  const amount = Math.max(1, Math.floor(Number(input.amount)));
  const authority = String(input.authority ?? '').trim();
  if (!authority) {
    throw new Error('ZarinPal verify requires authority');
  }
  const envelope = await zarinpalPost('verify', {
    merchant_id: zarinpalMerchantId(),
    amount,
    authority,
  });
  const code = Number(envelope.data?.code ?? 0);
  const refRaw = envelope.data?.ref_id;
  return {
    code,
    refId: refRaw != null ? String(refRaw) : null,
    cardPan: envelope.data?.card_pan != null ? String(envelope.data.card_pan) : null,
    raw: envelope,
  };
}

export function zarinpalVerifySucceeded(code: number): boolean {
  return code === 100 || code === 101;
}
