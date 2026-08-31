import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { migrateLegacyWishlists } from './lib/wishlistHelpers.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const { Client } = pg;

export function getDatabaseUrl(): string {
  const url = process.env.STAYS_DATABASE_URL?.trim();
  if (!url) throw new Error('STAYS_DATABASE_URL is required');
  return url;
}

export const pool = new pg.Pool({ connectionString: getDatabaseUrl() });

export async function ensureDatabaseReady(): Promise<void> {
  const url = new URL(getDatabaseUrl());
  const dbName = url.pathname.replace(/^\//, '');
  const adminUrl = new URL(url.toString());
  adminUrl.pathname = '/postgres';

  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rowCount === 0) {
      await admin.query(`CREATE DATABASE ${dbName}`);
      console.log(`[stays] created database ${dbName}`);
    }
  } finally {
    await admin.end();
  }

  const sqlFiles = [
    '../database/schema.sql',
    '../database/reforms_v1.sql',
    '../database/reforms_v2_iran.sql',
    '../database/reforms_v3_auth_tokens.sql',
    '../database/reforms_v4_admin_privilege_review.sql',
    '../database/reforms_v5_listing_wizard_metadata.sql',
  ];
  for (const rel of sqlFiles) {
    const sql = readFileSync(join(__dirname, rel), 'utf8');
    await pool.query(sql);
  }
  await migrateLegacyWishlists();
}

export type UserRow = {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  avatar_url: string | null;
  is_host: boolean;
  created_at: Date;
};

export type ListingRow = {
  id: number;
  host_id: number;
  title: string;
  description: string;
  property_type: string;
  room_type: string;
  privacy_type?: string | null;
  metadata?: Record<string, unknown>;
  city: string;
  country: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  price_per_night: number;
  cleaning_fee: number;
  max_guests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  amenities: string[];
  photos: string[];
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
};
