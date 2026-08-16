-- Seed: catalog row for Zarinpal Payment → stays.flow_process_registry
-- Runs on stays_assessment (after schema + reforms). Idempotent.
-- Does NOT create a live flow_instance; registers the flow_key catalog subject
-- so Studio/API can resolve stays.payment.zarinpal.v1 via the registry pattern.
-- Instance rows for real bookings are written at runtime by processInstanceService.
-- اجرا: npm run sandbox:seed

BEGIN;

CREATE SCHEMA IF NOT EXISTS stays;

-- Placeholder registry entry (nil UUID) for the flow catalog subject.
-- Real payments replace/add rows with real flow_instance_id from orchestrator.
INSERT INTO stays.flow_process_registry (
  flow_instance_id,
  flow_key,
  flow_version,
  subject_type,
  subject_id
)
SELECT
  '00000000-0000-4000-8000-000000000022'::uuid,
  'stays.payment.zarinpal.v1',
  1,
  'stays.payment.catalog',
  'zarinpal'
WHERE EXISTS (
  SELECT 1 FROM information_schema.tables
  WHERE table_schema = 'stays' AND table_name = 'flow_process_registry'
)
AND NOT EXISTS (
  SELECT 1 FROM stays.flow_process_registry
  WHERE flow_key = 'stays.payment.zarinpal.v1'
    AND subject_type = 'stays.payment.catalog'
    AND subject_id = 'zarinpal'
);

COMMIT;
