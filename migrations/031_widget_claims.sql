-- Claude widgets: a Home Screen widget made in the Claude app can't be typed into, so it pairs the other way round.
-- The widget asks Mizan for a claim and shows its short code; the owner types that code in Mizan; on its next refresh
-- the widget collects its own widget key with the claim's secret. Mizan keeps only digests of the secret and the
-- code. A claim lasts 30 minutes, and its key is handed out once it is approved.
CREATE TABLE IF NOT EXISTS app.widget_claims (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  secret_digest  bytea NOT NULL UNIQUE,
  code_digest    bytea NOT NULL UNIQUE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  approved_at    timestamptz,
  device_name    text CHECK (device_name IS NULL OR char_length(device_name) <= 60),
  device_id      uuid REFERENCES app.paired_devices (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS widget_claims_created_idx ON app.widget_claims (created_at DESC);
