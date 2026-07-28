-- Seed: Listing pricing discounts (weekly / monthly / early bird / last minute)
-- اجرا: npm run sandbox:seed

BEGIN;

UPDATE domains
SET config = config || $dc${
  "listingDiscountsSeed": "17-flow-stays-listing-discounts.sql",
  "listingDiscounts": {
    "weekly": true,
    "monthly": true,
    "earlyBird": true,
    "lastMinute": true,
    "autoApplyPricingEngine": true,
    "autoApplyBookingWidget": true
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-listing-discounts', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.listing.pricing-discounts.v1',
   $n$تخفیف‌های قیمت اقامت$n$,
   $d$هفتگی (≥۷)، ماهانه (≥۲۸)، زود هنگام، لحظه آخر — خودکار در موتور قیمت و ویجت رزرو$d$,
   $s${
     "type":"validation",
     "conditions":[
       {"id":"weekly","expression":"nights >= 7 => weeklyPctAppliedOrZero","errorMessage":"تخفیف هفتگی"},
       {"id":"monthly","expression":"nights >= 28 => monthlyPctAppliedOrZero","errorMessage":"تخفیف ماهانه بر هفتگی اولویت دارد"},
       {"id":"early","expression":"leadDays >= earlyBirdDays => earlyBirdPct","errorMessage":"تخفیف زود هنگام"},
       {"id":"last","expression":"leadDays <= lastMinuteDays => lastMinutePct","errorMessage":"تخفیف لحظه آخر"},
       {"id":"fee","expression":"serviceFeeOnDiscountedSubtotal","errorMessage":"کارمزد روی مبلغ پس از تخفیف"}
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
  'stays.listing.discounts.form.v1',
  1, 'PUBLISHED',
  'تخفیف‌های آگهی',
  'میزبان تخفیف هفتگی/ماهانه/زود هنگام/لحظه آخر را تنظیم می‌کند',
  'stays',
  $s${
    "sections":[{"id":"discounts","title":"تخفیف","columns":2,"fields":[
      {"id":"weekly_pct","type":"number","label":"تخفیف هفتگی ٪","min":0,"max":100},
      {"id":"monthly_pct","type":"number","label":"تخفیف ماهانه ٪","min":0,"max":100},
      {"id":"early_bird_days","type":"number","label":"زود هنگام (روز)","min":0},
      {"id":"early_bird_pct","type":"number","label":"تخفیف زود هنگام ٪","min":0,"max":100},
      {"id":"last_minute_days","type":"number","label":"لحظه آخر (روز)","min":0},
      {"id":"last_minute_pct","type":"number","label":"تخفیف لحظه آخر ٪","min":0,"max":100}
    ]}]
  }$s$,
  'seed:stays-listing-discounts', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
WHERE NOT EXISTS (
  SELECT 1 FROM form_specs f
  WHERE f.key = 'stays.listing.discounts.form.v1'
    AND f.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
