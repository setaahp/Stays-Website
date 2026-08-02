import Stripe from 'stripe';

let client: Stripe | null = null;

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

/** Lazy Stripe client — throws if STRIPE_SECRET_KEY is missing. */
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  if (!client) {
    client = new Stripe(key);
  }
  return client;
}

/** Public app origin for Account Link return/refresh (UI is under /stays/). */
export function staysPublicAppUrl(): string {
  const raw = process.env.STAYS_PUBLIC_APP_URL?.trim() || 'http://localhost:3024/stays';
  return raw.replace(/\/$/, '');
}

/** True when Stripe reports the Connect account can take charges/payouts. */
export function stripeCapabilitiesActive(account: Stripe.Account): boolean {
  const transfers = account.capabilities?.transfers;
  const cardPayments = account.capabilities?.card_payments;
  if (transfers === 'active' || cardPayments === 'active') {
    return account.charges_enabled === true || account.payouts_enabled === true;
  }
  return Boolean(account.charges_enabled && account.payouts_enabled);
}
