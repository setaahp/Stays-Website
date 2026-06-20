-- workspace پیش‌فرض فلو — پیش‌نیاز seed کارورزی
-- اجرا: psql ... -d flow_orchestrator -f databases/sandbox-fresh/01-flow-workspace.sql

INSERT INTO public.workspaces (key, name, description, is_default, is_active, created_at, updated_at)
VALUES (
  'ministry-of-education',
  'دموی sandbox — وزارت',
  'فضای کاری تستی برای flow-orchestrator (بدون داده واقعی)',
  true,
  true,
  NOW(),
  NOW()
)
ON CONFLICT (key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_default = EXCLUDED.is_default,
  is_active = true,
  updated_at = NOW();
