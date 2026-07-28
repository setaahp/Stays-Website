-- Per-night instant book (selective dates) for stays listings.
-- Rules: platform instant_book_global AND listing.instant_book.
-- If instant_book_selective, every night in [check_in, check_out) must be in
-- instant_book_dates; otherwise the stay is request_to_book.

ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS instant_book_selective BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stays.listings ADD COLUMN IF NOT EXISTS instant_book_dates JSONB NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO flow.forms (form_id, version, title, schema_json, ui_schema_json)
VALUES (
  'stays.host.calendar.instant-day.form',
  'v1',
  'Host calendar — mark night for instant book',
  '{
    "type": "object",
    "properties": {
      "date": { "type": "string", "format": "date" },
      "instant": { "type": "boolean" }
    },
    "required": ["date", "instant"]
  }'::jsonb,
  '{}'::jsonb
)
ON CONFLICT (form_id, version) DO UPDATE SET
  title = EXCLUDED.title,
  schema_json = EXCLUDED.schema_json,
  updated_at = NOW();

INSERT INTO flow.forms (form_id, version, title, schema_json, ui_schema_json)
VALUES (
  'stays.listing.instant-book-scope.form',
  'v1',
  'Listing instant book scope (off / all / selected nights)',
  '{
    "type": "object",
    "properties": {
      "instant_book": { "type": "boolean" },
      "instant_book_selective": { "type": "boolean" },
      "instant_book_dates": {
        "type": "array",
        "items": { "type": "string", "format": "date" }
      }
    },
    "required": ["instant_book"]
  }'::jsonb,
  '{}'::jsonb
)
ON CONFLICT (form_id, version) DO UPDATE SET
  title = EXCLUDED.title,
  schema_json = EXCLUDED.schema_json,
  updated_at = NOW();
