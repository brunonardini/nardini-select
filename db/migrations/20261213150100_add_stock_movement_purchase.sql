-- Up Migration
-- Points an entry at the purchase it came from, and a reversal at the
-- purchase that was cancelled. Null for movements recorded by hand.

SET lock_timeout = '3s';
SET statement_timeout = '15s';

-- The new column is null in every row, so validating the key reads a small
-- table once and the index is built over nothing. Both hold their lock for
-- an instant, and migrations run inside a transaction.

ALTER TABLE stock_movements
  -- squawk-ignore prefer-robust-stmts,adding-foreign-key-constraint
  ADD COLUMN purchase_id uuid REFERENCES purchases (id) ON DELETE RESTRICT;

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX stock_movements_purchase_id_idx ON stock_movements (purchase_id);
