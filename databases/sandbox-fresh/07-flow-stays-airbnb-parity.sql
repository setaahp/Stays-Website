-- Seed: Airbnb-parity UI coverage for Stays (assessment only — no general/)
-- Messages inbox, search filters/map, notifications, settings, host earnings
-- پیش‌نیاز: 03–06

BEGIN;

-- Domain notes
UPDATE domains
SET config = config || $dc${
  "airbnbParitySeed": "07-flow-stays-airbnb-parity.sql",
  "parityFlows": [
    "stays.messaging.inquiry.v1",
    "stays.notifications.inbox.v1",
    "stays.account.settings.v1",
    "stays.account.languages.v1",
    "stays.host.earnings.v1",
    "stays.guest.discovery.v1"
  ],
  "parityUi": {
    "messages": "/stays/messages",
    "notifications": "/stays/notifications",
    "searchFilters": "/stays/search",
    "searchMap": "/stays/search",
    "settings": "/stays/account/settings",
    "languagesCurrency": "/stays/account/languages",
    "help": "/stays/help",
    "giftCards": "/stays/gift-cards",
    "cohost": "/stays/host/cohost",
    "referHost": "/stays/host/refer",
    "earnings": "/stays/host/earnings"
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

-- Search filters form (if missing)
DELETE FROM form_specs WHERE domain = 'stays' AND key IN (
  'stays.search.filters.form.v1',
  'stays.help.center.form.v1',
  'stays.gift.cards.form.v1',
  'stays.host.cohost.form.v1',
  'stays.host.refer.form.v1'
) AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-parity', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.search.filters.form.v1', $n$فیلتر جستجو$n$, $d$قیمت، نوع، امکانات، رزرو آنی$d$,
   $s${"sections":[{"id":"filters","title":"فیلترها","columns":2,"fields":[{"id":"minPrice","type":"number","label":"حداقل قیمت","min":0},{"id":"maxPrice","type":"number","label":"حداکثر قیمت","min":0},{"id":"propertyType","type":"select","label":"نوع اقامتگاه"},{"id":"amenities","type":"multiselect","label":"امکانات"},{"id":"instantBook","type":"checkbox","label":"فقط رزرو آنی"}]}],"decisions":["APPLY","CLEAR"],"settings":{"dir":"rtl"}}$s$),
  ('stays.help.center.form.v1', $n$راهنما$n$, $d$پرسش‌های رایج$d$,
   $s${"sections":[{"id":"help","title":"راهنما","columns":1,"fields":[{"id":"topic","type":"select","label":"موضوع","required":true}]}],"decisions":["OPEN"],"settings":{"dir":"rtl"}}$s$),
  ('stays.gift.cards.form.v1', $n$کارت هدیه$n$, $d$خرید کارت هدیه دمو$d$,
   $s${"sections":[{"id":"gift","title":"کارت هدیه","columns":1,"fields":[{"id":"amount","type":"number","label":"مبلغ","required":true,"min":1}]}],"decisions":["BUY"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.cohost.form.v1', $n$هم‌میزبان$n$, $d$درخواست هم‌میزبان$d$,
   $s${"sections":[{"id":"cohost","title":"هم‌میزبان","columns":1,"fields":[{"id":"notes","type":"textarea","label":"توضیح"}]}],"decisions":["SUBMIT"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.refer.form.v1', $n$معرفی میزبان$n$, $d$اشتراک لینک دعوت$d$,
   $s${"sections":[{"id":"refer","title":"دعوت","columns":1,"fields":[{"id":"inviteUrl","type":"text","label":"لینک","readOnly":true}]}],"decisions":["SHARE"],"settings":{"dir":"rtl"}}$s$)
) AS t(k, n, d, s);

-- Enrich discovery meta with filters + map
UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) || '["stays.search.filters.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{nodes,apply_filters}',
  '{"id":"apply_filters","type":"task.form","name":"فیلترها","config":{"formKey":"stays.search.filters.form.v1","assignedRole":"GUEST","decisions":["APPLY","CLEAR"]},"branches":[{"decision":"APPLY","target":"fetch_results"},{"decision":"CLEAR","target":"fetch_results"}]}'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(spec, '{nodes,search_criteria,next}', '"apply_filters"'::jsonb, true),
    updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
