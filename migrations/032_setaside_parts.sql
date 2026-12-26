-- One payment can come out of several set-asides (e.g. Rs 10,000 paid as 6,000 from one and 4,000 from another)
-- and stay a single transaction. A payment from one set-aside keeps using set_aside_id, as every existing one does.
-- A divided one leaves set_aside_id empty and lists its parts here: [{"id": "<set-aside uuid>", "paisa": 600000}, ...].
-- The parts can add up to less than the payment; the rest is regular spending.
-- Only adds a column, so an older deployment on the same database keeps working (it just doesn't count the parts).
ALTER TABLE app.transactions ADD COLUMN IF NOT EXISTS set_aside_parts jsonb
  CHECK (set_aside_parts IS NULL OR (jsonb_typeof(set_aside_parts) = 'array' AND jsonb_array_length(set_aside_parts) BETWEEN 1 AND 10));
CREATE INDEX IF NOT EXISTS transactions_set_aside_parts_idx ON app.transactions USING gin (set_aside_parts jsonb_path_ops)
  WHERE set_aside_parts IS NOT NULL;

DO $$
BEGIN
  IF to_regclass('demo.transactions') IS NOT NULL THEN
    ALTER TABLE demo.transactions ADD COLUMN IF NOT EXISTS set_aside_parts jsonb;
  END IF;
END $$;
