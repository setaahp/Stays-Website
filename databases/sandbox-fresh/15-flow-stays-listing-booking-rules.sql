-- Seed: Per-listing booking rules (min/max stay, advance notice, window, same-day)
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "listingBookingRulesSeed": "15-flow-stays-listing-booking-rules.sql",
  "listingBookingRules": {
    "minimumStay": true,
    "maximumStay": true,
    "advanceNotice": true,
    "bookingWindow": true,
    "sameDayBooking": true,
    "inheritPlatformDefaults": true,
    "validateFrontend": true,
    "validateBackend": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-listing-booking-rules', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.listing.stay-rules.v1',
   $n$قوانین اقامت هر آگهی$n$,
   $d$حداقل/حداکثر اقامت، اطلاع قبلی، پنجره رزرو، همان‌روز — با پیش‌فرض پلتفرم$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"min","expression":"nights >= listing.minimum_stay","errorMessage":"کمتر از حداقل اقامت"},
       {"id":"max","expression":"listing.maximum_stay == null || nights <= listing.maximum_stay","errorMessage":"بیشتر از حداکثر اقامت"},
       {"id":"advance","expression":"checkIn >= earliestBookable","errorMessage":"اطلاع قبلی رعایت نشده"},
       {"id":"window","expression":"listing.booking_window_days == null || checkIn <= latestBookable","errorMessage":"خارج از پنجره رزرو"},
       {"id":"sameDay","expression":"listing.allow_same_day_booking || checkIn > today","errorMessage":"رزرو همان‌روز مجاز نیست"}
     ]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.listing.booking-rules.form.v1',
  1, 'PUBLISHED',
  'قوانین رزرو آگهی',
  'میزبان حداقل/حداکثر اقامت، اطلاع قبلی، پنجره و همان‌روز را تنظیم می‌کند',
  'stays',
  $s${
    "sections":[{"id":"rules","title":"قوانین رزرو","columns":2,"fields":[
      {"id":"minimum_stay","type":"number","label":"حداقل اقامت (شب)","min":1},
      {"id":"maximum_stay","type":"number","label":"حداکثر اقامت (شب)","min":1},
      {"id":"advance_notice_days","type":"number","label":"اطلاع قبلی (روز)","min":0},
      {"id":"booking_window_days","type":"number","label":"پنجره رزرو (روز)","min":1},
      {"id":"allow_same_day_booking","type":"select","label":"رزرو همان‌روز","options":[
        {"value":"inherit","label":"پیش‌فرض پلتفرم"},
        {"value":"yes","label":"بله"},
        {"value":"no","label":"خیر"}
      ]}
    ]}]
  }$s$,
  'seed:stays-listing-booking-rules', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.listing.booking-rules.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
