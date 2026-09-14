/**

 * Host payout profile (Iran SHABA / IBAN) — Phase 2 model helpers.

 * Format: IR + 24 digits (26 chars total), validated with mod-97 IBAN check.

 */



import type { PoolClient } from 'pg';

import { pool } from '../db.js';



const SHEBA_FORMAT = /^IR[0-9]{24}$/;



export type ShabaVerificationStatus = 'not_submitted' | 'pending' | 'verified' | 'rejected';



export type HostShabaGateCode =

  | 'HOST_SHABA_NOT_REGISTERED'

  | 'HOST_SHABA_PENDING'

  | 'HOST_SHABA_REJECTED';



/** Normalize user input to uppercase IR + digits (no spaces). */

export function normalizeIranSheba(raw: string): string {

  const upper = raw.replace(/\s/g, '').toUpperCase();

  const digits = upper.startsWith('IR') ? upper.slice(2) : upper;

  const numeric = digits.replace(/\D/g, '').slice(0, 24);

  return `IR${numeric}`;

}



export function isIranShebaFormat(sheba: string): boolean {

  return SHEBA_FORMAT.test(sheba);

}



/** Full IBAN mod-97 validation for Iranian Sheba. */

export function validateIranSheba(sheba: string): boolean {

  const normalized = normalizeIranSheba(sheba);

  if (!isIranShebaFormat(normalized)) return false;



  const rearranged = normalized.slice(4) + normalized.slice(0, 4);

  let numericString = '';

  for (const char of rearranged) {

    if (/[A-Z]/.test(char)) {

      numericString += (char.charCodeAt(0) - 55).toString();

    } else {

      numericString += char;

    }

  }



  let remainder = 0;

  for (const char of numericString) {

    remainder = (remainder * 10 + parseInt(char, 10)) % 97;

  }

  return remainder === 1;

}



/** Host has a registered SHABA suitable for manual settlement. */

export function hostPayoutReadyFromRow(row: {

  shaba_number?: string | null;

}): boolean {

  const sheba = row.shaba_number?.trim() ?? '';

  return sheba.length > 0 && validateIranSheba(sheba);

}



export function normalizeShabaVerificationStatus(

  status?: string | null,

): ShabaVerificationStatus {

  if (status === 'pending' || status === 'verified' || status === 'rejected') return status;

  return 'not_submitted';

}



/** Guest booking gate: only admin-verified SHABA allows new bookings. */

export function hostBookingAllowedFromRow(row: {

  shaba_verification_status?: string | null;

}): boolean {

  return normalizeShabaVerificationStatus(row.shaba_verification_status) === 'verified';

}



export const HOST_PAYOUT_READY_SQL = `

  (COALESCE(u.shaba_verification_status, 'not_submitted') = 'verified')

`.trim();



/** SQL fragment for host user alias `h` in booking queries. */

export const HOST_PAYOUT_READY_SQL_H = `

  (COALESCE(h.shaba_verification_status, 'not_submitted') = 'verified')

`.trim();



export function hostShabaGateFailure(

  status: ShabaVerificationStatus,

): { ok: false; message: string; code: HostShabaGateCode } {

  if (status === 'pending') {

    return {

      ok: false,

      message: 'Host SHABA is pending admin verification',

      code: 'HOST_SHABA_PENDING',

    };

  }

  if (status === 'rejected') {

    return {

      ok: false,

      message: 'Host SHABA was rejected — booking is unavailable',

      code: 'HOST_SHABA_REJECTED',

    };

  }

  return {

    ok: false,

    message: 'Host has not registered a SHABA number for payouts',

    code: 'HOST_SHABA_NOT_REGISTERED',

  };

}



export type HostBookGate = { ok: true } | { ok: false; message: string; code: HostShabaGateCode };



export async function checkHostMayAcceptBookings(

  hostId: number,

  client?: PoolClient,

): Promise<HostBookGate> {

  const db = client ?? pool;

  const row = await db.query<{ shaba_verification_status: string | null }>(

    `SELECT shaba_verification_status FROM stays.users WHERE id = $1`,

    [hostId],

  );

  const host = row.rows[0];

  if (!host) {

    return hostShabaGateFailure('not_submitted');

  }

  if (hostBookingAllowedFromRow(host)) return { ok: true };

  return hostShabaGateFailure(normalizeShabaVerificationStatus(host.shaba_verification_status));

}



export type HostShabaProfile = {

  shaba_number: string | null;

  shaba_owner_name: string | null;

  shaba_verified_at: string | null;

  shaba_verification_status: ShabaVerificationStatus;

};



export const HOST_SHABA_SELECT = `

  shaba_number,

  shaba_owner_name,

  shaba_verified_at,

  shaba_verification_status

`.trim();


