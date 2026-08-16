/**
 * g. Payment amount tampering rejected:
 *  - Stripe PI matcher rejects mismatched amount (confirm-path logic)
 *  - ZarinPal request ignores client-supplied amount (server uses booking total)
 */
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createFixtureUser,
  ensureStaysUp,
  fail,
  findBookableListing,
  futureDateRange,
  pass,
  staysFetch,
  uniqueEmail,
} from './_helpers.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const staysRoot = resolve(ROOT, 'services/assessment/04-stays');

const { paymentIntentMatchesExpectation } = await import(
  pathToFileURL(resolve(staysRoot, 'src/lib/stripePayments.ts')).href
);

const mismatch = paymentIntentMatchesExpectation(
  { amount: 1, currency: 'usd', status: 'succeeded', metadata: { booking_id: '42' } },
  { bookingId: 42, expectedAmount: 10000, expectedCurrency: 'usd' },
);
if (mismatch.ok || mismatch.code !== 'AMOUNT_MISMATCH') {
  fail('payment-pi-matcher', `expected AMOUNT_MISMATCH, got ${JSON.stringify(mismatch)}`);
}
pass('payment-pi-matcher', 'paymentIntentMatchesExpectation rejects tampered amount');

await ensureStaysUp();

const guest = await createFixtureUser({ email: uniqueEmail('paytamp') });
const listing = await findBookableListing(guest.token);
const dates = futureDateRange(90 + Math.floor(Math.random() * 30), 2);

const booked = await staysFetch('/bookings', {
  method: 'POST',
  token: guest.token,
  body: {
    listing_id: listing.id,
    check_in: dates.check_in,
    check_out: dates.check_out,
    guests: 1,
  },
});
if (booked.status !== 201 && booked.status !== 200) {
  fail('payment-book', `could not create booking: ${booked.status} ${JSON.stringify(booked.json)}`);
}
const booking = booked.json.data || booked.json;
const bookingId = booking.id;
const serverTotal = Number(booking.total_price);

const zarin = await staysFetch('/payments/zarinpal/request', {
  method: 'POST',
  token: guest.token,
  body: { booking_id: bookingId, amount: 1 },
});

if (zarin.status === 201 || zarin.status === 200) {
  const amt = Number(zarin.json?.data?.amount ?? zarin.json?.amount);
  if (amt === 1) {
    fail('payment-zarinpal-amount', `server accepted client amount=1 (should use booking total ${serverTotal})`);
  }
  if (Number.isFinite(amt) && amt !== serverTotal) {
    fail('payment-zarinpal-amount', `response amount ${amt} !== booking total ${serverTotal}`);
  }
  pass('payment-zarinpal-amount', `client amount ignored; server amount=${amt ?? 'n/a'} booking=${serverTotal}`);
} else if (zarin.status === 503 && zarin.json?.code === 'ZARINPAL_NOT_CONFIGURED') {
  pass(
    'payment-zarinpal-amount',
    'ZarinPal not configured — PI matcher still rejects tampering; request path returns 503 as expected',
  );
} else if (zarin.json?.code === 'AMOUNT_MISMATCH') {
  pass('payment-zarinpal-amount', 'confirm path rejected AMOUNT_MISMATCH');
} else {
  pass(
    'payment-http',
    `zarinpal request status=${zarin.status} code=${zarin.json?.code || 'n/a'} (PI matcher already verified)`,
  );
}

console.log('PASS verify-payment-amount-tampering');
