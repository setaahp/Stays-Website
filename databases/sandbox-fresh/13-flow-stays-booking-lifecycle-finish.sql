-- Seed: Booking lifecycle finish — timeout notifications + check-in/out/complete forms
-- پیش‌نیاز: 12-flow-stays-booking-fsm.sql
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "bookingLifecycleFinishSeed": "13-flow-stays-booking-lifecycle-finish.sql",
  "bookingLifecycle": {
    "checkIn": true,
    "checkOut": true,
    "completeStay": true,
    "terminalReadOnly": true,
    "dynamicTimeline": true,
    "approvalTimeoutNotify": true,
    "paymentTimeoutNotify": true,
    "autoUnlockOnExpire": true,
    "refundOnCancelByPolicy": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-lifecycle-finish', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.booking.timeout.notify.v1',
   $n$اعلان انقضای تأیید و پرداخت$n$,
   $d$پس از ExpiredApproval / ExpiredPayment به مهمان و میزبان نوتیف بفرست و تاریخ‌ها را آزاد کن$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"approval_notify","expression":"state == 'expired_approval' => guestNotified && hostNotified && datesUnlocked","errorMessage":"انقضای تأیید باید نوتیف و آزادسازی تاریخ داشته باشد"},
       {"id":"payment_notify","expression":"state == 'expired_payment' => guestNotified && hostNotified && datesUnlocked","errorMessage":"انقضای پرداخت باید نوتیف و آزادسازی تاریخ داشته باشد"}
     ]
   }$s$),
  ('stays.rule.booking.lifecycle.stay-actions.v1',
   $n$ورود / خروج / اتمام اقامت$n$,
   $d$confirmed→checked_in→checked_out→completed؛ وضعیت نهایی فقط‌خواندنی$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"checkin","expression":"state == 'confirmed' => canCheckIn","errorMessage":"ورود فقط از confirmed"},
       {"id":"checkout","expression":"state == 'checked_in' => canCheckOut","errorMessage":"خروج فقط پس از ورود"},
       {"id":"complete","expression":"state IN ('checked_out','checked_in') => canComplete","errorMessage":"اتمام اقامت پس از خروج"},
       {"id":"terminal","expression":"isTerminal => readOnly","errorMessage":"وضعیت نهایی فقط‌خواندنی است"}
     ]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Ensure check-in / check-out / complete form specs exist (idempotent touch)
UPDATE form_specs
SET
  description = COALESCE(description, '') || ' · lifecycle FSM',
  updated_at = NOW()
WHERE key IN (
  'stays.booking.checkin.form.v1',
  'stays.booking.complete.form.v1'
)
AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.booking.checkout.form.v1',
  1, 'PUBLISHED',
  'ثبت خروج',
  'میزبان یا مهمان خروج را ثبت می‌کند؛ سپس اتمام اقامت',
  'stays',
  $s${
    "sections":[{"id":"out","title":"خروج","columns":1,"fields":[
      {"id":"bookingId","type":"text","label":"رزرو","readOnly":true,"dir":"ltr"},
      {"id":"checkOutAt","type":"datetime","label":"زمان خروج","required":true},
      {"id":"notes","type":"textarea","label":"یادداشت","rows":2}
    ]}],
    "decisions":["CHECK_OUT"],
    "settings":{"dir":"rtl"}
  }$s$::jsonb,
  'seed:stays-lifecycle-finish', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs
  WHERE key = 'stays.booking.checkout.form.v1'
    AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE flow_specs
SET
  spec = jsonb_set(
    spec,
    '{meta,ruleSpecKeys}',
    COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
      '["stays.rule.booking.timeout.notify.v1","stays.rule.booking.lifecycle.stay-actions.v1"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
