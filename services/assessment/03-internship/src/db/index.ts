import '../loadEnv.js';
import { Pool, QueryResultRow } from 'pg';

const connectionString = (process.env.INTERNSHIP_DATABASE_URL || '').trim();

export const pool = new Pool(
  connectionString
    ? { connectionString }
    : {
        host: process.env.INTERNSHIP_DB_HOST || 'localhost',
        port: Number(process.env.INTERNSHIP_DB_PORT || '5432'),
        user: process.env.INTERNSHIP_DB_USER || 'postgres',
        password: process.env.INTERNSHIP_DB_PASSWORD || 'postgres',
        database: process.env.INTERNSHIP_DB_NAME || 'internship',
      },
);

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
) {
  return pool.query<T>(text, params);
}

/**
 * جداول گردش‌کار مجوز زمان‌بندی کارورزی/کارآموزی.
 * - پرونده (case) شامل چند آیتم مجوز (items JSONB) مطابق UI مدیر هنرستان.
 * - تاریخچهٔ تصمیم‌ها برای شفافیت/لاگ.
 */
export async function ensureTimingPermissionTables() {
  await query(`
    CREATE SCHEMA IF NOT EXISTS internship;

    CREATE TABLE IF NOT EXISTS internship.timing_permission_cases (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      case_title TEXT NOT NULL DEFAULT '',
      case_description TEXT NOT NULL DEFAULT '',
      manager_id TEXT NOT NULL,
      manager_name TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      flow_key TEXT,
      flow_instance_id TEXT,
      items JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_tpc_manager ON internship.timing_permission_cases (manager_id);
    CREATE INDEX IF NOT EXISTS idx_tpc_status ON internship.timing_permission_cases (status);
    CREATE INDEX IF NOT EXISTS idx_tpc_scope ON internship.timing_permission_cases (province, region);

    CREATE TABLE IF NOT EXISTS internship.timing_permission_history (
      id BIGSERIAL PRIMARY KEY,
      case_id UUID NOT NULL REFERENCES internship.timing_permission_cases(id) ON DELETE CASCADE,
      item_id TEXT,
      actor_id TEXT NOT NULL DEFAULT '',
      actor_role TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      stage INT,
      comment TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_tph_case ON internship.timing_permission_history (case_id);
  `);

  // آینهٔ بیزینسیِ هر instance فلو در DB مختص internship — دقیقاً هم‌تراز با
  // student_pre_registration.parent_cases (یک ردیف به‌ازای هر instance با کلید instance_id،
  // form_data به‌عنوان آینهٔ context، ستون‌های تصمیمِ هر مرحله و tracking_code).
  await query(`
    CREATE TABLE IF NOT EXISTS internship.permit_requests (
      instance_id TEXT PRIMARY KEY,
      flow_key TEXT NOT NULL,
      flow_version INT,
      subject_type TEXT,
      subject_id TEXT,
      case_id UUID,
      item_id TEXT,
      manager_user_id TEXT,
      school TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      period_type TEXT,
      location_scope TEXT,
      course_route TEXT,
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      current_node TEXT,
      form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      submitted_at TIMESTAMP,
      region_decision TEXT,
      region_comment TEXT,
      region_reviewer_user_id TEXT,
      region_decided_at TIMESTAMP,
      province_decision TEXT,
      province_comment TEXT,
      province_reviewer_user_id TEXT,
      province_decided_at TIMESTAMP,
      hq_decision TEXT,
      hq_comment TEXT,
      hq_reviewer_user_id TEXT,
      hq_decided_at TIMESTAMP,
      tracking_code TEXT,
      issued_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_pr_case ON internship.permit_requests (case_id);
    CREATE INDEX IF NOT EXISTS idx_pr_subject ON internship.permit_requests (subject_type, subject_id);
    CREATE INDEX IF NOT EXISTS idx_pr_status ON internship.permit_requests (status);
    CREATE INDEX IF NOT EXISTS idx_pr_node ON internship.permit_requests (current_node);
    CREATE INDEX IF NOT EXISTS idx_pr_scope ON internship.permit_requests (province, region);

    CREATE TABLE IF NOT EXISTS internship.permit_request_events (
      id BIGSERIAL PRIMARY KEY,
      instance_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      from_node TEXT,
      to_node TEXT,
      actor_user_id TEXT,
      actor_role TEXT,
      comment TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_pre_instance ON internship.permit_request_events (instance_id);

    CREATE TABLE IF NOT EXISTS internship.permit_verification_logs (
      id BIGSERIAL PRIMARY KEY,
      verifier_user_id TEXT NOT NULL,
      verifier_role_scope TEXT NOT NULL DEFAULT '',
      query_type TEXT NOT NULL DEFAULT 'manual',
      permit_number TEXT,
      qr_payload TEXT,
      result_status TEXT NOT NULL,
      resolved_instance_id TEXT,
      resolved_case_id UUID,
      resolved_item_id TEXT,
      resolved_school_local_id TEXT,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_pvl_verifier ON internship.permit_verification_logs (verifier_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_pvl_permit ON internship.permit_verification_logs (permit_number);
  `);

  await ensureSidaMajorsTable();
  await ensureAppConfigTable();

  const { ensureMajorInternshipCatalogTable } = await import('../lib/majorInternshipCatalogRepo.js');
  await ensureMajorInternshipCatalogTable();
}

/** تنظیمات بک‌آفیس ستاد (سیاست زمان اجرا، راهنما، پیام بله/شاد، فاز لانچ) */
export async function ensureAppConfigTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.app_config (
      config_key TEXT PRIMARY KEY,
      config_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      description TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
}

/** واژه‌نامه رسمی majorId سیدا — seed از data/major_id.csv */
export async function ensureSidaMajorsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.sida_majors (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      branch TEXT,
      branch_type_id INT,
      group_id INT,
      field_type_id INT,
      stage_type_id INT,
      official_major_id TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_sida_majors_stage ON internship.sida_majors (stage_type_id);
  `);
}
