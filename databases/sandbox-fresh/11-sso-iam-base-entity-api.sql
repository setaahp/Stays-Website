-- IAM + Base Entity — اپ‌ها و قوانین Gateway (هم‌تراز 5432، نقش‌های demo)
-- اجرا روی sso_runtime

INSERT INTO public.iam_role_names (name, title, description, created_at, updated_at)
VALUES
  ('iam-admin', 'مدیر IAM', 'مدیریت نقش‌ها، اپ‌ها و بخش‌های دسترسی', NOW(), NOW()),
  ('entity-editor', 'ویرایشگر موجودیت', 'دسترسی به API و UI base-entity', NOW(), NOW())
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  updated_at = EXCLUDED.updated_at;

INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'iam',
  'مدیریت هویت و دسترسی',
  'IAM — نقش‌ها، اپ‌ها، بخش‌های فرانت',
  '[
    "admin",
    "iam-admin",
    "roles.admin",
    "roles.expert",
    "roles.teacher",
    "apps.internship.roles.app-manager",
    "apps.workflow.roles.workflow-admin"
  ]'::jsonb,
  NOW(),
  NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  related_roles = EXCLUDED.related_roles,
  updated_at = NOW();

INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'base-entity',
  'موجودیت پایه',
  'اشخاص، سازمان‌ها، پروفایل UPRO',
  '[
    "admin",
    "entity-editor",
    "roles.admin",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert",
    "apps.workflow.roles.workflow-admin"
  ]'::jsonb,
  NOW(),
  NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  related_roles = EXCLUDED.related_roles,
  updated_at = NOW();

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/iam',
  '*',
  '[
    "admin",
    "iam-admin",
    "roles.admin",
    "roles.expert",
    "roles.teacher",
    "apps.internship.roles.app-manager",
    "apps.workflow.roles.workflow-admin"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/iam' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "admin",
    "iam-admin",
    "roles.admin",
    "roles.expert",
    "roles.teacher",
    "apps.internship.roles.app-manager",
    "apps.workflow.roles.workflow-admin"
  ]'::jsonb,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/iam' AND method = '*';

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/base-entity',
  '*',
  '[
    "admin",
    "entity-editor",
    "roles.admin",
    "roles.student",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert",
    "apps.workflow.roles.workflow-admin"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/base-entity' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "admin",
    "entity-editor",
    "roles.admin",
    "roles.student",
    "apps.internship.roles.app-manager",
    "apps.internship.roles.province-expert",
    "apps.internship.roles.region-expert",
    "apps.internship.roles.hq",
    "apps.internship.roles.supervisor",
    "apps.internship.roles.workshop-expert",
    "apps.workflow.roles.workflow-admin"
  ]'::jsonb,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/base-entity' AND method = '*';
