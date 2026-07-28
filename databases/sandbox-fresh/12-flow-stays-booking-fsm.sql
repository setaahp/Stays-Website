-- Seed: Booking Engine FSM (Airbnb-like) — flows / forms / rules / processes
-- پیش‌نیاز: 03 + 10 + 11
-- lifecycle: stays.booking.lifecycle.v1 (FSM v4)
-- اجرا: npm run sandbox:seed  یا psql روی flow_orchestrator

BEGIN;

UPDATE domains
SET config = config || $dc${
  "bookingFsmSeed": "12-flow-stays-booking-fsm.sql",
  "bookingEngine": {
    "version": 4,
    "modes": ["instant_book", "request_to_book"],
    "states": [
      "draft","request_submitted","waiting_for_host_approval","waiting_for_payment",
      "confirmed","checked_in","checked_out","completed",
      "cancelled_by_guest","cancelled_by_host","declined_by_host",
      "expired_approval","expired_payment","refunded"
    ],
    "terminal": [
      "completed","cancelled_by_guest","cancelled_by_host","declined_by_host",
      "expired_approval","expired_payment","refunded"
    ],
    "nightOccupancy": "[checkIn, checkOut)",
    "checkoutNeverBlocked": true,
    "calendarColors": {
      "pending_approval": "yellow",
      "waiting_payment": "orange",
      "confirmed": "red",
      "cancelled_expired": "none"
    },
    "timeouts": { "approvalHours": 24, "paymentMinutes": 30 },
    "payment": {
      "instantBook": "pay then confirmed",
      "requestToBook": "no capture before host approval"
    }
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

-- فرم تنظیمات موتور رزرو
INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.booking.engine.settings.form.v1',
  1, 'PUBLISHED',
  'تنظیمات موتور رزرو',
  'Instant Book، مهلت تأیید/پرداخت، قفل pending، قوانین اقامت، سیاست لغو',
  'stays',
  $s${
    "sections":[
      {
        "id":"mode",
        "title":"حالت رزرو",
        "columns":2,
        "fields":[
          {"id":"instantBookGlobal","type":"checkbox","label":"رزرو آنی سراسری (Instant Book)"},
          {"id":"hostApprovalRequired","type":"checkbox","label":"پیش‌فرض: نیاز به تأیید میزبان (Request to Book)"}
        ]
      },
      {
        "id":"timeouts",
        "title":"مهلت‌ها",
        "columns":2,
        "fields":[
          {"id":"approvalTimeoutHours","type":"number","label":"مهلت تأیید میزبان (ساعت)","min":1,"default":24,"required":true},
          {"id":"paymentTimeoutMinutes","type":"number","label":"مهلت پرداخت پس از تأیید (دقیقه)","min":5,"default":30,"required":true}
        ]
      },
      {
        "id":"locks",
        "title":"قفل تقویم",
        "columns":1,
        "fields":[
          {"id":"lockPendingBookings","type":"checkbox","label":"قفل شب‌ها هنگام انتظار تأیید میزبان"}
        ]
      },
      {
        "id":"stay",
        "title":"قوانین اقامت",
        "columns":2,
        "fields":[
          {"id":"minimumStay","type":"number","label":"حداقل اقامت (شب)","min":1,"default":1},
          {"id":"maximumStay","type":"number","label":"حداکثر اقامت (شب)","min":1},
          {"id":"advanceNoticeDays","type":"number","label":"اطلاع قبلی (روز)","min":0,"default":0},
          {"id":"bookingWindowDays","type":"number","label":"پنجره رزرو آینده (روز)"},
          {"id":"allowSameDayBooking","type":"checkbox","label":"رزرو همان روز"},
          {"id":"cancellationPolicy","type":"select","label":"سیاست لغو پیش‌فرض","options":[
            {"value":"flexible","label":"انعطاف‌پذیر"},
            {"value":"moderate","label":"متوسط"},
            {"value":"strict","label":"سخت‌گیرانه"}
          ]}
        ]
      }
    ],
    "decisions":["SAVE"],
    "settings":{"dir":"rtl"}
  }$s$::jsonb,
  'seed:stays-booking-fsm', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs
  WHERE key = 'stays.booking.engine.settings.form.v1'
    AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs
SET
  name = 'تنظیمات موتور رزرو',
  description = 'Instant Book، مهلت تأیید/پرداخت، قفل pending، قوانین اقامت، سیاست لغو',
  updated_at = NOW()
WHERE key = 'stays.booking.engine.settings.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- قوانین FSM
INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-booking-fsm', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.booking.fsm.transitions.v1',
   $n$قوانین انتقال وضعیت رزرو (FSM)$n$,
   $d$فقط انتقال‌های معتبر؛ وضعیت نهایی غیرقابل تغییر (به‌جز ادمین)؛ پرداخت قبل از تأیید میزبان ممنوع$d$,
   $s${
     "type":"validation",
     "engine":"bookingFsm",
     "conditions":[
       {"id":"no_pay_before_approval","expression":"state == 'waiting_for_host_approval' => !canPay","errorMessage":"پرداخت قبل از تأیید میزبان مجاز نیست"},
       {"id":"terminal_readonly","expression":"isTerminal => actor == 'admin' || !mutating","errorMessage":"وضعیت نهایی فقط‌خواندنی است"}
     ]
   }$s$),
  ('stays.rule.booking.fsm.calendar.v1',
   $n$تقویم وابسته به وضعیت FSM$n$,
   $d$رنگ و قفل فقط از وضعیت؛ شب‌ها [checkIn,checkOut)؛ روز خروج هرگز مسدود/قرمز نیست$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"night_rule","expression":"occupiedNights == '[checkIn, checkOut)'","errorMessage":"روز خروج نباید اشغال شود"},
       {"id":"waiting_payment_orange","expression":"state == 'waiting_for_payment' => calendarColor == 'orange'","errorMessage":"انتظار پرداخت باید نارنجی باشد"},
       {"id":"pending_yellow","expression":"state == 'waiting_for_host_approval' => calendarColor == 'yellow'","errorMessage":"انتظار تأیید باید زرد باشد"}
     ]
   }$s$),
  ('stays.rule.booking.fsm.timeouts.v1',
   $n$انقضای تأیید و پرداخت$n$,
   $d$بدون پاسخ میزبان → ExpiredApproval؛ بدون پرداخت پس از تأیید → ExpiredPayment؛ تاریخ‌ها آزاد$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"approval_timeout","expression":"approvalDeadlinePassed => state == 'expired_approval'","errorMessage":"مهلت تأیید باید به ExpiredApproval برود"},
       {"id":"payment_timeout","expression":"paymentDeadlinePassed => state == 'expired_payment'","errorMessage":"مهلت پرداخت باید به ExpiredPayment برود"}
     ]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Lifecycle FSM nodes + terminals
UPDATE flow_specs
SET
  name = 'چرخه عمر رزرو اقامت (FSM)',
  description = $d$موتور وضعیت محدود Airbnb-like: Instant Book و Request to Book. وضعیت از پرداخت یا رنگ تقویم استنتاج نمی‌شود.$d$,
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          COALESCE(spec, '{}'::jsonb),
          '{terminalNodes}',
          '["end_completed","end_rejected","end_conflict","end_cancelled","end_expired_approval","end_expired_payment","end_refunded"]'::jsonb
        ),
        '{nodes,checkout_form}',
        '{"id":"checkout_form","type":"form","name":"خروج مهمان"}'::jsonb,
        true
      ),
      '{nodes,end_expired_approval}',
      '{"id":"end_expired_approval","type":"task.end","name":"پایان — انقضای مهلت تأیید"}'::jsonb,
      true
    ),
    '{meta,fsmVersion}',
    '4'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET
  spec = jsonb_set(
    spec,
    '{nodes,end_expired_payment}',
    '{"id":"end_expired_payment","type":"task.end","name":"پایان — انقضای مهلت پرداخت"}'::jsonb,
    true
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
      '["stays.rule.booking.fsm.transitions.v1","stays.rule.booking.fsm.calendar.v1","stays.rule.booking.fsm.timeouts.v1"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- Cancellation flow: distinguish guest vs host cancel terminals
UPDATE flow_specs
SET
  version = GREATEST(COALESCE(version, 1), 2),
  description = $d$لغو مهمان/میزبان، رد میزبان، بازپرداخت طبق سیاست؛ آزادسازی تاریخ‌ها؛ توقف گردش‌کار$d$,
  updated_at = NOW()
WHERE key = 'stays.booking.cancellation.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
