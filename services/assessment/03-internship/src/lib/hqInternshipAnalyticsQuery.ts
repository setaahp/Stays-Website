/** عبارات SQL مشترک گزارش تحلیلی مجوز کارآموزی — از form_data و permit_requests */

export const SQL_SCHOOL_KEY = `COALESCE(NULLIF(BTRIM(form_data->>'schoolOrgPath'), ''), 'نامشخص')`;

export const SQL_PROVINCE_PATH = `COALESCE(
  (regexp_match(${SQL_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_REGION_PATH = `COALESCE(
  (regexp_match(${SQL_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){2})'))[1],
  (regexp_match(${SQL_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_GRADE_BUCKET = `(
  CASE
    WHEN BTRIM(form_data->>'grade') IN ('10', '11', '12') THEN BTRIM(form_data->>'grade')
    WHEN BTRIM(form_data->>'grade') IN ('ده', 'دهم') THEN '10'
    WHEN BTRIM(form_data->>'grade') IN ('یازده', 'یازدهم') THEN '11'
    WHEN BTRIM(form_data->>'grade') IN ('دوازده', 'دوازدهم') THEN '12'
    ELSE 'OTHER'
  END
)`;

/** نگاشت کلیدهای قدیمی فرم (۴ شاخهٔ درشت) به برچسب فارسی */
export const SQL_LEGACY_MAJOR_BRANCH_LABEL = `(
  CASE BTRIM(COALESCE(form_data->>'majorBranch', ''))
    WHEN 'industry' THEN 'صنعت'
    WHEN 'art' THEN 'هنر'
    WHEN 'services' THEN 'خدمات'
    WHEN 'agriculture' THEN 'کشاورزی'
    ELSE NULL
  END
)`;

export const SQL_MAJOR_BRANCH_BUCKET = `(
  CASE
    WHEN BTRIM(form_data->>'majorBranch') IN ('industry', 'art', 'services', 'agriculture')
      THEN BTRIM(form_data->>'majorBranch')
    ELSE 'UNKNOWN'
  END
)`;

/** برچسب شاخه — اولویت: کاتالوگ کارآموزی، سپس sida_majors.branch، سپس majorBranch فرم */
export const SQL_MAJOR_BRANCH_LABEL = `COALESCE(
  NULLIF(BTRIM(mic.professional_group_label), ''),
  NULLIF(BTRIM(sm.branch), ''),
  ${SQL_LEGACY_MAJOR_BRANCH_LABEL},
  NULLIF(BTRIM(form_data->>'majorBranch'), ''),
  'نامشخص'
)`;

export const SQL_MAJOR_BRANCH_KEY = `COALESCE(
  NULLIF(BTRIM(mic.professional_group_key), ''),
  NULLIF(BTRIM(form_data->>'majorBranch'), ''),
  'UNKNOWN'
)`;

export const SQL_ACADEMIC_YEAR_KEY = `COALESCE(
  NULLIF(BTRIM(form_data->>'academicYear'), ''),
  'نامشخص'
)`;

export const SQL_COURSE_HOURS_NUM = `(
  NULLIF(
    regexp_replace(
      BTRIM(COALESCE(
        form_data->>'courseHours',
        form_data->'operationalPlan'->>'totalHours',
        ''
      )),
      '[^0-9.]',
      '',
      'g'
    ),
    ''
  )::numeric
)`;

export const SQL_PERIOD_TYPE_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(period_type, form_data->>'periodType', '')) = 'summer' THEN 'SUMMER'
    WHEN BTRIM(COALESCE(period_type, form_data->>'periodType', '')) = 'during_year' THEN 'DURING_YEAR'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_LOCATION_SCOPE_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(location_scope, form_data->>'locationScope', '')) = 'inside_school' THEN 'INSIDE'
    WHEN BTRIM(COALESCE(location_scope, form_data->>'locationScope', '')) = 'outside_school' THEN 'OUTSIDE'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_MAJOR_KEY = `COALESCE(NULLIF(BTRIM(form_data->>'major'), ''), 'UNKNOWN')`;

export const SQL_GENDER_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(form_data->>'studentGender', form_data->>'gender', '')) IN ('male', 'MALE', '1', 'boy', 'BOY')
      THEN 'MALE'
    WHEN BTRIM(COALESCE(form_data->>'studentGender', form_data->>'gender', '')) IN ('female', 'FEMALE', '2', 'girl', 'GIRL')
      THEN 'FEMALE'
    WHEN BTRIM(COALESCE(form_data->>'studentGender', form_data->>'gender', '')) IN ('both', 'BOTH', 'mixed', 'MIXED', 'all', 'ALL')
      THEN 'BOTH'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_IS_ISSUED = `(
  status IN ('ISSUED', 'NO_PERMIT_REQUIRED', 'COMPLETED')
  OR tracking_code IS NOT NULL
  OR issued_at IS NOT NULL
  OR current_node IN ('end_issued', 'end_no_permit_required')
)`;

export const SQL_IS_REJECTED = `(status = 'REJECTED' OR current_node = 'end_rejected')`;

export const SQL_IS_MANAGER_PENDING = `(
  status = 'DRAFT'
  OR current_node IN ('permit_request', 'school_edit_after_return', 'course_type_select', 'end_draft_saved')
)`;

export const SQL_IS_REGION_REVIEW = `(current_node = 'region_review')`;
export const SQL_IS_PROVINCE_REVIEW = `(current_node = 'province_review')`;
export const SQL_IS_HQ_REVIEW = `(current_node = 'hq_expert_review')`;

export const SQL_IS_IN_WORKFLOW = `(
  submitted_at IS NOT NULL
  AND NOT (${SQL_IS_ISSUED})
  AND NOT (${SQL_IS_REJECTED})
  AND NOT (${SQL_IS_MANAGER_PENDING})
)`;
