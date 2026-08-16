/**
 * Listing authorization: owner (listings.host_id) OR listing_members.
 * users.is_host is NOT an authorization source.
 */
import type pg from 'pg';
import { pool } from '../db.js';

type Queryable = pg.Pool | pg.PoolClient;

export type ListingMemberRole = 'owner' | 'calendar' | 'messages';

export async function isListingOwner(
  listingId: number,
  userId: number,
  client: Queryable = pool,
): Promise<boolean> {
  const row = await client.query(
    `SELECT 1 FROM stays.listings WHERE id = $1 AND host_id = $2`,
    [listingId, userId],
  );
  return (row.rowCount ?? 0) > 0;
}

export async function getListingMembership(
  listingId: number,
  userId: number,
  client: Queryable = pool,
): Promise<{ role: ListingMemberRole; permissions: Record<string, unknown> } | null> {
  const row = await client.query(
    `SELECT role, permissions FROM stays.listing_members
     WHERE listing_id = $1 AND user_id = $2`,
    [listingId, userId],
  );
  if (!row.rows[0]) return null;
  return {
    role: String(row.rows[0].role) as ListingMemberRole,
    permissions: (row.rows[0].permissions as Record<string, unknown>) ?? {},
  };
}

export async function canManageListing(
  listingId: number,
  userId: number,
  opts?: { role?: ListingMemberRole | ListingMemberRole[] },
  client: Queryable = pool,
): Promise<boolean> {
  if (await isListingOwner(listingId, userId, client)) return true;
  const member = await getListingMembership(listingId, userId, client);
  if (!member) return false;
  if (!opts?.role) return true;
  const allowed = Array.isArray(opts.role) ? opts.role : [opts.role];
  return allowed.includes(member.role) || member.role === 'owner';
}

export async function assertCanManageListing(
  listingId: number,
  userId: number,
  opts?: { role?: ListingMemberRole | ListingMemberRole[] },
): Promise<void> {
  const ok = await canManageListing(listingId, userId, opts);
  if (!ok) {
    const err = new Error('Forbidden');
    (err as Error & { code?: string }).code = 'FORBIDDEN';
    throw err;
  }
}

export async function ensureOwnerMembership(
  listingId: number,
  hostId: number,
  client: Queryable = pool,
): Promise<void> {
  await client.query(
    `INSERT INTO stays.listing_members (listing_id, user_id, role, accepted_at)
     VALUES ($1, $2, 'owner', NOW())
     ON CONFLICT (listing_id, user_id) DO UPDATE
       SET role = CASE
         WHEN stays.listing_members.role = 'owner' THEN 'owner'
         ELSE stays.listing_members.role
       END`,
    [listingId, hostId],
  );
}

export async function acceptCohostInvite(input: {
  token: string;
  userId: number;
  userEmail: string;
}): Promise<{ listing_id: number; role: string }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const inv = await client.query(
      `SELECT * FROM stays.cohost_invites
       WHERE token = $1
       FOR UPDATE`,
      [input.token],
    );
    const row = inv.rows[0];
    if (!row) throw Object.assign(new Error('Invite not found'), { code: 'NOT_FOUND' });
    if (String(row.status) === 'accepted') {
      await client.query('COMMIT');
      return { listing_id: Number(row.listing_id), role: String(row.role) };
    }
    if (String(row.status) !== 'sent' && String(row.status) !== 'pending') {
      throw Object.assign(new Error('Invite not active'), { code: 'INVALID_STATE' });
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await client.query(`UPDATE stays.cohost_invites SET status = 'expired' WHERE id = $1`, [
        row.id,
      ]);
      await client.query('COMMIT');
      throw Object.assign(new Error('Invite expired'), { code: 'EXPIRED' });
    }
    const email = String(row.email).toLowerCase();
    if (email !== input.userEmail.trim().toLowerCase()) {
      throw Object.assign(new Error('Invite email mismatch'), { code: 'FORBIDDEN' });
    }
    const role = String(row.role);
    if (role !== 'calendar' && role !== 'messages') {
      throw Object.assign(new Error('Invalid role'), { code: 'INVALID_STATE' });
    }
    await client.query(
      `INSERT INTO stays.listing_members (
         listing_id, user_id, role, accepted_at, created_from_invite_id
       ) VALUES ($1, $2, $3, NOW(), $4)
       ON CONFLICT (listing_id, user_id) DO UPDATE
         SET role = EXCLUDED.role,
             created_from_invite_id = COALESCE(
               stays.listing_members.created_from_invite_id, EXCLUDED.created_from_invite_id
             )`,
      [row.listing_id, input.userId, role, row.id],
    );
    await client.query(
      `UPDATE stays.cohost_invites
       SET status = 'accepted', invitee_user_id = $2
       WHERE id = $1`,
      [row.id, input.userId],
    );
    await client.query('COMMIT');
    return { listing_id: Number(row.listing_id), role };
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}
