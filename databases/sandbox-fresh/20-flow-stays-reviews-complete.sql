-- Seed: Complete review system (host→guest, categories, edit window, moderation)
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "reviewSystemSeed": "20-flow-stays-reviews-complete.sql",
  "reviewSystem": {
    "guestReviewsListing": true,
    "hostReviewsGuest": true,
    "categoryRatings": true,
    "editWindowHours": 48,
    "moderation": true,
    "completedStaysOnly": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-reviews-complete', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.review.completed-only.v2',
   $n$نظر فقط پس از اقامت تکمیل‌شده$n$,
   $d$status باید completed باشد؛ سرویس‌ها مستثنی$d$,
   $s${"type":"validation","conditions":[{"id":"completed","expression":"booking.status == 'completed' && booking.booking_kind != 'service'","errorMessage":"NOT_COMPLETED"}]}$s$),
  ('stays.rule.review.edit-window.v1',
   $n$پنجره ویرایش نظر$n$,
   $d$ویرایش تا ۴۸ ساعت پس از ثبت$d$,
   $s${"type":"validation","conditions":[{"id":"window","expression":"now <= review.created_at + hours(48)","errorMessage":"EDIT_WINDOW_CLOSED"}]}$s$),
  ('stays.rule.review.moderation.v1',
   $n$اعتدال نظر$n$,
   $d$نظرهای flagged/hidden در لیست عمومی نمایش داده نمی‌شوند$d$,
   $s${"type":"filter","conditions":[{"id":"public","expression":"review.moderation_status == 'published'"}]}$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.guest.review.categories.form.v1',
  1, 'PUBLISHED',
  'نظر مهمان با دسته‌ها',
  'امتیاز کلی، امتیاز میزبان، دسته‌ها و متن — فقط پس از completed',
  'stays',
  $s${
    "sections":[{"id":"review","title":"نظر","columns":2,"fields":[
      {"id":"rating","type":"number","label":"امتیاز اقامتگاه","min":1,"max":5,"required":true},
      {"id":"rating_host","type":"number","label":"امتیاز میزبان","min":1,"max":5},
      {"id":"cleanliness","type":"number","label":"نظافت","min":1,"max":5},
      {"id":"accuracy","type":"number","label":"دقت آگهی","min":1,"max":5},
      {"id":"communication","type":"number","label":"ارتباط","min":1,"max":5},
      {"id":"location","type":"number","label":"موقعیت","min":1,"max":5},
      {"id":"check_in","type":"number","label":"ورود","min":1,"max":5},
      {"id":"value","type":"number","label":"ارزش","min":1,"max":5},
      {"id":"comment","type":"textarea","label":"متن نظر","rows":3}
    ]}],
    "decisions":["SUBMIT","EDIT"],
    "settings":{"dir":"rtl"}
  }$s$,
  'seed:stays-reviews-complete', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.guest.review.categories.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.host.review.guest.form.v1',
  1, 'PUBLISHED',
  'نظر میزبان درباره مهمان',
  'میزبان پس از اقامت تکمیل‌شده مهمان را ارزیابی می‌کند',
  'stays',
  $s${
    "sections":[{"id":"guest","title":"مهمان","columns":2,"fields":[
      {"id":"rating","type":"number","label":"امتیاز کلی","min":1,"max":5,"required":true},
      {"id":"cleanliness","type":"number","label":"تمیزی","min":1,"max":5},
      {"id":"communication","type":"number","label":"ارتباط","min":1,"max":5},
      {"id":"respect_house_rules","type":"number","label":"رعایت قوانین","min":1,"max":5},
      {"id":"comment","type":"textarea","label":"متن","rows":3}
    ]}],
    "decisions":["SUBMIT","EDIT"],
    "settings":{"dir":"rtl"}
  }$s$,
  'seed:stays-reviews-complete', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.host.review.guest.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.review.moderate.form.v1',
  1, 'PUBLISHED',
  'اعتدال نظر',
  'انتشار / مخفی / پرچم برای نظرات',
  'stays',
  $s${
    "sections":[{"id":"mod","title":"اعتدال","columns":1,"fields":[
      {"id":"action","type":"select","label":"عملیات","options":[
        {"value":"publish","label":"انتشار"},
        {"value":"hide","label":"مخفی"},
        {"value":"flag","label":"پرچم"}
      ]},
      {"id":"reason","type":"text","label":"دلیل"}
    ]}],
    "decisions":["APPLY"],
    "settings":{"dir":"rtl"}
  }$s$,
  'seed:stays-reviews-complete', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.review.moderate.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
