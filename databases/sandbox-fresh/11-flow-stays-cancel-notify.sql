-- Guest/host cancel: notify counterpart, leave "awaiting host", end_cancelled terminals
-- پیش‌نیاز: 03 + 10

BEGIN;

UPDATE domains
SET config = config || $dc${
  "cancelNotifySeed": "11-flow-stays-cancel-notify.sql",
  "cancellationRules": {
    "guestCancelPending": "status=cancelled, host notified, request notifs superseded, no longer awaiting host",
    "notifyHostOnGuestCancel": true,
    "notifyGuestOnHostCancel": true,
    "pendingRefund": 0
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

-- فرم کنسلی: توضیح لغو درخواست در انتظار
UPDATE form_specs
SET
  description = $d$مهمان یا میزبان لغو می‌کند؛ اگر درخواست هنوز pending باشد میزبان نوتیف لغو می‌گیرد و دیگر منتظر تأیید نیست$d$,
  spec = $s${
    "sections":[{
      "id":"cancel",
      "title":"کنسلی",
      "columns":1,
      "fields":[
        {"id":"initiatorRole","type":"select","label":"درخواست‌دهنده","required":true,"options":[{"value":"guest","label":"مهمان"},{"value":"host","label":"میزبان"}]},
        {"id":"reason","type":"textarea","label":"دلیل","required":true,"rows":3},
        {"id":"notifyCounterpart","type":"checkbox","label":"اطلاع به طرف مقابل","defaultValue":true,"readOnly":true,"help":"با لغو مهمان، میزبان حتماً مطلع می‌شود"}
      ]
    }],
    "decisions":["SUBMIT"],
    "settings":{"dir":"rtl"},
    "rules":{"pendingCancelEndsApproval":true,"hostNotifiedOnGuestCancel":true}
  }$s$::jsonb,
  updated_at = NOW()
WHERE key = 'stays.cancellation.request.form.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

DELETE FROM rule_specs
WHERE key IN (
  'stays.rule.booking.cancel-notify-host.v1',
  'stays.rule.booking.cancel-clears-pending.v1'
)
AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-cancel-notify', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.booking.cancel-notify-host.v1',
   $n$نوتیف لغو برای میزبان$n$,
   $d$اگر مهمان لغو کند، میزبان باید نوتیف booking_cancelled بگیرد$d$,
   $s${"type":"validation","conditions":[{"id":"notify","expression":"cancelledBy == 'GUEST' => hostNotified == true","errorMessage":"میزبان باید از لغو مطلع شود"}]} $s$),
  ('stays.rule.booking.cancel-clears-pending.v1',
   $n$لغو درخواست، انتظار تأیید را می‌بندد$n$,
   $d$بعد از cancel، وضعیت دیگر pending_approval نیست و فرایند روی end_cancelled است$d$,
   $s${"type":"validation","conditions":[{"id":"cleared","expression":"status IN ('cancelled','refunded') && currentNode != 'host_decision'","errorMessage":"رزرو لغو‌شده نباید منتظر تأیید میزبان بماند"}]} $s$)
) AS t(k, n, d, s);

-- Lifecycle: end_cancelled terminal
UPDATE flow_specs
SET
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        spec,
        '{terminalNodes}',
        '["end_completed","end_rejected","end_conflict","end_cancelled"]'::jsonb
      ),
      '{nodes,end_cancelled}',
      '{"id":"end_cancelled","type":"task.end","name":"پایان — لغو شده (دیگر منتظر تأیید نیست)"}'::jsonb,
      true
    ),
    '{meta,ruleSpecKeys}',
    COALESCE(spec->'meta'->'ruleSpecKeys', '[]'::jsonb) ||
      '["stays.rule.booking.cancel-notify-host.v1","stays.rule.booking.cancel-clears-pending.v1"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- Cancellation flow: end_cancelled + notify host task description
UPDATE flow_specs
SET
  description = $fd$لغو توسط مهمان/میزبان → نوتیف طرف مقابل → آزادسازی تاریخ → پایان (دیگر در انتظار تأیید میزبان نیست)$fd$,
  spec = jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          spec,
          '{terminalNodes}',
          '["end_refunded","end_cancelled","end_disputed"]'::jsonb
        ),
        '{nodes,end_cancelled}',
        '{"id":"end_cancelled","type":"task.end","name":"پایان — لغو بدون بازپرداخت (مثلاً درخواست pending)"}'::jsonb,
        true
      ),
      '{nodes,notify_counterpart}',
      '{"id":"notify_counterpart","type":"task.send","name":"اطلاع به طرف مقابل","description":"اگر مهمان لغو کند → نوتیف میزبان (booking_cancelled) و بستن نوتیف‌های درخواست باز","config":{"endpoint":"/api/v1/stays/bookings/:id/cancel","method":"POST","continueOnError":true},"next":"unlock_dates"}'::jsonb,
      true
    ),
    '{meta,ruleSpecKeys}',
    '["stays.rule.cancellation.policy-refund.v1","stays.rule.booking.cancel-notify-host.v1","stays.rule.booking.cancel-clears-pending.v1"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.cancellation.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
