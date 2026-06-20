import pg from 'pg';

const { Client } = pg;

const connectionString = (process.env.INTERNSHIP_DATABASE_URL || '').trim();

function targetDatabaseName(): string {
  if (connectionString) {
    try {
      const u = new URL(connectionString.replace(/^postgres(ql)?:\/\//i, 'http://'));
      const name = decodeURIComponent((u.pathname || '/').replace(/^\//, '').split('/')[0] || '');
      return name || 'internship';
    } catch {
      return 'internship';
    }
  }
  return process.env.INTERNSHIP_DB_NAME || 'internship';
}

function adminDatabaseName(): string {
  return (process.env.INTERNSHIP_ADMIN_DATABASE || 'postgres').trim();
}

/**
 * اگر دیتابیس مقصد وجود نداشته باشد، با اتصال به دیتابیس نگهدار (پیش‌فرض postgres) آن را می‌سازد.
 * با `INTERNSHIP_AUTO_CREATE_DATABASE=0` غیرفعال می‌شود.
 */
export async function ensureTargetDatabaseExists(): Promise<void> {
  if (process.env.INTERNSHIP_AUTO_CREATE_DATABASE === '0') return;
  if (connectionString) return;

  const dbName = targetDatabaseName();
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`نام دیتابیس نامعتبر است: ${dbName}`);
  }
  const adminDb = adminDatabaseName();
  if (!/^[a-zA-Z0-9_]+$/.test(adminDb)) {
    throw new Error(`نام دیتابیس ادمین نامعتبر است: ${adminDb}`);
  }

  const client = new Client({
    host: process.env.INTERNSHIP_DB_HOST || 'localhost',
    port: Number(process.env.INTERNSHIP_DB_PORT || '5432'),
    user: process.env.INTERNSHIP_DB_USER || 'postgres',
    password: process.env.INTERNSHIP_DB_PASSWORD || 'postgres',
    database: adminDb,
  });

  await client.connect();
  try {
    const r = await client.query<{ exists: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AS exists`,
      [dbName],
    );
    if (!r.rows[0]?.exists) {
      const quoted = `"${dbName.replace(/"/g, '""')}"`;
      await client.query(`CREATE DATABASE ${quoted}`);
      console.log(`[internship] Created database "${dbName}"`);
    }
  } finally {
    await client.end();
  }
}
