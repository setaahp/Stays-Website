import { query } from '../db/index.js';
import type { MajorsByGrade } from '../integrations/meduSida/schoolCapacity.js';
import { loadMajorIdCsvRows, type SidaMajorCsvRow } from './sidaMajorsCsv.js';

export interface SidaMajorRecord {
  id: string;
  title: string;
  branch: string;
  branchTypeId: number | null;
  groupId: number | null;
  fieldTypeId: number | null;
  stageTypeId: number | null;
  officialMajorId: string | null;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function countSidaMajors(): Promise<number> {
  const res = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM internship.sida_majors`,
  );
  return parseInt(res.rows[0]?.count || '0', 10) || 0;
}

export async function seedSidaMajorsFromCsv(force = false): Promise<{ inserted: number; skipped: boolean }> {
  const existing = await countSidaMajors();
  if (existing > 0 && !force) {
    return { inserted: 0, skipped: true };
  }

  const rows = await loadMajorIdCsvRows();
  const chunkSize = 200;
  let inserted = 0;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const values: unknown[] = [];
    const placeholders: string[] = [];

    chunk.forEach((r, idx) => {
      const base = idx * 8;
      placeholders.push(
        `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8})`,
      );
      values.push(
        r.id,
        r.title,
        r.branch || null,
        r.branchTypeId,
        r.group,
        r.fieldTypeId,
        r.stageTypeId,
        r.officialMajorId,
      );
    });

    await query(
      `INSERT INTO internship.sida_majors (
         id, title, branch, branch_type_id, group_id, field_type_id, stage_type_id, official_major_id
       ) VALUES ${placeholders.join(', ')}
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         branch = EXCLUDED.branch,
         branch_type_id = EXCLUDED.branch_type_id,
         group_id = EXCLUDED.group_id,
         field_type_id = EXCLUDED.field_type_id,
         stage_type_id = EXCLUDED.stage_type_id,
         official_major_id = EXCLUDED.official_major_id,
         updated_at = NOW()`,
      values,
    );
    inserted += chunk.length;
  }

  return { inserted, skipped: false };
}

export function collectMajorIdsFromMajorsByGrade(majorsByGrade: MajorsByGrade): string[] {
  const ids = new Set<string>();
  for (const list of Object.values(majorsByGrade)) {
    for (const row of list) {
      const id = str(row.majorId);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

export async function getSidaMajorLabelsByIds(ids: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(ids.map((id) => str(id)).filter(Boolean))];
  const out: Record<string, string> = {};
  if (!uniq.length) return out;

  const chunkSize = 500;
  for (let i = 0; i < uniq.length; i += chunkSize) {
    const chunk = uniq.slice(i, i + chunkSize);
    const res = await query<{ id: string; title: string }>(
      `SELECT id, title FROM internship.sida_majors WHERE id = ANY($1::text[])`,
      [chunk],
    );
    for (const row of res.rows) {
      out[str(row.id)] = str(row.title);
    }
  }

  for (const id of uniq) {
    if (!out[id]) out[id] = `رشته ${id}`;
  }

  return out;
}

export async function getSidaMajorRecordsByIds(ids: string[]): Promise<Record<string, SidaMajorRecord>> {
  const uniq = [...new Set(ids.map((id) => str(id)).filter(Boolean))];
  const out: Record<string, SidaMajorRecord> = {};
  if (!uniq.length) return out;

  const res = await query<{
    id: string;
    title: string;
    branch: string | null;
    branch_type_id: number | null;
    group_id: number | null;
    field_type_id: number | null;
    stage_type_id: number | null;
    official_major_id: string | null;
  }>(`SELECT id, title, branch, branch_type_id, group_id, field_type_id, stage_type_id, official_major_id
      FROM internship.sida_majors WHERE id = ANY($1::text[])`, [uniq]);

  for (const row of res.rows) {
    out[str(row.id)] = {
      id: str(row.id),
      title: str(row.title),
      branch: str(row.branch),
      branchTypeId: row.branch_type_id,
      groupId: row.group_id,
      fieldTypeId: row.field_type_id,
      stageTypeId: row.stage_type_id,
      officialMajorId: row.official_major_id,
    };
  }
  return out;
}

export type { SidaMajorCsvRow };
