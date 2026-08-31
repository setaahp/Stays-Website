import type { Listing } from '../api/client';
import type { WizardFlowKind } from './wizardApiAdapter';
import {
  becomePublishInputToListingBody,
  createListingSession,
  publishListing,
  saveListingDraft,
  sessionToBecomePublishInput,
  sessionToSaveDraftBody,
} from './wizardApiAdapter';

export type BecomeOffering = 'home' | 'experience' | 'service';

export type BecomeExperienceSessionDraft = {
  startsAt: string;
  durationMinutes: number;
  label: string;
  repeatWeekly?: boolean;
  repeatWeeks?: number;
};

/** Weekly business-hours row from ServiceAvailabilityPage (`svc_availability`). */
export type ServiceHoursEntry = {
  days: number[];
  fromMinutes: number;
  toMinutes: number;
};

export type BecomePublishInput = {
  offering: BecomeOffering;
  title: string;
  description?: string;
  city?: string;
  country?: string;
  address?: string;
  property_type?: string;
  room_type?: string;
  max_guests?: number;
  bedrooms?: number;
  beds?: number;
  baths?: number;
  price_per_night?: number;
  instant_book?: boolean;
  amenities?: string[];
  photos: import('./uploadMedia').HostPhoto[];
  category?: string;
  subcategory?: string;
  extra_notes?: string;
  /** Bookable future sessions — required for experience publish. */
  sessions?: BecomeExperienceSessionDraft[];
  /** Experience agenda steps — maps to offering_profile.what_youll_do. */
  what_youll_do?: Array<{ title: string; description: string; photo_url?: string | null }>;
  /** Service weekly hours — expanded into listing_sessions on publish. */
  serviceAvailability?: ServiceHoursEntry[];
};

/** Expand wizard activities into listing_sessions rows (ISO timestamps). */
export function expandExperienceSessions(
  drafts: BecomeExperienceSessionDraft[],
  now = Date.now(),
): Array<{ starts_at: string; ends_at: string; label: string }> {
  const out: Array<{ starts_at: string; ends_at: string; label: string }> = [];
  for (const s of drafts) {
    const start = new Date(s.startsAt);
    if (Number.isNaN(start.getTime()) || start.getTime() <= now) continue;
    const weeks = s.repeatWeekly ? Math.min(12, Math.max(1, Number(s.repeatWeeks) || 4)) : 1;
    const durationMs = Math.max(5, Number(s.durationMinutes) || 60) * 60 * 1000;
    const label = s.label.trim() || 'Session';
    for (let w = 0; w < weeks; w += 1) {
      const st = new Date(start.getTime() + w * 7 * 24 * 60 * 60 * 1000);
      out.push({
        starts_at: st.toISOString(),
        ends_at: new Date(st.getTime() + durationMs).toISOString(),
        label,
      });
    }
  }
  return out;
}

const TEHRAN_TZ = 'Asia/Tehran';
const SERVICE_HORIZON_WEEKS = 3;
const IRAN_DAY_LABELS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getTehranYmd(date: Date): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: num('year'), m: num('month'), d: num('day') };
}

/** Wall-clock time in Asia/Tehran → UTC Date (+03:30, no DST). */
function tehranWallToUtc(y: number, m: number, d: number, minutesFromMidnight: number): Date {
  const hh = Math.floor(minutesFromMidnight / 60);
  const mm = minutesFromMidnight % 60;
  return new Date(`${y}-${pad2(m)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}:00+03:30`);
}

function addTehranCalendarDays(
  ymd: { y: number; m: number; d: number },
  addDays: number,
): { y: number; m: number; d: number } {
  const noon = tehranWallToUtc(ymd.y, ymd.m, ymd.d, 12 * 60);
  return getTehranYmd(new Date(noon.getTime() + addDays * 24 * 60 * 60 * 1000));
}

/** JS weekday (Sun=0) in Tehran for a Tehran calendar day. */
function tehranJsWeekday(ymd: { y: number; m: number; d: number }): number {
  const utc = tehranWallToUtc(ymd.y, ymd.m, ymd.d, 12 * 60);
  const wd = new Intl.DateTimeFormat('en-US', {
    timeZone: TEHRAN_TZ,
    weekday: 'short',
  }).format(utc);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[wd] ?? 0;
}

/** Iran UI weekday (Sat=0 … Fri=6) ↔ JS getDay. */
function iranWeekdayFromJs(jsDay: number): number {
  return (jsDay + 1) % 7;
}

function formatMinutesLabel(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

/**
 * Normalize wizard `svc_availability` JSON into hours entries.
 * UI shape: `[{ days: number[], fromMinutes, toMinutes }, ...]`
 */
export function normalizeServiceAvailability(raw: unknown): ServiceHoursEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ServiceHoursEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const daysRaw = row.days;
    const fromMinutes = Number(row.fromMinutes);
    const toMinutes = Number(row.toMinutes);
    if (!Array.isArray(daysRaw) || !Number.isFinite(fromMinutes) || !Number.isFinite(toMinutes)) {
      continue;
    }
    if (fromMinutes >= toMinutes) continue;
    const days = daysRaw
      .map((d) => Number(d))
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
    if (days.length === 0) continue;
    out.push({ days: [...new Set(days)], fromMinutes, toMinutes });
  }
  return out;
}

/**
 * Expand service weekly business hours into concrete listing_sessions for the next 3 weeks
 * (Asia/Tehran). One session per matching calendar day per unique starts_at (dedupes overlaps).
 */
export function expandServiceAvailabilityToSessions(
  entries: ServiceHoursEntry[],
  opts?: { weeksAhead?: number; now?: Date },
): Array<{ starts_at: string; ends_at: string; label: string }> {
  const now = opts?.now ?? new Date();
  const weeks = Math.max(1, Math.min(8, opts?.weeksAhead ?? SERVICE_HORIZON_WEEKS));
  const horizonDays = weeks * 7;
  const normalized = normalizeServiceAvailability(entries);
  if (normalized.length === 0) return [];

  const byStart = new Map<string, { starts_at: string; ends_at: string; label: string }>();
  const todayTehran = getTehranYmd(now);

  for (let i = 0; i < horizonDays; i += 1) {
    const dayYmd = addTehranCalendarDays(todayTehran, i);
    const iranDow = iranWeekdayFromJs(tehranJsWeekday(dayYmd));

    for (const entry of normalized) {
      if (!entry.days.includes(iranDow)) continue;
      const start = tehranWallToUtc(dayYmd.y, dayYmd.m, dayYmd.d, entry.fromMinutes);
      const end = tehranWallToUtc(dayYmd.y, dayYmd.m, dayYmd.d, entry.toMinutes);
      if (start.getTime() <= now.getTime()) continue;
      if (end.getTime() <= start.getTime()) continue;

      const starts_at = start.toISOString();
      if (byStart.has(starts_at)) continue;

      const dayLabel = IRAN_DAY_LABELS[iranDow] ?? 'سانس';
      const label = `${dayLabel} ${formatMinutesLabel(entry.fromMinutes)}–${formatMinutesLabel(entry.toMinutes)}`;
      byStart.set(starts_at, {
        starts_at,
        ends_at: end.toISOString(),
        label,
      });
    }
  }

  return [...byStart.values()].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

const SERVICE_AVAILABILITY_REQUIRED_MSG =
  'ساخت سانس ممکن نشد: ساعات کاری سرویس خالی است یا در ۳ هفته آینده روز معتبری ندارد. لطفاً مرحله دسترس‌پذیری را تکمیل کنید.';

/** Prevents overlapping saveListingDraft+publish (double-click would create two listings). */
let publishInFlight = false;

/** Save draft then publish — best-effort mapping from become-host wizards. */
export async function publishBecomeListing(
  input: BecomePublishInput,
  options?: {
    listingId?: number | null;
    flow?: WizardFlowKind;
    session?: Record<string, string>;
  },
): Promise<Listing> {
  if (publishInFlight) {
    throw new Error('انتشار در حال انجام است — لطفاً صبر کنید.');
  }
  publishInFlight = true;
  try {
    return await publishBecomeListingInner(input, options);
  } finally {
    publishInFlight = false;
  }
}

/** Publish from page-wizard sessionStorage snapshot (after optional server draft id). */
export async function publishWizardSession(
  flow: WizardFlowKind,
  session: Record<string, string>,
  listingId?: number | null,
): Promise<Listing> {
  const input = sessionToBecomePublishInput(flow, session);
  return publishBecomeListing(input, { listingId, flow, session });
}

async function publishBecomeListingInner(
  input: BecomePublishInput,
  options?: {
    listingId?: number | null;
    flow?: WizardFlowKind;
    session?: Record<string, string>;
  },
): Promise<Listing> {
  const body =
    options?.flow && options.session
      ? sessionToSaveDraftBody(options.flow, options.session, {
          listingId: options.listingId ?? null,
        })
      : (() => {
          const draftBody = becomePublishInputToListingBody(input);
          if (options?.listingId) draftBody.id = options.listingId;
          return draftBody;
        })();

  const draft = await saveListingDraft(body);
  const listing = draft.data;
  if (!listing?.id) throw new Error('ثبت پیش‌نویس ناموفق بود');

  if (input.offering === 'experience') {
    const sessions = expandExperienceSessions(input.sessions ?? []);
    if (sessions.length === 0) {
      throw new Error('حداقل یک سانس آینده قبل از انتشار لازم است.');
    }
    let created = 0;
    for (const sess of sessions) {
      try {
        await createListingSession(listing.id, {
          ...sess,
          capacity: input.max_guests,
        });
        created += 1;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (/duplicate|unique|already/i.test(msg)) continue;
        throw e;
      }
    }
    if (created === 0) {
      throw new Error('حداقل یک سانس آینده قبل از انتشار لازم است.');
    }
  }

  if (input.offering === 'service') {
    const fromInput = normalizeServiceAvailability(input.serviceAvailability ?? []);
    let fromSession: ServiceHoursEntry[] = [];
    if (options?.session) {
      try {
        const raw = options.session['svc_availability'];
        if (raw) fromSession = normalizeServiceAvailability(JSON.parse(raw));
      } catch {
        fromSession = [];
      }
    }
    if (fromSession.length === 0 && input.extra_notes) {
      try {
        const notes = JSON.parse(input.extra_notes) as { availability?: unknown };
        fromSession = normalizeServiceAvailability(notes.availability);
      } catch {
        /* ignore */
      }
    }
    const hours = fromInput.length > 0 ? fromInput : fromSession;
    const sessions = expandServiceAvailabilityToSessions(hours);
    if (sessions.length === 0) {
      throw new Error(SERVICE_AVAILABILITY_REQUIRED_MSG);
    }
    let created = 0;
    for (const sess of sessions) {
      try {
        await createListingSession(listing.id, {
          ...sess,
          capacity: 1,
        });
        created += 1;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (/duplicate|unique|already/i.test(msg)) {
          created += 1;
          continue;
        }
        throw e;
      }
    }
    if (created === 0) {
      throw new Error(SERVICE_AVAILABILITY_REQUIRED_MSG);
    }
  }

  const published = await publishListing(listing.id);
  return published.data;
}

export { sessionToBecomePublishInput } from './wizardApiAdapter';
