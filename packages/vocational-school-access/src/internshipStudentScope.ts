export type InternshipStudentProfileScope = {
  academicYear: string;
  branch: string;
  meta: Array<{ field: string; op: string; value: unknown }>;
  organ: { sida2: Array<{ field: string; op: string; value: unknown }> };
};

function parseGradeList(raw: string): number[] {
  const parsed = String(raw ?? '')
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
  return parsed.length > 0 ? parsed : [11, 12];
}

/** preset کارورزی — هنرجوی پایه ۱۱/۱۲ در سال جاری، هنرستان (stagetype 12/15) */
export function internshipStudentProfileScopeFromEnv(): InternshipStudentProfileScope {
  const academicYear =
    String(process.env.INTERNSHIP_CURRENT_ACADEMIC_YEAR ?? '').trim() ||
    String(process.env.INTERNSHIP_ACADEMIC_YEAR ?? '').trim().split('-')[0] ||
    '1404';

  return {
    academicYear,
    branch: 'roles.student',
    meta: [{ field: 'grade', op: 'in', value: parseGradeList(process.env.INTERNSHIP_ELIGIBLE_STUDENT_GRADES ?? '11,12') }],
    organ: {
      sida2: [{ field: 'stagetype_id', op: 'in', value: [12, 15] }],
    },
  };
}
