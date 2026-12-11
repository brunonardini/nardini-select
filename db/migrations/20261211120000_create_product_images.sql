-- Up Migration
-- Product photos. The bytes live in the catalog image store (Netlify
-- Blobs, or .data/catalog-images locally) under
-- `<blob_key>/<width>.webp`; this table only references them. Removing
-- a row leaves the blobs for `npm run catalog:sweep`.

SET lock_timeout = '3s';
SET statement_timeout = '15s';

-- New tables in this transaction are not visible until commit, so a
-- non-concurrent index does not block other sessions. Sizes and
-- positions stay integer: none of them can approach the int4 limit.

-- squawk-ignore prefer-robust-stmts
CREATE TABLE product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  variant_id uuid,
  blob_key text NOT NULL,
  width integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  height integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  alt_text text NOT NULL,
  position integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- A deleted draft variant leaves its photos on the product.
  FOREIGN KEY (variant_id, product_id)
    REFERENCES product_variants (id, product_id)
    ON DELETE SET NULL (variant_id)
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX product_images_product_id_idx
  ON product_images (product_id, position);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX product_images_variant_idx
  ON product_images (variant_id, product_id);
-- The image route serves a key only while a row references it.
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX product_images_blob_key_idx ON product_images (blob_key);
