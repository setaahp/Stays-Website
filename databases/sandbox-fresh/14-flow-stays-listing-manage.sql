-- Seed: Host listing manage — unpublish / republish / soft-delete
-- پیش‌نیاز: listing publish flows already seeded
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "listingManageSeed": "14-flow-stays-listing-manage.sql",
  "listingManage": {
    "unpublish": true,
    "republish": true,
    "softDelete": true,
    "publicOnlyPublished": true,
    "confirmDialogs": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-listing-manage', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.listing.public.published-only.v1',
   $n$فقط آگهی منتشرشده عمومی است$n$,
   $d$جستجو و صفحهٔ عمومی فقط listing_status=published و is_active$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"search","expression":"publicSearch => status == 'published' && isActive","errorMessage":"جستجو فقط آگهی منتشرشده"},
       {"id":"detail","expression":"publicDetail => status == 'published' && isActive","errorMessage":"جزئیات عمومی فقط آگهی منتشرشده"},
       {"id":"owner","expression":"isOwner => canViewOwnUnpublished","errorMessage":"میزبان آگهی خودش را می‌بیند"}
     ]
   }$s$),
  ('stays.rule.listing.manage.lifecycle.v1',
   $n$چرخهٔ مدیریت آگهی میزبان$n$,
   $d$published↔unpublished؛ حذف نرم؛ انتشار مجدد با publish$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"unpublish","expression":"status == 'published' => canUnpublish","errorMessage":"لغو انتشار از وضعیت منتشرشده"},
       {"id":"republish","expression":"status == 'unpublished' => canRepublish","errorMessage":"انتشار مجدد از لغو انتشار"},
       {"id":"delete","expression":"status != 'deleted' => canSoftDelete","errorMessage":"حذف نرم آگهی"},
       {"id":"confirm","expression":"manageAction => confirmedByHost","errorMessage":"عملیات مدیریت نیاز به تأیید دارد"}
     ]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-listing-manage', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.listing.unpublish.form.v1',
   $n$لغو انتشار آگهی$n$,
   $d$میزبان آگهی را از نتایج عمومی خارج می‌کند$d$,
   $s${
     "sections":[{"id":"confirm","title":"تأیید","columns":1,"fields":[
       {"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},
       {"id":"confirm","type":"checkbox","label":"از نتایج عمومی حذف شود","required":true}
     ]}]
   }$s$),
  ('stays.listing.republish.form.v1',
   $n$انتشار مجدد آگهی$n$,
   $d$آگهی لغوشده دوباره عمومی می‌شود$d$,
   $s${
     "sections":[{"id":"confirm","title":"تأیید","columns":1,"fields":[
       {"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},
       {"id":"confirm","type":"checkbox","label":"دوباره در نتایج عمومی نمایش داده شود","required":true}
     ]}]
   }$s$),
  ('stays.listing.delete.form.v1',
   $n$حذف آگهی$n$,
   $d$حذف نرم؛ رزروهای قبلی حفظ می‌شوند$d$,
   $s${
     "sections":[{"id":"confirm","title":"تأیید","columns":1,"fields":[
       {"id":"listingId","type":"text","label":"آگهی","readOnly":true,"dir":"ltr"},
       {"id":"confirm","type":"checkbox","label":"آگهی از لیست میزبانی حذف شود","required":true}
     ]}]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = t.k
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
