-- Up Migration
-- What a kit is made of: variants of other products, with a quantity.
-- The kit keeps its own price on its single variant. `lib/catalog/logic`
-- holds the rules (limits, active components, no kit inside a kit).

SET lock_timeout = '3s';
SET statement_timeout = '15s';

-- New tables in this transaction are not visible until commit, so a
-- non-concurrent index does not block other sessions.

-- squawk-ignore prefer-robust-stmts
CREATE TABLE kit_components (
  kit_product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES product_variants (id) ON DELETE RESTRICT,
  quantity integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  PRIMARY KEY (kit_product_id, variant_id)
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX kit_components_variant_id_idx ON kit_components (variant_id);
