-- یک کاربر دمو با چند نقش (ورود با یک موبایل — نقش‌ها از UPRO)
-- اجرا: psql ... -d base_entity_runtime -f databases/sandbox-fresh/08-base-entity-demo-persons.sql

BEGIN;

-- seed قدیمی ۴ کاربر جدا — موبایل تکراری باعث fail شدن login (findOne روی contacts) می‌شود
DELETE FROM upro.person_organ_profiles
WHERE pr_rand_id IN (
  'demo:person:manager.0001',
  'demo:person:student.0001',
  'demo:person:hq.0001',
  'demo:person:region.0001'
);
DELETE FROM entity.persons_contacts
WHERE rand_id IN (
  'demo:person:manager.0001',
  'demo:person:student.0001',
  'demo:person:hq.0001',
  'demo:person:region.0001'
);
DELETE FROM entity.persons
WHERE rand_id IN (
  'demo:person:manager.0001',
  'demo:person:student.0001',
  'demo:person:hq.0001',
  'demo:person:region.0001'
);

INSERT INTO entity.persons (rand_id, status, natcode, natname, fname, lname, father_name, source)
SELECT v.rand_id, 1, v.natcode, 'IR', v.fname, v.lname, 'دمو', 'sandbox-fresh'
FROM (VALUES
  ('demo:person:super.0001', '1000000099', 'کاربر', 'دمو چندنقشی')
) AS v(rand_id, natcode, fname, lname)
WHERE NOT EXISTS (SELECT 1 FROM entity.persons p WHERE p.rand_id = v.rand_id);

INSERT INTO entity.persons_contacts (rand_id, type, value, isverif, status)
SELECT v.pr, 'cellphone', v.phone, true, 1
FROM (VALUES
  ('demo:person:super.0001', '09120000001')
) AS v(pr, phone)
WHERE NOT EXISTS (
  SELECT 1 FROM entity.persons_contacts c
  WHERE c.rand_id = v.pr AND c.type = 'cellphone' AND c.value = v.phone
);

COMMIT;
