-- Up Migration
-- Stock of each variant as an append-only ledger, plus the balance row
-- that concurrent writes lock. `lib/inventory/logic` holds the rules
-- (reasons, limits, no negative balance, one reversal per movement).

SET lock_timeout = '3s';
SET statement_timeout = '15s';

-- New tables in this transaction are not visible until commit, so a
-- non-concurrent index does not block other sessions. Quantities stay
-- integer: a balance is at most 1,000,000 units.

-- squawk-ignore prefer-robust-stmts
CREATE TABLE stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES product_variants (id) ON DELETE RESTRICT,
  quantity integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  balance_after integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  reason text NOT NULL,
  note text,
  reversed_movement_id uuid UNIQUE
    REFERENCES stock_movements (id) ON DELETE RESTRICT,
  author_id uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX stock_movements_variant_created_idx
  ON stock_movements (variant_id, created_at, id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX stock_movements_created_idx ON stock_movements (created_at, id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX stock_movements_author_id_idx ON stock_movements (author_id);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE stock_balances (
  variant_id uuid PRIMARY KEY
    REFERENCES product_variants (id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- A movement is never edited or deleted. The default privileges grant
-- both, and db/provision/roles.sql repeats this after its own grants.
REVOKE UPDATE, DELETE ON TABLE stock_movements FROM app_runtime;
