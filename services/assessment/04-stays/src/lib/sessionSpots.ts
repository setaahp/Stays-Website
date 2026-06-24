import { pool } from '../db.js';

export async function releaseSessionSpot(booking: {
  session_id?: number | null;
  guests?: number;
  booking_kind?: string | null;
}): Promise<void> {
  if (!booking.session_id) return;
  const delta = booking.booking_kind === 'experience' ? Math.max(1, booking.guests ?? 1) : 1;
  await pool.query(
    `UPDATE stays.listing_sessions
     SET spots_booked = GREATEST(0, spots_booked - $1),
         status = CASE
           WHEN status = 'full' AND spots_booked - $1 < capacity THEN 'open'
           ELSE status
         END
     WHERE id = $2`,
    [delta, booking.session_id],
  );
}
