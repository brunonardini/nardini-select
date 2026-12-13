-- Up Migration
-- Suppliers, and purchases with their items. `lib/purchasing/logic` holds
-- the rules (limits, totals, states, which variants a purchase can take).
-- Totals are computed from the items and never stored.

SET lock_timeout = '3s';
SET statement_timeout = '15s';

-- New tables in this transaction are not visible until commit, so a
-- non-concurrent index does not block other sessions. Quantities, versions
-- and positions stay integer, and so do the amounts limited to
-- R$ 100.000,00. A discount goes up to the item total, so it is bigint.

-- squawk-ignore prefer-robust-stmts
CREATE TABLE suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  cnpj text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE UNIQUE INDEX suppliers_name_lower_idx ON suppliers (lower(name));

-- squawk-ignore prefer-robust-stmts
CREATE TABLE purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft',
  purchased_on date NOT NULL,
  document_number text,
  freight_cents integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  discount_cents bigint NOT NULL DEFAULT 0,
  note text,
  version integer NOT NULL DEFAULT 1, -- squawk-ignore prefer-bigint-over-int
  author_id uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  received_at timestamptz,
  received_by uuid REFERENCES users (id) ON DELETE SET NULL,
  cancelled_at timestamptz,
  cancelled_by uuid REFERENCES users (id) ON DELETE SET NULL
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX purchases_purchased_on_idx
  ON purchases (purchased_on, created_at, id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX purchases_supplier_id_idx ON purchases (supplier_id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX purchases_author_id_idx ON purchases (author_id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX purchases_received_by_idx ON purchases (received_by);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX purchases_cancelled_by_idx ON purchases (cancelled_by);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE purchase_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES purchases (id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES product_variants (id) ON DELETE RESTRICT,
  quantity integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  unit_cost_cents integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  position integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  UNIQUE (purchase_id, variant_id)
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX purchase_items_variant_id_idx ON purchase_items (variant_id);
