-- Seed: DRAFT rule_specs aligned with Stays POST /listings/:id/publish
-- Source: services/assessment/04-stays/src/routes/listings.ts
-- Status: DRAFT only — do not publish until reviewed in Workflow Studio
-- اجرا: npm run sandbox:seed  (یا اعمال تکی این فایل روی flow_orchestrator)

BEGIN;

INSERT INTO rule_specs (id, key, version, status, name, description, domain, spec, created_by, created_at, updated_at, workspace_id)
SELECT gen_random_uuid(), k, 1, 'DRAFT', n, d, 'stays', s::jsonb, 'seed:publish-rules-draft', NOW(), NOW(),
  (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
FROM (VALUES
  ('stays.rule.listing.stay.address-required.v1',
   $n$آدرس الزامی برای اقامتگاه (API)$n$,
   $d$DRAFT from POST /listings/:id/publish — home && !address.trim()$d$,
   $s${"type":"validation","conditions":[{"id":"address","expression":"address != ''","errorMessage":"address required for home listings"}]}
$s$),

  ('stays.rule.listing.service.min-photos-5.v1',
   $n$سرویس — حداقل ۵ عکس (API)$n$,
   $d$DRAFT from POST /listings/:id/publish — service && photos.length < 5 (also enforced in ServiceHostPhotosPage UI)$d$,
   $s${"type":"validation","conditions":[{"id":"photos5","expression":"photosCount >= 5","errorMessage":"حداقل ۵ عکس اضافه کنید."}]}
$s$),

  ('stays.rule.listing.experience.min-photos-5.v1',
   $n$تجربه — حداقل ۵ عکس (API)$n$,
   $d$DRAFT from POST /listings/:id/publish — experience && photos.length < 5 (also enforced in ExperienceHostPhotosPage UI)$d$,
   $s${"type":"validation","conditions":[{"id":"photos5","expression":"photosCount >= 5","errorMessage":"حداقل ۵ عکس اضافه کنید."}]}
$s$),

  ('stays.rule.listing.service.activity-required.v1',
   $n$activity سرویس الزامی (API)$n$,
   $d$DRAFT from POST /publish — activity_preset || activity_custom.trim() → "Service type required"$d$,
   $s${"type":"validation","conditions":[{"id":"activity","expression":"activityPreset != '' || activityCustom != ''","errorMessage":"Service type required"}]}
$s$),

  ('stays.rule.listing.service.service-types-required.v1',
   $n$service_types غیرخالی (API)$n$,
   $d$DRAFT from POST /publish — service_types.length === 0$d$,
   $s${"type":"validation","conditions":[{"id":"serviceTypes","expression":"serviceTypesCount >= 1","errorMessage":"Define at least one service type"}]}
$s$),

  ('stays.rule.listing.experience.activity-required.v1',
   $n$activity تجربه الزامی (API)$n$,
   $d$DRAFT from POST /publish — activity_preset || activity_custom.trim()$d$,
   $s${"type":"validation","conditions":[{"id":"activity","expression":"activityPreset != '' || activityCustom != ''","errorMessage":"Experience activity required"}]}
$s$),

  ('stays.rule.listing.experience.future-session.v1',
   $n$سانس آینده تجربه (API)$n$,
   $d$DRAFT from POST /publish — listing_sessions.starts_at > NOW()$d$,
   $s${"type":"validation","conditions":[{"id":"futureSession","expression":"hasFutureSession == true","errorMessage":"Add at least one future session before publishing"}]}
$s$),

  ('stays.rule.listing.service.future-session.v1',
   $n$سانس آینده سرویس (API)$n$,
   $d$DRAFT from POST /publish — service requires listing_sessions.starts_at > NOW() (wizard expands svc_availability into 3-week sessions)$d$,
   $s${"type":"validation","conditions":[{"id":"futureSession","expression":"hasFutureSession == true","errorMessage":"Add at least one future session before publishing"}]}
$s$)
) AS t(k, n, d, s)
WHERE NOT EXISTS (
  SELECT 1 FROM rule_specs r
  WHERE r.key = t.k
    AND r.workspace_id = (SELECT id FROM workspaces WHERE key = 'ministry-of-education' LIMIT 1)
);

COMMIT;
