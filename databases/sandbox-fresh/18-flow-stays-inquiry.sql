-- Seed: Inquiry before booking — messaging without reservation
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "inquiryBeforeBookingSeed": "18-flow-stays-inquiry.sql",
  "inquiryBeforeBooking": {
    "reuseMessaging": true,
    "noReservationCreated": true,
    "separateFromBookingRequest": true,
    "listingComposer": true,
    "inboxInquiryBadge": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-inquiry', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.messaging.inquiry.v1',
   $n$پرسش قبل از رزرو$n$,
   $d$مهمان بدون ایجاد رزرو پیام می‌فرستد؛ جدا از booking_request؛ از stays.messages$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"noBooking","expression":"inquirySend => !createsBooking","errorMessage":"پرسش نباید رزرو بسازد"},
       {"id":"channel","expression":"inquirySend => usesMessagesApi","errorMessage":"باید از پیام‌رسان موجود استفاده شود"},
       {"id":"separate","expression":"inquiryNotif.type == 'message' && !booking_request","errorMessage":"جدا از درخواست رزرو"},
       {"id":"bookingNote","expression":"message_to_host => onlyWithBookingRequest","errorMessage":"یادداشت رزرو ≠ پرسش"}
     ]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

UPDATE form_specs
SET
  description = 'پرسش مهمان قبل از رزرو — بدون ایجاد رزرو؛ از پیام‌رسان',
  updated_at = NOW()
WHERE key = 'stays.messaging.inquiry.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
