import type { MajorsByGrade } from '../integrations/meduSida/schoolCapacity.js';
import { query } from '../db/index.js';
import {
  loadMajorInternshipHoursCsvRows,
  resolveCatalogLabelsWithSida,
  type MajorInternshipCatalogCsvRow,
} from './majorInternshipCatalogCsv.js';
import { getSidaMajorLabelsByIds } from './sidaMajorsRepo.js';

export interface MajorInternshipCatalogRecord {
  sidaMajorId: string;
  professionalGroupKey: string;
  professionalGroupLabel: string;
  occupationalFieldKey: string;
  occupationalFieldLabel: string;
  majorTitle: string;
  internshipHours: number;
  sortOrder: number;
}

export interface VocationalGroupOption {
  key: string;
  label: string;
}

export interface VocationalFieldOption {
  key: string;
  label: string;
  groupKey: string;
}

export interface EnrichedMajorOption {
  majorId: string;
  capacity: number;
  professionalGroupKey: string;
  professionalGroupLabel: string;
  occupationalFieldKey: string;
  occupationalFieldLabel: string;
  majorTitle: string;
  internshipHours: number;
  label: string;
}

export interface VocationalTreeByGrade {
  groups: VocationalGroupOption[];
  fieldsByGroup: Record<string, VocationalFieldOption[]>;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function ensureMajorInternshipCatalogTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS internship.major_internship_catalog (
      sida_major_id TEXT PRIMARY KEY,
      professional_group_key TEXT NOT NULL,
      professional_group_label TEXT NOT NULL DEFAULT '',
      occupational_field_key TEXT NOT NULL,
      occupational_field_label TEXT NOT NULL DEFAULT '',
      major_title TEXT NOT NULL DEFAULT '',
      internship_hours INT NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_mic_group_key
      ON internship.major_internship_catalog (professional_group_key);
    CREATE INDEX IF NOT EXISTS idx_mic_field_key
      ON internship.major_internship_catalog (occupational_field_key);
    CREATE INDEX IF NOT EXISTS idx_mic_group_field
      ON internship.major_internship_catalog (professional_group_key, occupational_field_key);
  `);
}

export async function countMajorInternshipCatalogRows(): Promise<number> {
  const res = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM internship.major_internship_catalog`,
  );
  return Number(res.rows[0]?.count || 0);
}

export async function seedMajorInternshipCatalogFromCsv(opts?: { force?: boolean }) {
  await ensureMajorInternshipCatalogTable();
  const existing = await countMajorInternshipCatalogRows();
  if (existing > 0 && !opts?.force) {
    return { skipped: true as const, inserted: 0 };
  }

  const rawRows = await loadMajorInternshipHoursCsvRows();
  const majorIds = rawRows.map((r) => r.sidaMajorId);
  const sidaLabels = await getSidaMajorLabelsByIds(majorIds);
  const rows = resolveCatalogLabelsWithSida(rawRows, sidaLabels);

  let inserted = 0;
  for (const row of rows) {
    const majorTitle = row.majorTitle;
    await query(
      `INSERT INTO internship.major_internship_catalog (
         sida_major_id,
         professional_group_key,
         professional_group_label,
         occupational_field_key,
         occupational_field_label,
         major_title,
         internship_hours,
         sort_order,
         updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (sida_major_id) DO UPDATE SET
         professional_group_key = EXCLUDED.professional_group_key,
         professional_group_label = EXCLUDED.professional_group_label,
         occupational_field_key = EXCLUDED.occupational_field_key,
         occupational_field_label = EXCLUDED.occupational_field_label,
         major_title = EXCLUDED.major_title,
         internship_hours = EXCLUDED.internship_hours,
         sort_order = EXCLUDED.sort_order,
         updated_at = NOW()`,
      [
        row.sidaMajorId,
        row.professionalGroupKey,
        row.professionalGroupLabel,
        row.occupationalFieldKey,
        row.occupationalFieldLabel,
        majorTitle,
        row.internshipHours,
        row.sortOrder,
      ],
    );
    inserted += 1;
  }

  return { skipped: false as const, inserted };
}

export async function getMajorInternshipCatalogByIds(
  majorIds: string[],
): Promise<Record<string, MajorInternshipCatalogRecord>> {
  const uniq = Array.from(new Set(majorIds.map(str).filter(Boolean)));
  if (!uniq.length) return {};

  const res = await query<{
    sida_major_id: string;
    professional_group_key: string;
    professional_group_label: string;
    occupational_field_key: string;
    occupational_field_label: string;
    major_title: string;
    internship_hours: number;
    sort_order: number;
  }>(
    `SELECT sida_major_id, professional_group_key, professional_group_label,
            occupational_field_key, occupational_field_label, major_title,
            internship_hours, sort_order
     FROM internship.major_internship_catalog
     WHERE sida_major_id = ANY($1::text[])`,
    [uniq],
  );

  const out: Record<string, MajorInternshipCatalogRecord> = {};
  for (const row of res.rows) {
    out[row.sida_major_id] = {
      sidaMajorId: row.sida_major_id,
      professionalGroupKey: row.professional_group_key,
      professionalGroupLabel: row.professional_group_label,
      occupationalFieldKey: row.occupational_field_key,
      occupationalFieldLabel: row.occupational_field_label,
      majorTitle: row.major_title,
      internshipHours: Number(row.internship_hours),
      sortOrder: Number(row.sort_order),
    };
  }
  return out;
}

function buildVocationalTree(
  enrichedByGrade: Record<string, EnrichedMajorOption[]>,
): Record<string, VocationalTreeByGrade> {
  const out: Record<string, VocationalTreeByGrade> = {};
  for (const [grade, majors] of Object.entries(enrichedByGrade)) {
    const groupMap = new Map<string, VocationalGroupOption>();
    const fieldsByGroup: Record<string, Map<string, VocationalFieldOption>> = {};

    for (const m of majors) {
      if (!groupMap.has(m.professionalGroupKey)) {
        groupMap.set(m.professionalGroupKey, {
          key: m.professionalGroupKey,
          label: m.professionalGroupLabel,
        });
      }
      fieldsByGroup[m.professionalGroupKey] ||= new Map();
      if (!fieldsByGroup[m.professionalGroupKey].has(m.occupationalFieldKey)) {
        fieldsByGroup[m.professionalGroupKey].set(m.occupationalFieldKey, {
          key: m.occupationalFieldKey,
          label: m.occupationalFieldLabel,
          groupKey: m.professionalGroupKey,
        });
      }
    }

    out[grade] = {
      groups: Array.from(groupMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'fa')),
      fieldsByGroup: Object.fromEntries(
        Object.entries(fieldsByGroup).map(([groupKey, fieldMap]) => [
          groupKey,
          Array.from(fieldMap.values()).sort((a, b) => a.label.localeCompare(b.label, 'fa')),
        ]),
      ),
    };
  }
  return out;
}

export async function enrichMajorsByGradeWithCatalog(
  majorsByGrade: MajorsByGrade,
  majorLabels: Record<string, string>,
): Promise<{
  majorsByGrade: Record<string, EnrichedMajorOption[]>;
  vocationalTreeByGrade: Record<string, VocationalTreeByGrade>;
  catalogByMajorId: Record<string, MajorInternshipCatalogRecord>;
}> {
  const allMajorIds: string[] = [];
  for (const list of Object.values(majorsByGrade)) {
    for (const row of list) {
      allMajorIds.push(str(row.majorId));
    }
  }
  const catalogByMajorId = await getMajorInternshipCatalogByIds(allMajorIds);

  const enrichedByGrade: Record<string, EnrichedMajorOption[]> = {};
  const enrichedCatalogByMajorId: Record<string, MajorInternshipCatalogRecord> = {};
  for (const [grade, list] of Object.entries(majorsByGrade)) {
    enrichedByGrade[grade] = list
      .map((row) => {
        const majorId = str(row.majorId);
        const catalog = catalogByMajorId[majorId];
        if (!catalog) return null;
        const majorTitle = catalog.majorTitle || majorLabels[majorId] || `رشته ${majorId}`;
        const hours = catalog.internshipHours;
        enrichedCatalogByMajorId[majorId] = catalog;
        return {
          majorId,
          capacity: Number(row.capacity || 0),
          professionalGroupKey: catalog.professionalGroupKey,
          professionalGroupLabel: catalog.professionalGroupLabel,
          occupationalFieldKey: catalog.occupationalFieldKey,
          occupationalFieldLabel: catalog.occupationalFieldLabel,
          majorTitle,
          internshipHours: hours,
          label: `${majorTitle}${hours ? ` — ${hours} ساعت` : ''}`,
        };
      })
      .filter((row): row is EnrichedMajorOption => row !== null)
      .sort((a, b) => a.label.localeCompare(b.label, 'fa'));
  }

  return {
    majorsByGrade: enrichedByGrade,
    vocationalTreeByGrade: buildVocationalTree(enrichedByGrade),
    catalogByMajorId: enrichedCatalogByMajorId,
  };
}
