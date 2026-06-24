-- Seed: Stays enhancements — auth forms, address, calendar API, internship-style meta
-- پیش‌نیاز: 03 + 04
-- اجرا: npm run sandbox:seed

BEGIN;

-- ── 1) فرم‌های جدید / به‌روز auth + آدرس + تقویم ───────────────
DELETE FROM form_specs WHERE domain = 'stays' AND key IN (
  'stays.auth.login.form.v1',
  'stays.auth.signup.form.v1'
) AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.auth.login.form.v1', $n$ورود$n$, $d$ایمیل، نام کاربری یا نام نمایشی + رمز$d$,
   $s${"sections":[{"id":"login","title":"ورود","columns":1,"fields":[{"id":"login","type":"text","label":"ایمیل / نام کاربری / نام","required":true,"help":"مثال: demo_guest یا guest@stays.demo"},{"id":"password","type":"password","label":"رمز عبور","required":true}]}],"decisions":["LOGIN"],"settings":{"dir":"rtl"}}$s$),
  ('stays.auth.signup.form.v1', $n$ثبت‌نام$n$, $d$نام، نام کاربری اختیاری، ایمیل، رمز$d$,
   $s${"sections":[{"id":"signup","title":"حساب جدید","columns":1,"fields":[{"id":"fullName","type":"text","label":"نام نمایشی","required":true},{"id":"username","type":"text","label":"نام کاربری","required":false,"help":"برای ورود بعدی"},{"id":"email","type":"email","label":"ایمیل","required":true},{"id":"password","type":"password","label":"رمز","required":true},{"id":"isHost","type":"checkbox","label":"میزبان هستم"}]}],"decisions":["SIGNUP"],"settings":{"dir":"rtl"}}$s$)
) AS t(k, n, d, s);

-- به‌روز فرم basics — آدرس
UPDATE form_specs
SET spec = $fb${"sections":[{"id":"basics","title":"مشخصات","columns":2,"fields":[{"id":"propertyType","type":"select","label":"نوع اقامتگاه","required":true,"options":[{"value":"apartment","label":"آپارتمان"},{"value":"house","label":"خانه"},{"value":"room","label":"اتاق"}]},{"id":"title","type":"text","label":"عنوان","required":true},{"id":"city","type":"text","label":"شهر","required":true},{"id":"country","type":"text","label":"کشور","required":true,"default":"Iran"},{"id":"address","type":"text","label":"آدرس / محله","required":true,"width":"full"},{"id":"description","type":"textarea","label":"توضیحات","required":true,"rows":4,"width":"full"}]}],"decisions":["CONTINUE","SAVE_DRAFT"],"settings":{"dir":"rtl"}}$fb$::jsonb,
    description = 'گام ۱ — نوع، عنوان، شهر، کشور، آدرس، توضیحات',
    updated_at = NOW()
WHERE key = 'stays.listing.basics.form.v1' AND domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $fc${"sections":[{"id":"calendar","title":"تقویم","columns":1,"fields":[{"id":"availableFrom","type":"date","label":"از تاریخ","required":true},{"id":"availabilityCalendar","type":"custom","label":"تقویم زنده","readOnly":true,"help":"زرد=pending قرمز=reserved خاکستری=blocked"},{"id":"cancellationPolicy","type":"select","label":"سیاست کنسلی","required":true,"options":[{"value":"flexible","label":"منعطف"},{"value":"moderate","label":"متوسط"},{"value":"strict","label":"سخت‌گیرانه"}]}]}],"decisions":["PUBLISH","SAVE_DRAFT","BACK"],"settings":{"dir":"rtl"}}$fc$::jsonb,
    description = 'گام ۴ — تقویم با نمایش pending/reserved/blocked',
    updated_at = NOW()
WHERE key = 'stays.listing.calendar.form.v1' AND domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE form_specs
SET spec = $bk${"sections":[{"id":"booking","title":"رزرو","columns":1,"fields":[{"id":"listingId","type":"text","label":"اقامتگاه","readOnly":true},{"id":"hostAddress","type":"text","label":"آدرس","readOnly":true},{"id":"availabilityCalendar","type":"custom","label":"تقویم","readOnly":true,"help":"pending/reserved روی تقویم"},{"id":"checkIn","type":"date","label":"ورود","required":true},{"id":"checkOut","type":"date","label":"خروج","required":true},{"id":"guests","type":"number","label":"مهمان","required":true,"min":1},{"id":"messageToHost","type":"textarea","label":"پیام","rows":2}]}],"decisions":["REQUEST"],"settings":{"dir":"rtl"}}$bk$::jsonb,
    updated_at = NOW()
WHERE key = 'stays.booking.request.form.v1' AND domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- ── 2) Rule + Task جدید ───────────────────────────────────────
INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), 'stays.rule.listing.address-required.v1', 1, 'PUBLISHED',
  $n$آدرس الزامی$n$, $d$نشانی میزبان برای نمایش در کاتالوگ$d$,
  'stays',
  $s${"type":"validation","conditions":[{"id":"address","expression":"address != ''","errorMessage":"آدرس اقامتگاه الزامی است"}]}$s$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs WHERE key = 'stays.rule.listing.address-required.v1' AND domain = 'stays'
);

INSERT INTO task_specs (id, key, version, status, name, description, task_type, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), 'stays.task.listing.fetch-availability.v1', 1, 'PUBLISHED',
  $n$بارگذاری تقویم$n$, $d$GET /listings/:id/availability$d$, 'task.send',
  'stays',
  $s${"endpoint":"/api/v1/stays/listings/:id/availability","method":"GET","continueOnError":true}$s$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM task_specs WHERE key = 'stays.task.listing.fetch-availability.v1' AND domain = 'stays'
);

INSERT INTO task_specs (id, key, version, status, name, description, task_type, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), 'stays.task.auth.login.v1', 1, 'PUBLISHED',
  $n$ورود کاربر$n$, $d$POST /auth/login — email یا username$d$, 'task.form',
  'stays',
  $s${"formKey":"stays.auth.login.form.v1","assignedRole":"GUEST","decisions":["LOGIN"]}$s$::jsonb,
  'seed:stays-specs', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM task_specs WHERE key = 'stays.task.auth.login.v1' AND domain = 'stays'
);

-- validate-publish: اضافه کردن rule آدرس
UPDATE task_specs
SET spec = jsonb_set(
  spec,
  '{ruleKeys}',
  '["stays.rule.listing.publish-fields.v1","stays.rule.listing.min-photos.v1","stays.rule.listing.address-required.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.task.listing.validate-publish.v1' AND domain = 'stays';

-- ── 3) فلوها — meta شبیه internship + نود availability ───────
UPDATE domains
SET config = config || $dc${
  "flowKey": "stays.booking.lifecycle.v1",
  "flowVersion": 3,
  "authForms": ["stays.auth.login.form.v1", "stays.auth.signup.form.v1"]
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      spec,
      '{meta,roles}',
      '{"GUEST":"مهمان","HOST":"میزبان","SYSTEM":"سیستم"}'::jsonb,
      true
    ),
    '{meta,notifications}',
    '{"onBookingRequest":"notify_host","onHostApprove":"notify_guest_pay","onPublish":"listing_published"}'::jsonb,
    true
  ),
  '{meta,routerField}',
  '{"instantBook":{"name":"instantBook","values":["true","false"]},"stillAvailable":{"name":"stillAvailable","values":["true","false"]},"bookingStatus":{"name":"bookingStatus","values":["pending","confirmed","paid","in_stay","completed"]}}'::jsonb,
  true
),
updated_at = NOW()
WHERE domain = 'stays' AND status = 'PUBLISHED'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- listing publish: نود fetch availability قبل از calendar
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      spec,
      '{nodes,listing_pricing,branches}',
      '[{"decision":"CONTINUE","target":"fetch_availability"},{"decision":"SAVE_DRAFT","target":"save_draft"},{"decision":"BACK","target":"listing_photos"}]'::jsonb,
      true
    ),
    '{nodes,fetch_availability}',
    '{"id":"fetch_availability","type":"task.send","name":"بارگذاری تقویم","taskKey":"stays.task.listing.fetch-availability.v1","config":{"endpoint":"/api/v1/stays/listings/:id/availability","method":"GET","continueOnError":true},"next":"listing_calendar"}'::jsonb,
    true
  ),
  '{meta,ruleSpecKeys}',
  '["stays.rule.listing.publish-fields.v1","stays.rule.listing.min-photos.v1","stays.rule.listing.address-required.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{nodes,validate_listing_rules,config,ruleKeys}',
  '["stays.rule.listing.publish-fields.v1","stays.rule.listing.min-photos.v1","stays.rule.listing.address-required.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.listing.publish.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);
UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{nodes,fetch_results,config,responseFields}',
  '["address","city","country","pricePerNight","photos"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- booking lifecycle: fetch availability قبل از guest_request
UPDATE flow_specs
SET spec = jsonb_set(
  jsonb_set(
    jsonb_set(
      spec,
      '{nodes,start,next}',
      '"fetch_booking_calendar"',
      true
    ),
    '{nodes,fetch_booking_calendar}',
    '{"id":"fetch_booking_calendar","type":"task.send","name":"تقویم اقامتگاه","taskKey":"stays.task.listing.fetch-availability.v1","config":{"endpoint":"/api/v1/stays/listings/:id/availability","method":"GET","continueOnError":true},"next":"guest_request"}'::jsonb,
    true
  ),
  '{meta,sla}',
  '{"hostDecisionHours":24,"appliesToNodes":["host_decision"]}'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1' AND version = 3
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
