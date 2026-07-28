-- Seed: Airbnb UX depth for Stays (assessment only — no general/)
-- Trips tabs, host hub, map→listing, deeper filters, header inbox badges
-- پیش‌نیاز: 03–07

BEGIN;

UPDATE domains
SET config = config || $dc${
  "airbnbUxSeed": "08-flow-stays-airbnb-ux.sql",
  "parityUi": {
    "tripsTabs": "/stays/trips",
    "hostHub": "/stays/host/listings",
    "hostCalendar": "/stays/host/listings/:id/calendar",
    "searchMapOpenListing": "/stays/search",
    "headerInbox": "/stays/messages|/stays/notifications",
    "deepFilters": "room_type,bedrooms,beds,baths"
  }
}$dc$::jsonb,
updated_at = NOW()
WHERE id = 'stays';

DELETE FROM form_specs WHERE domain = 'stays' AND key IN (
  'stays.trips.tabs.form.v1',
  'stays.host.hub.form.v1',
  'stays.host.calendar.manage.form.v1',
  'stays.search.map.open.form.v1',
  'stays.search.filters.rooms.form.v1',
  'stays.header.inbox.form.v1'
) AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

INSERT INTO form_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'PUBLISHED', n, d, 'stays', s::jsonb, 'seed:stays-airbnb-ux', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.trips.tabs.form.v1', $n$تب‌های سفر$n$, $d$آینده / گذشته / لغوشده$d$,
   $s${"sections":[{"id":"tabs","title":"سفرها","columns":1,"fields":[{"id":"tab","type":"select","label":"تب","required":true,"options":[{"value":"upcoming","label":"آینده"},{"value":"past","label":"گذشته"},{"value":"cancelled","label":"لغوشده"}]}]}],"decisions":["VIEW"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.hub.form.v1', $n$هاب میزبان$n$, $d$ناوبری داشبورد میزبان$d$,
   $s${"sections":[{"id":"nav","title":"میزبانی","columns":1,"fields":[{"id":"section","type":"select","label":"بخش","options":[{"value":"listings","label":"آگهی‌ها"},{"value":"reservations","label":"رزروها"},{"value":"messages","label":"پیام‌ها"},{"value":"earnings","label":"درآمد"}]}]}],"decisions":["OPEN"],"settings":{"dir":"rtl"}}$s$),
  ('stays.host.calendar.manage.form.v1', $n$تقویم میزبان$n$, $d$مسدود کردن روز و قیمت پایه$d$,
   $s${"sections":[{"id":"cal","title":"تقویم","columns":2,"fields":[{"id":"date","type":"date","label":"تاریخ","required":true},{"id":"blocked","type":"checkbox","label":"مسدود"},{"id":"basePrice","type":"number","label":"قیمت پایه","min":1}]}],"decisions":["SAVE"],"settings":{"dir":"rtl"}}$s$),
  ('stays.search.map.open.form.v1', $n$باز کردن از نقشه$n$, $d$کلیک پین → جزئیات آگهی$d$,
   $s${"sections":[{"id":"map","title":"نقشه","columns":1,"fields":[{"id":"listingId","type":"number","label":"شناسه آگهی","required":true}]}],"decisions":["OPEN"],"settings":{"dir":"rtl"}}$s$),
  ('stays.search.filters.rooms.form.v1', $n$فیلتر اتاق و تخت$n$, $d$نوع فضا، اتاق، تخت، حمام$d$,
   $s${"sections":[{"id":"rooms","title":"اتاق و تخت","columns":2,"fields":[{"id":"roomType","type":"select","label":"نوع فضا"},{"id":"bedrooms","type":"number","label":"اتاق خواب","min":0},{"id":"beds","type":"number","label":"تخت","min":0},{"id":"baths","type":"number","label":"حمام","min":0}]}],"decisions":["APPLY","CLEAR"],"settings":{"dir":"rtl"}}$s$),
  ('stays.header.inbox.form.v1', $n$بج صندوق$n$, $d$اعلان و پیام خوانده‌نشده در هدر$d$,
   $s${"sections":[{"id":"inbox","title":"صندوق","columns":1,"fields":[{"id":"unreadNotifications","type":"number","label":"اعلان","readOnly":true},{"id":"unreadMessages","type":"number","label":"پیام","readOnly":true}]}],"decisions":["OPEN_MESSAGES","OPEN_NOTIFICATIONS"],"settings":{"dir":"rtl"}}$s$)
) AS t(k, n, d, s);

-- Enrich existing search filters form meta
UPDATE form_specs
SET spec = jsonb_set(
  spec,
  '{sections,0,fields}',
  COALESCE(spec->'sections'->0->'fields', '[]'::jsonb) ||
  '[{"id":"roomType","type":"select","label":"نوع فضا"},{"id":"bedrooms","type":"number","label":"اتاق خواب","min":0},{"id":"beds","type":"number","label":"تخت","min":0},{"id":"baths","type":"number","label":"حمام","min":0}]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.search.filters.form.v1'
  AND domain = 'stays'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

-- Link calendar manage form into listing edit flow if present
UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) ||
  '["stays.host.calendar.manage.form.v1","stays.host.hub.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key IN ('stays.listing.edit.v1', 'stays.host.earnings.v1')
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) ||
  '["stays.trips.tabs.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.trips.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

UPDATE flow_specs
SET spec = jsonb_set(
  spec,
  '{meta,linkedForms}',
  COALESCE(spec->'meta'->'linkedForms', '[]'::jsonb) ||
  '["stays.search.map.open.form.v1","stays.search.filters.rooms.form.v1"]'::jsonb,
  true
),
updated_at = NOW()
WHERE key = 'stays.guest.discovery.v1'
  AND workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1);

COMMIT;
