/** عملگرهای مجاز روی فیلدهای JSON (meta سال UPRO، sida2 مدرسه، …) */
export type JsonFieldCriterionOp = 'eq' | 'neq' | 'in' | 'nin' | 'exists' | 'not_exists';

export type JsonFieldCriterion = {
  field: string;
  op: JsonFieldCriterionOp;
  value?: unknown;
};

export type JsonFieldCriteria = JsonFieldCriterion[];

const SAFE_FIELD_RE = /^[a-zA-Z0-9_]+$/;
const SAFE_YEAR_KEY_RE = /^\d{4}$/;

export function assertSafeJsonFieldName(field: string): string {
  const f = String(field ?? '').trim();
  if (!SAFE_FIELD_RE.test(f)) {
    throw new Error(`نام فیلد JSON نامعتبر است: ${field}`);
  }
  return f;
}

export function assertSafeAcademicYearKey(year: string): string {
  const y = String(year ?? '').trim();
  if (!SAFE_YEAR_KEY_RE.test(y)) {
    throw new Error(`کلید سال تحصیلی نامعتبر است: ${year}`);
  }
  return y;
}

function readFieldValue(data: unknown, field: string): unknown {
  if (data == null || typeof data !== 'object' || Array.isArray(data)) return undefined;
  return (data as Record<string, unknown>)[field];
}

function normalizeCompareValues(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v ?? '').trim()).filter(Boolean);
  }
  const s = String(value ?? '').trim();
  return s ? [s] : [];
}

function asNumberOrNull(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const n = Number.parseInt(String(raw ?? '').trim(), 10);
  return Number.isFinite(n) ? n : null;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  const na = asNumberOrNull(a);
  const nb = asNumberOrNull(b);
  if (na != null && nb != null) return na === nb;
  return String(a ?? '').trim() === String(b ?? '').trim();
}

export function matchesJsonFieldCriteria(data: unknown, criteria: JsonFieldCriteria): boolean {
  if (!criteria.length) return true;
  for (const c of criteria) {
    const field = assertSafeJsonFieldName(c.field);
    const raw = readFieldValue(data, field);
    const op = c.op;
    if (op === 'exists') {
      if (raw === undefined || raw === null || String(raw).trim() === '') return false;
      continue;
    }
    if (op === 'not_exists') {
      if (raw !== undefined && raw !== null && String(raw).trim() !== '') return false;
      continue;
    }
    if (op === 'eq') {
      if (!valuesEqual(raw, c.value)) return false;
      continue;
    }
    if (op === 'neq') {
      if (valuesEqual(raw, c.value)) return false;
      continue;
    }
    const allowed = normalizeCompareValues(c.value);
    const inSet =
      allowed.some((v) => valuesEqual(raw, v)) ||
      (asNumberOrNull(raw) != null && allowed.some((v) => asNumberOrNull(raw) === asNumberOrNull(v)));
    if (op === 'in' && !inSet) return false;
    if (op === 'nin' && inSet) return false;
  }
  return true;
}

export function buildJsonbTextExtract(jsonColumn: string, pathSegments: string[]): string {
  if (pathSegments.length === 0) throw new Error('pathSegments خالی است');
  for (const seg of pathSegments) assertSafeJsonFieldName(seg);
  let expr = jsonColumn;
  for (let i = 0; i < pathSegments.length - 1; i++) {
    expr += `->'${pathSegments[i]}'`;
  }
  expr += `->>'${pathSegments[pathSegments.length - 1]}'`;
  return expr;
}

type SqlFragment = { sql: string; bind: unknown[] };

export function sqlConditionForJsonTextExtract(
  extractExpr: string,
  criterion: JsonFieldCriterion,
  bindOffset: number,
): SqlFragment {
  const op = criterion.op;
  const bind: unknown[] = [];
  const ph = () => `$${bindOffset + bind.length}`;

  if (op === 'exists') {
    return {
      sql: `NULLIF(TRIM(COALESCE(${extractExpr}, '')), '') IS NOT NULL`,
      bind,
    };
  }
  if (op === 'not_exists') {
    return {
      sql: `NULLIF(TRIM(COALESCE(${extractExpr}, '')), '') IS NULL`,
      bind,
    };
  }

  const trimmed = `NULLIF(TRIM(COALESCE(${extractExpr}, '')), '')`;

  if (op === 'eq') {
    bind.push(String(criterion.value ?? '').trim());
    return { sql: `${trimmed} = ${ph()}`, bind };
  }
  if (op === 'neq') {
    bind.push(String(criterion.value ?? '').trim());
    return { sql: `${trimmed} IS DISTINCT FROM ${ph()}`, bind };
  }

  const values = normalizeCompareValues(criterion.value);
  if (values.length === 0) throw new Error(`op=${op} نیاز به value دارد`);

  const allNumeric = values.every((v) => asNumberOrNull(v) != null);
  const expr = allNumeric ? `${trimmed}::int` : trimmed;
  const compareValues = allNumeric ? values.map((v) => asNumberOrNull(v)!) : values;
  const phList = compareValues.map((v) => {
    bind.push(v);
    return `$${bindOffset + bind.length - 1}`;
  });
  const inClause = phList.join(', ');
  if (op === 'in') return { sql: `${expr} IN (${inClause})`, bind };
  return { sql: `${expr} NOT IN (${inClause})`, bind };
}

export function buildSqlAndBindForJsonCriteria(
  jsonColumn: string,
  pathPrefix: string[],
  criteria: JsonFieldCriteria,
  bindOffset = 1,
): SqlFragment {
  if (!criteria.length) return { sql: 'TRUE', bind: [] };
  const parts: string[] = [];
  const bind: unknown[] = [];
  let offset = bindOffset;

  for (const c of criteria) {
    const field = assertSafeJsonFieldName(c.field);
    const extract = buildJsonbTextExtract(jsonColumn, [...pathPrefix, field]);
    const frag = sqlConditionForJsonTextExtract(extract, c, offset);
    parts.push(frag.sql);
    bind.push(...frag.bind);
    offset += frag.bind.length;
  }

  return { sql: parts.map((p) => `(${p})`).join(' AND '), bind };
}
