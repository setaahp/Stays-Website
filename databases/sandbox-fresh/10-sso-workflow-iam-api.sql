-- اپ workflow + دسترسی Gateway به flow-admin / flow-monitor / flow-runtime
-- هم‌تراز با محیط dev روی 5432 (iam_apps + api_access_rules)

INSERT INTO public.iam_role_names (name, title, description, created_at, updated_at)
VALUES (
  'workflow-admin',
  'مدیر گردش‌کار',
  'طراحی و انتشار فلو، فرم، قانون و تسک در استودیو گردش‌کار',
  NOW(), NOW()
)
ON CONFLICT (name) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  updated_at = EXCLUDED.updated_at;

INSERT INTO iam_apps (name, title, description, related_roles, created_at, updated_at)
VALUES (
  'workflow',
  'استودیو گردش‌کار',
  'طراحی و مدیریت فلو، فرم‌ها، قوانین و تسک‌ها',
  '[
    "admin",
    "workflow-admin",
    "apps.workflow.roles.workflow-admin",
    "apps.final.roles.app-manager"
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
SELECT '/api/v1/sso', '*', '[]'::jsonb, true, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/sso' AND method = '*'
);

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/flow-admin',
  '*',
  '[
    "admin",
    "workflow-admin",
    "apps.workflow.roles.workflow-admin",
    "apps.final.roles.app-manager"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/flow-admin' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "admin",
    "workflow-admin",
    "apps.workflow.roles.workflow-admin",
    "apps.final.roles.app-manager"
  ]'::jsonb,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/flow-admin' AND method = '*';

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/flow-monitor',
  '*',
  '[
    "admin",
    "workflow-admin",
    "apps.workflow.roles.workflow-admin",
    "apps.final.roles.app-manager"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/flow-monitor' AND method = '*'
);

UPDATE api_access_rules
SET allowed_roles = '[
    "admin",
    "workflow-admin",
    "apps.workflow.roles.workflow-admin",
    "apps.final.roles.app-manager"
  ]'::jsonb,
    updated_at = NOW()
WHERE path_prefix = '/api/v1/flow-monitor' AND method = '*';

UPDATE api_access_rules r
SET allowed_roles = merged.roles,
    updated_at = NOW()
FROM (
  SELECT jsonb_agg(val ORDER BY val) AS roles
  FROM (
    SELECT DISTINCT val
    FROM (
      SELECT jsonb_array_elements_text(r2.allowed_roles) AS val
      FROM api_access_rules r2
      WHERE r2.path_prefix = '/api/v1/flow-runtime' AND r2.method = '*'
      UNION ALL
      SELECT unnest(
        ARRAY[
          'admin',
          'workflow-admin',
          'apps.workflow.roles.workflow-admin',
          'apps.final.roles.app-manager'
        ]::text[]
      ) AS val
    ) combined
  ) distinct_vals
) merged
WHERE r.path_prefix = '/api/v1/flow-runtime' AND r.method = '*';

INSERT INTO api_access_rules (path_prefix, method, allowed_roles, is_public, created_at, updated_at)
SELECT
  '/api/v1/flow-runtime',
  '*',
  '[
    "admin",
    "workflow-admin",
    "apps.workflow.roles.workflow-admin",
    "apps.final.roles.app-manager"
  ]'::jsonb,
  false,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM api_access_rules WHERE path_prefix = '/api/v1/flow-runtime' AND method = '*'
);
