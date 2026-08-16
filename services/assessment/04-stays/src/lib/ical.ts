/**
 * Minimal iCal parse/build for host calendar sync (assessment sandbox).
 * Pulls VEVENT DTSTART/DTEND (DATE or DATETIME) into blocked night ISO list.
 */

import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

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
    if (!['confirmed', 'checked_in', 'checked_out'].includes(b.status)) continue;
    const uid = `booking-${b.id ?? `${b.check_in}-${b.check_out}`}@stays`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${isoToIcalDate(b.check_in)}`,
      `DTEND;VALUE=DATE:${isoToIcalDate(b.check_out)}`,
      `SUMMARY:${escapeIcalText(`Reserved — ${opts.title}`)}`,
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

const ALLOWED_ICAL_PORTS = new Set([80, 443]);

/** True for RFC1918 / loopback / link-local / ULA / CGNAT-ish ranges. */
export function isBlockedIpAddress(ip: string): boolean {
  const v = ip.trim().toLowerCase();
  if (!v) return true;

  if (v.includes(':')) {
    if (v === '::1') return true;
    if (v.startsWith('fe80:')) return true; // link-local
    // Unique local fc00::/7
    if (v.startsWith('fc') || v.startsWith('fd')) return true;
    // IPv4-mapped ::ffff:a.b.c.d
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mapped?.[1]) return isBlockedIpAddress(mapped[1]);
    return false;
  }

  const parts = v.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  return false;
}

function hostnameLooksLocal(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!h) return true;
  if (h === 'localhost' || h === 'localhost.localdomain') return true;
  if (h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h.endsWith('.lan') || h.endsWith('.home') || h.endsWith('.corp')) return true;
  if (h === 'metadata.google.internal') return true;
  return false;
}

/**
 * Validate host-supplied iCal URL before fetch (SSRF hardening).
 * Only http(s), standard ports, public DNS resolutions.
 */
export async function assertSafeExternalIcalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl ?? '').trim());
  } catch {
    throw new Error('Invalid iCal URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('iCal URL must use http or https');
  }
  if (parsed.username || parsed.password) {
    throw new Error('iCal URL must not include credentials');
  }

  const port = parsed.port
    ? Number(parsed.port)
    : parsed.protocol === 'https:'
      ? 443
      : 80;
  if (!ALLOWED_ICAL_PORTS.has(port)) {
    throw new Error('iCal URL must use port 80 or 443');
  }

  const hostname = parsed.hostname;
  if (hostnameLooksLocal(hostname)) {
    throw new Error('iCal URL host is not allowed');
  }

  const literalIp = isIP(hostname);
  if (literalIp) {
    if (isBlockedIpAddress(hostname)) {
      throw new Error('iCal URL resolves to a private or reserved address');
    }
    return parsed;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error('iCal URL host could not be resolved');
  }
  if (!records.length) {
    throw new Error('iCal URL host could not be resolved');
  }
  for (const rec of records) {
    if (isBlockedIpAddress(rec.address)) {
      throw new Error('iCal URL resolves to a private or reserved address');
    }
  }

  return parsed;
}

export async function fetchExternalIcal(url: string): Promise<string> {
  const safe = await assertSafeExternalIcalUrl(url);
  const res = await fetch(safe.toString(), {
    headers: { Accept: 'text/calendar, text/plain, */*' },
    signal: AbortSignal.timeout(15_000),
    redirect: 'error',
  });
  if (!res.ok) throw new Error(`iCal fetch failed (${res.status})`);
  const text = await res.text();
  if (text.length > 2_000_000) {
    throw new Error('iCal response too large');
  }
  return text;
}
