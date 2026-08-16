-- Seed: Zarinpal Payment flow (Iran PSP) for stays
-- پیش‌نیاز: 03 + 06 + 12 (booking lifecycle / payment forms / FSM)
-- Runtime instances → stays.flow_process_registry (see 22-stays-zarinpal-registry.sql)
-- اجرا: npm run sandbox:seed  یا psql روی flow_orchestrator

BEGIN;

UPDATE domains
SET config = config || $dc${
  "zarinpalPaymentSeed": "22-flow-stays-zarinpal-payment.sql",
  "zarinpalPayment": {
    "flowKey": "stays.payment.zarinpal.v1",
    "provider": "zarinpal",
    "currency": "IRR",
    "purposes": ["booking_payment", "wallet_topup", "gift_card_purchase"],
    "statusMap": {
      "pending": "requires_payment",
      "authorized": "authorized",
      "verified": "succeeded",
      "failed": "failed",
      "cancelled": "cancelled"
    },
    "ledger": "stays.payments",
    "callbackPath": "/api/v1/stays/payments/zarinpal/callback",
    "demoFallbackWhenMerchantEmpty": false,
    "amountSource": "bookings.total_price",
    "verifyRequired": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.payment.zarinpal.form.v1',
  1, 'PUBLISHED',
  'پرداخت زرین‌پال',
  'شروع پرداخت ریالی از طریق زرین‌پال (یا دمو اگر Merchant خالی باشد)',
  'stays',
  $s${
    "sections":[
      {
        "id":"pay",
        "title":"پرداخت",
        "columns":2,
        "fields":[
          {"id":"bookingId","type":"number","label":"شناسه رزرو","required":true},
          {"id":"amount","type":"number","label":"مبلغ (ریال)","required":true,"min":1},
          {"id":"purpose","type":"select","label":"هدف","required":true,"options":[
            {"value":"booking_payment","label":"پرداخت رزرو"},
            {"value":"wallet_topup","label":"شارژ کیف‌پول"},
            {"value":"gift_card_purchase","label":"خرید گیفت‌کارت"}
          ]},
          {"id":"description","type":"textarea","label":"توضیح","rows":2}
        ]
      }
    ],
    "decisions":["START_PAYMENT","CANCEL"],
    "settings":{"dir":"rtl"}
  }$s$::jsonb,
  'seed:stays-zarinpal-payment', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.payment.zarinpal.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-zarinpal-payment', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.payment.zarinpal.amount.v1',
   $n$مبلغ زرین‌پال$n$,
   $d$مبلغ باید مثبت و به ریال باشد؛ currency فقط IRR$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"amount_pos","expression":"amount > 0","errorMessage":"مبلغ باید مثبت باشد"},
       {"id":"currency_irr","expression":"currency == 'IRR'","errorMessage":"فقط ریال مجاز است"}
     ]
   }$s$),
  ('stays.rule.payment.zarinpal.verify.v1',
   $n$تأیید callback زرین‌پال$n$,
   $d$authority باید با stays.payments.authority یکی باشد؛ Status=OK → succeeded$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"authority_match","expression":"callback.authority == payment.authority","errorMessage":"authority نامعتبر"},
       {"id":"verify_ok","expression":"callback.Status == 'OK' => payment.status == 'succeeded'","errorMessage":"Verify ناموفق"}
     ]
   }$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO task_specs (id, key, version, status, name, description, task_type, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, tt, 'stays', s::jsonb, 'seed:stays-zarinpal-payment', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.task.payment.zarinpal.start.v1',
   $n$شروع پرداخت زرین‌پال$n$,
   $d$POST /payments/zarinpal/request → authority + redirect URL$d$,
   'task.send',
   $s${"endpoint":"/api/v1/stays/payments/zarinpal/request","method":"POST","continueOnError":false}$s$),
  ('stays.task.payment.zarinpal.form.v1',
   $n$فرم پرداخت زرین‌پال$n$,
   $d$formKey zarinpal$d$,
   'task.form',
   $s${"formKey":"stays.payment.zarinpal.form.v1","assignedRole":"GUEST","decisions":["START_PAYMENT","CANCEL"]}$s$),
  ('stays.task.payment.zarinpal.verify.v1',
   $n$Verify زرین‌پال$n$,
   $d$GET/POST callback → VerifyTransaction$d$,
   'task.send',
   $s${"endpoint":"/api/v1/stays/payments/zarinpal/callback","method":"GET","continueOnError":false}$s$)
) AS t(k, n, d, tt, s)
WHERE NOT EXISTS (
  SELECT 1 FROM task_specs x
  WHERE x.key = t.k
    AND x.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

INSERT INTO flow_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(),
  'stays.payment.zarinpal.v1',
  1, 'PUBLISHED',
  $fn$فلو پرداخت زرین‌پال$fn$,
  $fd$PaymentRequest → redirect → callback Verify → stays.payments.status=succeeded$fd$,
  'stays',
  $fs${
    "key":"stays.payment.zarinpal.v1",
    "name":"فلو پرداخت زرین‌پال",
    "description":"درگاه زرین‌پال برای رزرو / شارژ کیف‌پول / گیفت‌کارت — ledger در stays.payments",
    "domain":"stays",
    "version":1,
    "flowCategory":"multi-role",
    "initialNode":"start",
    "terminalNodes":["end_paid","end_failed","end_cancelled"],
    "meta":{
      "roles":["GUEST","SYSTEM"],
      "provider":"zarinpal",
      "mfPages":["/stays/checkout","/stays/trips"],
      "linkedForms":["stays.payment.zarinpal.form.v1"],
      "ruleSpecKeys":[
        "stays.rule.payment.zarinpal.amount.v1",
        "stays.rule.payment.zarinpal.verify.v1"
      ],
      "registry":{
        "table":"stays.flow_process_registry",
        "subjectType":"stays.payment",
        "flowKey":"stays.payment.zarinpal.v1"
      }
    },
    "nodes":{
      "start":{"id":"start","type":"task.start","name":"شروع","next":"pay_form"},
      "pay_form":{
        "id":"pay_form","type":"task.form","name":"فرم پرداخت",
        "taskKey":"stays.task.payment.zarinpal.form.v1",
        "config":{"formKey":"stays.payment.zarinpal.form.v1","assignedRole":"GUEST","decisions":["START_PAYMENT","CANCEL"]},
        "branches":[
          {"decision":"START_PAYMENT","target":"validate_amount"},
          {"decision":"CANCEL","target":"end_cancelled"}
        ]
      },
      "validate_amount":{
        "id":"validate_amount","type":"task.rules","name":"اعتبار مبلغ",
        "config":{"ruleKeys":["stays.rule.payment.zarinpal.amount.v1"]},
        "next":"request_payment"
      },
      "request_payment":{
        "id":"request_payment","type":"task.send","name":"PaymentRequest",
        "taskKey":"stays.task.payment.zarinpal.start.v1",
        "config":{"endpoint":"/api/v1/stays/payments/zarinpal/request","method":"POST"},
        "next":"await_callback"
      },
      "await_callback":{
        "id":"await_callback","type":"task.send","name":"انتظار callback",
        "taskKey":"stays.task.payment.zarinpal.verify.v1",
        "config":{"endpoint":"/api/v1/stays/payments/zarinpal/callback","method":"GET"},
        "next":"validate_verify"
      },
      "validate_verify":{
        "id":"validate_verify","type":"task.rules","name":"اعتبار Verify",
        "config":{"ruleKeys":["stays.rule.payment.zarinpal.verify.v1"]},
        "next":"route_result"
      },
      "route_result":{
        "id":"route_result","type":"task.router","name":"نتیجه پرداخت",
        "config":{
          "conditions":[
            {"condition":"payment.status == 'succeeded'","next":"end_paid"},
            {"condition":"payment.status == 'cancelled'","next":"end_cancelled"}
          ],
          "default":"end_failed"
        }
      },
      "end_paid":{"id":"end_paid","type":"task.end","name":"پایان — پرداخت موفق"},
      "end_failed":{"id":"end_failed","type":"task.end","name":"پایان — ناموفق"},
      "end_cancelled":{"id":"end_cancelled","type":"task.end","name":"پایان — لغو"}
    }
  }$fs$::jsonb,
  'seed:stays-zarinpal-payment', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM flow_specs f
  WHERE f.key = 'stays.payment.zarinpal.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

-- Keep booking lifecycle aware of Zarinpal as payment provider option
UPDATE flow_specs
SET
  spec = jsonb_set(
    COALESCE(spec, '{}'::jsonb),
    '{meta,paymentProviders}',
    '["zarinpal","stripe","demo"]'::jsonb,
    true
  ),
  updated_at = NOW()
WHERE key = 'stays.booking.lifecycle.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
