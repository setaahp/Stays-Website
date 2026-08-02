import { pool } from '../db.js';
import { moderateMessage } from './bookingHelpers.js';

/** Guest → listing category keys (Airbnb-like). */
export const LISTING_REVIEW_CATEGORIES = [
  'cleanliness',
  'accuracy',
  'communication',
  'location',
  'check_in',
  'value',
] as const;

/** Host → guest category keys. */
export const GUEST_REVIEW_CATEGORIES = [
  'cleanliness',
  'communication',
  'respect_house_rules',
] as const;

export type ListingReviewCategory = (typeof LISTING_REVIEW_CATEGORIES)[number];
export type GuestReviewCategory = (typeof GUEST_REVIEW_CATEGORIES)[number];

export type ReviewPolicy = {
  edit_window_hours: number;
  require_completed: boolean;
  auto_moderate: boolean;
};

const DEFAULT_POLICY: ReviewPolicy = {
  edit_window_hours: 48,
  require_completed: true,
  auto_moderate: true,
};

export async function getReviewPolicy(): Promise<ReviewPolicy> {
  const row = await pool.query(
    `SELECT value FROM stays.platform_settings WHERE key = 'review_policy'`,
  );
  const v = row.rows[0]?.value ?? {};
  return {
    edit_window_hours:
      typeof v.edit_window_hours === 'number' && v.edit_window_hours > 0
        ? v.edit_window_hours
        : DEFAULT_POLICY.edit_window_hours,
    require_completed: v.require_completed !== false,
    auto_moderate: v.auto_moderate !== false,
  };
}

/** Stay statuses that may be reviewed once checkout date has passed. */
export function isReviewableStayStatus(status: unknown): boolean {
  const s = String(status ?? '').toLowerCase();
  return (
    s === 'completed' ||
    s === 'checked_out' ||
    s === 'checked_in' ||
    s === 'in_stay' ||
    s === 'confirmed' ||
    s === 'paid'
  );
}

/** @deprecated Prefer isReviewableStayStatus — kept for older call sites. */
export function isCompletedStayStatus(status: unknown): boolean {
  return isReviewableStayStatus(status);
}

export function parseCategoryRatings(
  raw: unknown,
  allowed: readonly string[],
): Record<string, number> | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, number> = {};
  for (const key of allowed) {
    const n = Number((raw as Record<string, unknown>)[key]);
    if (!Number.isFinite(n) || n < 1 || n > 5) return null;
    out[key] = Math.round(n);
  }
  return out;
}

export function averageFromCategories(cats: Record<string, number> | null | undefined): number | null {
  if (!cats) return null;
  const vals = Object.values(cats);
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}

/** Public review text must be at least ~10 characters. */
export function validatePublicComment(comment: string): { ok: true; body: string } | { ok: false; error: string } {
  const body = (comment ?? '').trim();
  if (body.length < 10) {
    return { ok: false, error: 'Public review must be at least 10 characters' };
  }
  return { ok: true, body };
}

export function editableUntil(createdAt: Date | string, hours: number): Date {
  const t = new Date(createdAt).getTime();
  return new Date(t + hours * 60 * 60 * 1000);
}

export function isWithinEditWindow(createdAt: Date | string, hours: number, now = new Date()): boolean {
  return now.getTime() <= editableUntil(createdAt, hours).getTime();
}

/** Content moderation for review comments (demo keyword / contact filter). */
export function moderateReviewComment(comment: string): {
  status: 'published' | 'flagged' | 'hidden';
  reason: string | null;
  body: string;
} {
  const body = (comment ?? '').trim();
  if (!body) return { status: 'published', reason: null, body: '' };

  const contact = moderateMessage(body, false);
  if (!contact.ok) {
    return {
      status: 'flagged',
      reason: contact.blockedReason ?? 'Contact info blocked',
      body,
    };
  }

  const abuse = [
    { re: /\b(scam|fraud|کلاهبردار|کلاهبرداری)\b/i, reason: 'Abuse language' },
    { re: /\b(kill|murder|قتل)\b/i, reason: 'Violent language' },
  ];
  for (const { re, reason } of abuse) {
    if (re.test(body)) return { status: 'hidden', reason, body };
  }

  return { status: 'published', reason: null, body };
}

export function mapModerationAction(action: string): 'published' | 'hidden' | 'flagged' | null {
  const a = action.toLowerCase();
  if (a === 'publish' || a === 'published' || a === 'approve') return 'published';
  if (a === 'hide' || a === 'hidden' || a === 'reject') return 'hidden';
  if (a === 'flag' || a === 'flagged') return 'flagged';
  return null;
}
