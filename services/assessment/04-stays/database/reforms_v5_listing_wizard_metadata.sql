-- reforms_v5_listing_wizard_metadata.sql
-- Page-wizard become-a-host: explicit privacy_type + generic metadata JSONB on listings.
-- property_type already exists on stays.listings (schema.sql); room_type remains for legacy/search.

ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS privacy_type VARCHAR(20);
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  ALTER TABLE stays.listings ADD CONSTRAINT listings_privacy_type_chk
    CHECK (privacy_type IS NULL OR privacy_type IN ('entire', 'room', 'shared'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
