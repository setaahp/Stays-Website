-- Seed: Stays calendar engine — هم‌راستاسازی فلو / فرم / قانون با موتور تقویم Airbnb-like
-- پیش‌نیاز: 03 + 09
-- قواعد:
--   شب‌های اشغالی = [checkIn, checkOut) — روز خروج آزاد است
--   confirmed = قرمز / قفل موجودی
--   pending = زرد؛ قفل موجودی فقط اگر lock_pending_bookings فعال باشد
--   cancelled هرگز قفل نمی‌کند
-- اجرا: npm run sandbox:seed  یا psql روی flow_orchestrator

BEGIN;

UPDATE domains
SET config = config || $dc${
  "calendarEngineSeed": "10-flow-stays-calendar-engine.sql",
  "calendarEngine": {
    "nightOccupancy": "[checkIn, checkOut)",
    "checkoutDaySelectable": true,
    "confirmedBlocks": true,
    "pendingBlocks": "platform.lock_pending_bookings",
    "cancelledNeverBlocks": true,
    "softLockMinutes": 15,
    "priceOverridesBillable": true,
    "visual": {
      "confirmed": "red",
      "pending": "yellow",
      "selected": "brand"
    }
  },
  "checkpoints": {
    "raceCondition": "قبل از تأیید/قطعی، دوباره موجودی confirmed(+pending اگر قفل فعال) چک شود",
    "dateLock": "در pending فقط soft-lock کوتاه؛ قفل موجودی کامل فقط اگر lock_pending_bookings روشن باشد یا رزرو confirmed شود",
    "dateUnlock": "در reject/cancel/refund تاریخ‌ها آزاد می‌شوند تا همان مهمان یا دیگری بتواند بگیرد",
    "nightRule": "روز خروج اشغال نیست و می‌تواند check-in رزرو بعدی باشد"
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

-- فرم درخواست رزرو — توضیح قانون شب‌ها
UPDATE form_specs
SET
  description = $d$مهمان ورود/خروج را انتخاب می‌کند؛ شب‌های اقامت [ورود، خروج) هستند و روز خروج آزاد می‌ماند$d$,
  spec = $s${
    "sections":[{
      "id":"booking",
      "title":"رزرو",
      "columns":2,
      "fields":[
        {"id":"listingId","type":"text","label":"اقامتگاه","readOnly":true,"dir":"ltr"},
        {"id":"checkIn","type":"date","label":"ورود","required":true,"help":"اولین شب اقامت"},
        {"id":"checkOut","type":"date","label":"خروج","required":true,"help":"روز خروج اشغال نیست؛ مهمان دیگر می‌تواند همان روز وارد شود"},
        {"id":"guests","type":"number","label":"مهمان","required":true,"min":1},
        {"id":"messageToHost","type":"textarea","label":"پیام برای میزبان","rows":2}
      ]
    }],
    "decisions":["REQUEST"],
    "settings":{"dir":"rtl"},
    "calendarRules":{
      "occupiedNights":"[checkIn, checkOut)",
      "sameDayCheckoutForbidden":true
    }
  }$s$::jsonb,
  updated_at = NOW()
WHERE key = 'stays.booking.request.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- فرم تنظیمات پلتفرم — رزرو آنی + قفل pending + قوانین رزرو
UPDATE form_specs
SET
  name = $n$تنظیمات رزرو پلتفرم$n$,
  description = $d$ادمین: رزرو آنی سراسری، قفل درخواست‌های در انتظار، حداقل/حداکثر اقامت$d$,
  spec = $s${
    "sections":[
      {
        "id":"plat",
        "title":"رزرو آنی",
        "columns":1,
        "fields":[
          {"id":"instantBookGlobal","type":"checkbox","label":"رزرو آنی در کل سامانه فعال باشد","required":true}
        ]
      },
      {
        "id":"calendar",
        "title":"تقویم و موجودی",
        "columns":2,
        "fields":[
          {"id":"lockPendingBookings","type":"checkbox","label":"قفل موقت تاریخ برای درخواست‌های در انتظار (pending)","help":"اگر خاموش باشد، pending فقط زرد دیده می‌شود و دیگری می‌تواند همان شب‌ها را بگیرد تا وقتی یکی confirmed شود"},
          {"id":"allowSameDayBooking","type":"checkbox","label":"رزرو همان‌روز مجاز"},
          {"id":"minimumStay","type":"number","label":"حداقل شب اقامت","min":1,"defaultValue":1},
          {"id":"maximumStay","type":"number","label":"حداکثر شب اقامت (خالی=نامحدود)","min":1},
          {"id":"advanceNoticeDays","type":"number","label":"حداقل فاصله تا ورود (روز)","min":0,"defaultValue":0},
          {"id":"bookingWindowDays","type":"number","label":"پنجره رزرو رو به جلو (روز، خالی=نامحدود)","min":1}
        ]
      }
    ],
    "decisions":["SAVE"],
    "settings":{"dir":"rtl","adminOnly":true}
  }$s$::jsonb,
  updated_at = NOW()
WHERE key = 'stays.platform.instant-book.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- قوانین جدید
DELETE FROM rule_specs
WHERE key IN (
  'stays.rule.booking.night-occupancy.v1',
  'stays.rule.booking.lock-pending.v1',
  'stays.rule.booking.checkout-free.v1'
)
AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-calendar-engine', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.booking.night-occupancy.v1',
   $n$اشغال شب‌ها نیمه‌باز$n$,
   $d$شب‌های رزرو = تاریخ‌های >= checkIn و < checkOut؛ روز خروج آزاد است$d$,
   $s${"type":"validation","conditions":[{"id":"halfOpen","expression":"checkOut > checkIn","errorMessage":"خروج باید بعد از ورود باشد"},{"id":"nights","expression":"occupiedNightsHalfOpen == true","errorMessage":"روز خروج جزو شب‌های اشغالی نیست"}]} $s$),
  ('stays.rule.booking.checkout-free.v1',
   $n$روز خروج قابل رزرو$n$,
   $d$روز checkOut نباید به‌خاطر همان رزرو قرمز/مسدود شود$d$,
   $s${"type":"validation","conditions":[{"id":"checkoutFree","expression":"checkoutDayBlockedBySameBooking == false","errorMessage":"روز خروج نباید توسط همان رزرو مسدود شود"}]} $s$),
  ('stays.rule.booking.lock-pending.v1',
   $n$قفل pending قابل تنظیم$n$,
   $d$اگر lockPendingBookings=false باشد، pending موجودی را قفل نمی‌کند$d$,
   $s${"type":"routing","conditions":[{"id":"lock","expression":"lockPendingBookings == true","errorMessage":"قفل pending فعال است"},{"id":"open","expression":"lockPendingBookings != true","errorMessage":"pending فقط نمایش زرد دارد"}]} $s$)
) AS t(k, n, d, s);

-- تسک فرم پلتفرم (نام به‌روز)
UPDATE task_specs
SET
  name = $n$فرم تنظیمات رزرو پلتفرم$n$,
  description = $d$ادمین: رزرو آنی + قفل pending + حداقل اقامت$d$,
  updated_at = NOW()
WHERE key = 'stays.task.platform.instant-book.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- فلو رزرو: توضیح گره pending/قفل و قوانین متا
UPDATE flow_specs
SET
  description = $fd$مهمان درخواست → pending (قفل موجودی اختیاری) → اعلان میزبان → تأیید/رد → race check روی confirmed → پرداخت → in_stay → completed. رد/کنسل تاریخ را آزاد می‌کند.$fd$,
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            spec,
            '{description}',
            '"چندنقشی — مهمان، میزبان، سیستم. شب‌ها [checkIn,checkOut). pending فقط با lock_pending_bookings قفل می‌کند."'::jsonb
          ),
          '{nodes,set_pending_lock,name}',
          '"ثبت درخواست — Pending + soft-lock کوتاه"'::jsonb
        ),
        '{nodes,set_pending_lock,description}',
        '"وضعیت pending ذخیره می‌شود. soft-lock کوتاه برای انتخاب تاریخ؛ قفل موجودی کامل فقط اگر تنظیم lock_pending_bookings روشن باشد. روز خروج اشغال نیست."'::jsonb
      ),
      '{nodes,unlock_reject,description}',
      '"رد میزبان → وضعیت rejected + آزادسازی soft-lock؛ همان مهمان یا دیگری می‌تواند دوباره همان شب‌ها را بگیرد."'::jsonb
    ),
    '{nodes,race_check,description}',
    '"قبل از قطعی، تداخل با رزروهای confirmed/paid/in_stay (و pending اگر قفل فعال) بررسی می‌شود."'::jsonb
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET
  spec = jsonb_set(
    spec,
    '{meta,ruleSpecKeys}',
    COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
      '["stays.rule.booking.night-occupancy.v1","stays.rule.booking.checkout-free.v1","stays.rule.booking.lock-pending.v1","stays.rule.platform.instant-book-global.v1"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET
  version = GREATEST(version, 3),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- فلو تنظیمات پلتفرم: لینک قوانین جدید
UPDATE flow_specs
SET
  name = $fn$فلو تنظیمات رزرو پلتفرم$fn$,
  description = $fd$ادمین سوییچ رزرو آنی و قفل pending و قوانین اقامت را تنظیم می‌کند$fd$,
  spec = jsonb_set(
    jsonb_set(
      spec,
      '{name}',
      '"فلو تنظیمات رزرو پلتفرم"'::jsonb
    ),
    '{meta,ruleSpecKeys}',
    '["stays.rule.platform.admin-only.v1","stays.rule.booking.lock-pending.v1","stays.rule.booking.night-occupancy.v1"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.platform.instant-book.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- فلو تقویم میزبان: قاعده قیمت روز + اشغال شب
UPDATE flow_specs
SET
  spec = jsonb_set(
    spec,
    '{meta,ruleSpecKeys}',
    COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
      '["stays.rule.booking.night-occupancy.v1","stays.rule.booking.checkout-free.v1"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.host.calendar.manage.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
