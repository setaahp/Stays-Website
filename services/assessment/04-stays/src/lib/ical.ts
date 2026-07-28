/**
 * Minimal iCal parse/build for host calendar sync (assessment sandbox).
 * Pulls VEVENT DTSTART/DTEND (DATE or DATETIME) into blocked night ISO list.
 */

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function isoToIcalDate(iso: string): string {
  return iso.replace(/-/g, '');
}

/** Parse YYYYMMDD or YYYYMMDDTHHMMSS(Z) → YYYY-MM-DD */
export function icalDateToIso(raw: string): string | null {
  const m = raw.trim().match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y!, m! - 1, d! + days);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

/** Nights occupied by [start, end) — Airbnb-style checkout free. */
export function nightsInRange(checkIn: string, checkOut: string): string[] {
  const out: string[] = [];
  let cur = checkIn;
  while (cur < checkOut) {
    out.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return out;
}

function unfoldIcal(text: string): string {
  return text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
}

function extractProp(block: string, name: string): string | null {
  const re = new RegExp(`^${name}[^:]*:(.+)$`, 'im');
  const m = block.match(re);
  return m?.[1]?.trim() ?? null;
}

export type ParsedIcalEvent = { start: string; end: string; summary?: string };

export function parseIcalEvents(ics: string): ParsedIcalEvent[] {
  const text = unfoldIcal(ics);
  const events: ParsedIcalEvent[] = [];
  const parts = text.split(/BEGIN:VEVENT/i).slice(1);
  for (const part of parts) {
    const block = part.split(/END:VEVENT/i)[0] ?? '';
    const startRaw = extractProp(block, 'DTSTART');
    let endRaw = extractProp(block, 'DTEND');
    if (!startRaw) continue;
    const start = icalDateToIso(startRaw);
    if (!start) continue;
    let end = endRaw ? icalDateToIso(endRaw) : null;
    // All-day events: if no DTEND, treat as single day; if DTEND missing for timed, +1 day
    if (!end) end = addDaysIso(start, 1);
    // Some feeds use inclusive end for all-day — if end == start, bump one day
    if (end === start) end = addDaysIso(start, 1);
    const summary = extractProp(block, 'SUMMARY') ?? undefined;
    events.push({ start, end, summary });
  }
  return events;
}

export function eventsToBlockedNights(events: ParsedIcalEvent[]): string[] {
  const set = new Set<string>();
  for (const ev of events) {
    for (const n of nightsInRange(ev.start, ev.end)) set.add(n);
  }
  return [...set].sort();
}

export type ExportBooking = {
  check_in: string;
  check_out: string;
  status: string;
  guest_name?: string;
  id?: number;
};

export function buildListingIcal(opts: {
  listingId: number;
  title: string;
  blockedDates: string[];
  bookings: ExportBooking[];
  prodId?: string;
}): string {
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${opts.prodId ?? '-//Sabat Stays//Host Calendar//EN'}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const b of opts.bookings) {
    if (!['confirmed', 'paid', 'in_stay', 'checked_in', 'reserved'].includes(b.status)) continue;
    const uid = `booking-${b.id ?? `${b.check_in}-${b.check_out}`}@stays`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${isoToIcalDate(b.check_in)}`,
      `DTEND;VALUE=DATE:${isoToIcalDate(b.check_out)}`,
      `SUMMARY:${escapeIcalText(b.guest_name ? `Reserved — ${b.guest_name}` : `Reserved — ${opts.title}`)}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }

  // Collapse consecutive blocked nights into ranges
  const sorted = [...new Set(opts.blockedDates)].sort();
  let i = 0;
  while (i < sorted.length) {
    const start = sorted[i]!;
    let end = addDaysIso(start, 1);
    let j = i + 1;
    while (j < sorted.length && sorted[j] === end) {
      end = addDaysIso(end, 1);
      j++;
    }
    lines.push(
      'BEGIN:VEVENT',
      `UID:block-${start}-${end}@listing-${opts.listingId}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${isoToIcalDate(start)}`,
      `DTEND;VALUE=DATE:${isoToIcalDate(end)}`,
      `SUMMARY:${escapeIcalText(`Blocked — ${opts.title}`)}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
    i = j;
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

function escapeIcalText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export async function fetchExternalIcal(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { Accept: 'text/calendar, text/plain, */*' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`iCal fetch failed (${res.status})`);
  return res.text();
}
