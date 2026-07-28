-- Seed: Trip change (change dates / extend / shorten) — host approve/reject
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "tripChangeSeed": "16-flow-stays-trip-change.sql",
  "tripChange": {
    "changeDates": true,
    "extend": true,
    "shorten": true,
    "hostApproveReject": true,
    "recalculatePrice": true,
    "recheckAvailability": true,
    "reuseBookingFlow": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-trip-change', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.booking.trip-change.v1',
   $n$تغییر سفر$n$,
   $d$مهمان درخواست تغییر/تمدید/کوتاه‌کردن می‌دهد؛ میزبان تأیید/رد؛ قیمت و موجودی مجدد محاسبه می‌شود$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"eligible","expression":"original.status IN ('confirmed','paid') && booking_kind == 'stay'","errorMessage":"فقط سفر تأییدشده"},
       {"id":"availability","expression":"newRangeAvailableExcludingOriginal","errorMessage":"تاریخ جدید در دسترس نیست"},
       {"id":"price","expression":"newTotal == recalculatedQuote","errorMessage":"قیمت باید مجدد محاسبه شود"},
       {"id":"host","expression":"pendingChange => hostCanApproveOrReject","errorMessage":"میزبان تأیید یا رد می‌کند"},
       {"id":"apply","expression":"hostApprove => originalDatesUpdated && requestCompleted","errorMessage":"پس از تأیید تاریخ اصلی به‌روز شود"}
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
  'stays.booking.trip-change.form.v1',
  1, 'PUBLISHED',
  'درخواست تغییر سفر',
  'مهمان تاریخ جدید می‌دهد؛ پیش‌نمایش قیمت؛ ارسال برای تأیید میزبان',
  'stays',
  $s${
    "sections":[{"id":"change","title":"تغییر تاریخ","columns":2,"fields":[
      {"id":"check_in","type":"date","label":"ورود جدید","required":true},
      {"id":"check_out","type":"date","label":"خروج جدید","required":true},
      {"id":"message","type":"textarea","label":"پیام","rows":2},
      {"id":"preview","type":"readonly","label":"پیش‌نمایش قیمت و نوع تغییر"}
    ]}],
    "actions":["PREVIEW","SUBMIT_CHANGE"]
  }$s$,
  'seed:stays-trip-change', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.booking.trip-change.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
