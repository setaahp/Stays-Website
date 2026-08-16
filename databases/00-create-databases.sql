-- پلتفرم بوتکمپ — ایجاد دیتابیس‌ها (PostgreSQL 16+)
-- اجرا: psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql
--
-- idempotent: فقط DBهای غایب ساخته می‌شوند (\gexec نیاز به کلاینت psql دارد).

SELECT format('CREATE DATABASE %I', name)
FROM (VALUES
  ('sso_runtime'),
  ('base_entity_runtime'),
  ('flow_orchestrator'),
  ('internship'),
  ('stays_assessment')
) AS t(name)
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = t.name)
\gexec
