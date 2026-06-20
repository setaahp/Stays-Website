-- نقش‌های UPRO برای یک کاربر — کارورزی + گردش‌کار (مشابه الگوی چندنقشی dev)
-- اجرا: psql ... -d base_entity_runtime -f databases/sandbox-fresh/09-base-entity-demo-upro.sql

BEGIN;

INSERT INTO upro.person_organ_profiles (pr_rand_id, or_rand_id, or_path, branch, status, start_date, up_by, up_ip, meta)
SELECT v.pr, v.orr, v.op, v.branch, 1, CURRENT_DATE, 'sandbox-fresh', '127.0.0.1', v.meta
FROM (VALUES
  -- گردش‌کار (apps.workflow.* → scope=workflow در /me/workflow)
  (
    'demo:person:super.0001',
    'demo:organ:hq.0001',
    ARRAY['IR2O2']::text[],
    'apps.workflow.roles.workflow-admin',
    NULL::jsonb
  ),
  (
    'demo:person:super.0001',
    'demo:organ:hq.0001',
    ARRAY['IR2O2']::text[],
    'iam-admin',
    NULL::jsonb
  ),
  (
    'demo:person:super.0001',
    'demo:organ:hq.0001',
    ARRAY['IR2O2']::text[],
    'admin',
    NULL::jsonb
  ),
  (
    'demo:person:super.0001',
    'demo:organ:hq.0001',
    ARRAY['IR2O2']::text[],
    'entity-editor',
    NULL::jsonb
  ),
  -- کارورزی — ستاد / مدیر اپ
  (
    'demo:person:super.0001',
    'demo:organ:hq.0001',
    ARRAY['IR2O2']::text[],
    'apps.internship.roles.hq',
    NULL::jsonb
  ),
  (
    'demo:person:super.0001',
    'demo:organ:hq.0001',
    ARRAY['IR2O2']::text[],
    'apps.internship.roles.app-manager',
    NULL::jsonb
  ),
  -- کارورزی — استان / منطقه
  (
    'demo:person:super.0001',
    'demo:organ:prov.0001',
    ARRAY['IR2O2OsbxPr']::text[],
    'apps.internship.roles.province-expert',
    NULL::jsonb
  ),
  (
    'demo:person:super.0001',
    'demo:organ:reg.0001',
    ARRAY['IR2O2OsbxPrOsbxRg']::text[],
    'apps.internship.roles.region-expert',
    NULL::jsonb
  ),
  -- کارورزی — مدرسه (مدیر + مربی + کارگاه)
  (
    'demo:person:super.0001',
    'demo:organ:school.0001',
    ARRAY['IR2O2OsbxPrOsbxRgOsbxSch']::text[],
    'roles.admin',
    NULL::jsonb
  ),
  (
    'demo:person:super.0001',
    'demo:organ:school.0001',
    ARRAY['IR2O2OsbxPrOsbxRgOsbxSch']::text[],
    'apps.internship.roles.supervisor',
    NULL::jsonb
  ),
  (
    'demo:person:super.0001',
    'demo:organ:school.0001',
    ARRAY['IR2O2OsbxPrOsbxRgOsbxSch']::text[],
    'apps.internship.roles.workshop-expert',
    NULL::jsonb
  ),
  -- هنرجو (برای تست نمای هنرجو در همان حساب)
  (
    'demo:person:super.0001',
    'demo:organ:school.0001',
    ARRAY['IR2O2OsbxPrOsbxRgOsbxSch']::text[],
    'roles.student',
    '{"1404": {"grade": 11, "status": 1}}'::jsonb
  )
) AS v(pr, orr, op, branch, meta)
WHERE NOT EXISTS (
  SELECT 1 FROM upro.person_organ_profiles p
  WHERE p.pr_rand_id = v.pr
    AND p.branch = v.branch
    AND p.or_path = v.op
    AND p.status = 1
);

COMMIT;
