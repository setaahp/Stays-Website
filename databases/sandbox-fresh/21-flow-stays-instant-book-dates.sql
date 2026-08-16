-- Seed: Per-night instant book (selective dates) for stays listings
-- Rules: platform instant_book_global AND listing.instant_book.
-- If instant_book_selective, every night in [check_in, check_out) must be in
-- instant_book_dates; otherwise the stay is request_to_book.
-- Columns live in stays_assessment (services/assessment/04-stays/database/schema.sql).
-- این فایل فقط فلو/فرم در flow_orchestrator را seed می‌کند.
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "instantBookDatesSeed": "21-flow-stays-instant-book-dates.sql",
  "instantBookDates": {
    "listingColumns": ["instant_book", "instant_book_selective", "instant_book_dates"],
    "selectiveRule": "every night in [checkIn, checkOut) must be in instant_book_dates",
    "fallbackMode": "request_to_book"
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.host.calendar.instant-day.form.v1',
  1, 'PUBLISHED',
  'تقویم میزبان — علامت‌گذاری شب برای رزرو آنی',
  'یک شب را برای رزرو آنی انتخابی روشن/خاموش می‌کند',
  'stays',
  $s${
    "sections":[{"id":"day","title":"شب","columns":2,"fields":[
      {"id":"date","type":"date","label":"تاریخ شب","required":true},
      {"id":"instant","type":"checkbox","label":"رزرو آنی برای این شب","required":true}
    ]}],
    "decisions":["SAVE"],
    "settings":{"dir":"rtl"}
  }$s$,
  'seed:stays-instant-book-dates', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.host.calendar.instant-day.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.listing.instant-book-scope.form.v1',
  1, 'PUBLISHED',
  'محدوده رزرو آنی آگهی',
  'خاموش / همهٔ شب‌ها / فقط شب‌های انتخابی (instant_book_dates)',
  'stays',
  $s${
    "sections":[{"id":"scope","title":"رزرو آنی","columns":1,"fields":[
      {"id":"instant_book","type":"checkbox","label":"رزرو آنی فعال","required":true},
      {"id":"instant_book_selective","type":"checkbox","label":"فقط شب‌های انتخابی"},
      {"id":"instant_book_dates","type":"textarea","label":"شب‌های رزرو آنی (JSON آرایه تاریخ)","dir":"ltr"}
    ]}],
    "decisions":["SAVE"],
    "settings":{"dir":"rtl"}
  }$s$,
  'seed:stays-instant-book-dates', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.listing.instant-book-scope.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-instant-book-dates', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.instant-book.selective-nights.v1',
   $n$رزرو آنی انتخابی — همهٔ شب‌ها باید در لیست باشند$n$,
   $d$اگر instant_book_selective باشد، هر شب [checkIn, checkOut) باید در instant_book_dates باشد$d$,
   $s${"type":"validation","conditions":[{"id":"selective","expression":"!listing.instant_book_selective || nightsCovered(listing.instant_book_dates, booking.check_in, booking.check_out)","errorMessage":"INSTANT_BOOK_NIGHTS_INCOMPLETE"}]}
$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
