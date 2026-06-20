-- سازمان‌های دمو (مسیرهای ساختگی — بدون شناسه/نام واقعی)
-- local_id مدرسه باید عددی باشد (کد سیدا) تا API ظرفیت /school-capacity کار کند.
-- اجرا: psql ... -d base_entity_runtime -f databases/sandbox-fresh/07-base-entity-demo-organs.sql

BEGIN;

INSERT INTO entity.ir_organs (rand_id, status, name, path, local_id, sida2)
SELECT v.rand_id, 1, v.name, v.path, v.local_id, v.sida2
FROM (VALUES
  ('demo:organ:hq.0001', 'ستاد دمو sandbox', ARRAY['IR2O2']::text[], 'DEMO-HQ', NULL::jsonb),
  ('demo:organ:prov.0001', 'استان دمو sandbox', ARRAY['IR2O2OsbxPr']::text[], 'DEMO-PRV', NULL::jsonb),
  ('demo:organ:reg.0001', 'منطقه دمو sandbox', ARRAY['IR2O2OsbxPrOsbxRg']::text[], 'DEMO-REG', NULL::jsonb),
  (
    'demo:organ:school.0001',
    'هنرستان فنی‌حرفه‌ای شهیدباهنر ۱ (دمو)',
    ARRAY['IR2O2OsbxPrOsbxRgOsbxSch']::text[],
    '12502310',
    '{"id": "12502310", "stagetype_id": "12", "isactive": "1", "title": "شهیدباهنر1", "region_id": "1102"}'::jsonb
  )
) AS v(rand_id, name, path, local_id, sida2)
WHERE NOT EXISTS (SELECT 1 FROM entity.ir_organs o WHERE o.rand_id = v.rand_id);

-- همگام‌سازی مجدد (re-seed) — INSERT بالا فقط بار اول اجرا می‌شود
UPDATE entity.ir_organs SET
  status = 1,
  name = 'ستاد دمو sandbox',
  path = ARRAY['IR2O2']::text[],
  local_id = 'DEMO-HQ',
  sida2 = NULL
WHERE rand_id = 'demo:organ:hq.0001';

UPDATE entity.ir_organs SET
  status = 1,
  name = 'استان دمو sandbox',
  path = ARRAY['IR2O2OsbxPr']::text[],
  local_id = 'DEMO-PRV',
  sida2 = NULL
WHERE rand_id = 'demo:organ:prov.0001';

UPDATE entity.ir_organs SET
  status = 1,
  name = 'منطقه دمو sandbox',
  path = ARRAY['IR2O2OsbxPrOsbxRg']::text[],
  local_id = 'DEMO-REG',
  sida2 = NULL
WHERE rand_id = 'demo:organ:reg.0001';

UPDATE entity.ir_organs SET
  status = 1,
  name = 'هنرستان فنی‌حرفه‌ای شهیدباهنر ۱ (دمو)',
  path = ARRAY['IR2O2OsbxPrOsbxRgOsbxSch']::text[],
  local_id = '12502310',
  sida2 = '{"id": "12502310", "stagetype_id": "12", "isactive": "1", "title": "شهیدباهنر1", "region_id": "1102"}'::jsonb
WHERE rand_id = 'demo:organ:school.0001';

COMMIT;
