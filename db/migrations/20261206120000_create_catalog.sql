-- Up Migration
-- Category ids are duplicated in db/seeds/ids.ts (CATEGORY_IDS).
-- Business rules live in lib/catalog/logic; the database keeps structure
-- and one money guard (price_cents > 0).

SET lock_timeout = '3s';
SET statement_timeout = '15s';

-- New tables in this transaction are not visible until commit, so a
-- non-concurrent index does not block other sessions. Counts, positions
-- and sizes stay integer: none of them can approach the int4 limit.

-- squawk-ignore prefer-robust-stmts
CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  parent_id uuid REFERENCES categories (id) ON DELETE RESTRICT,
  position integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX categories_parent_id_idx ON categories (parent_id);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE UNIQUE INDEX brands_name_lower_idx ON brands (lower(name));

-- squawk-ignore prefer-robust-stmts
CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  brand_id uuid NOT NULL REFERENCES brands (id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  product_type text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  description text NOT NULL DEFAULT '',
  curator_note text NOT NULL DEFAULT '',
  material text,
  country_of_origin text,
  care text,
  mapa_registration text,
  lead_time_days integer, -- squawk-ignore prefer-bigint-over-int
  made_to_order boolean NOT NULL DEFAULT false,
  returnable boolean NOT NULL DEFAULT true,
  search_text text NOT NULL DEFAULT '',
  version integer NOT NULL DEFAULT 1, -- squawk-ignore prefer-bigint-over-int
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  archived_at timestamptz
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX products_brand_id_idx ON products (brand_id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX products_category_id_idx ON products (category_id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX products_status_idx ON products (status);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE product_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  name text NOT NULL,
  position integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  UNIQUE (id, product_id)
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX product_options_product_id_idx ON product_options (product_id);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE product_option_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  option_id uuid NOT NULL,
  product_id uuid NOT NULL,
  value text NOT NULL,
  position integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  UNIQUE (id, option_id, product_id),
  FOREIGN KEY (option_id, product_id)
    REFERENCES product_options (id, product_id) ON DELETE CASCADE
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX product_option_values_option_idx
  ON product_option_values (option_id, product_id);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  sku text,
  gtin text,
  price_cents integer NOT NULL CHECK (price_cents > 0), -- squawk-ignore prefer-bigint-over-int
  units_per_pack integer NOT NULL DEFAULT 1, -- squawk-ignore prefer-bigint-over-int
  net_content integer, -- squawk-ignore prefer-bigint-over-int
  net_content_unit text,
  dog_weight_min_kg numeric(5, 1),
  dog_weight_max_kg numeric(5, 1),
  length_cm numeric(6, 1),
  width_cm numeric(6, 1),
  height_cm numeric(6, 1),
  capacity_ml integer, -- squawk-ignore prefer-bigint-over-int
  shipping_weight_g integer, -- squawk-ignore prefer-bigint-over-int
  box_length_mm integer, -- squawk-ignore prefer-bigint-over-int
  box_width_mm integer, -- squawk-ignore prefer-bigint-over-int
  box_height_mm integer, -- squawk-ignore prefer-bigint-over-int
  position integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, product_id)
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX product_variants_product_id_idx ON product_variants (product_id);
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE UNIQUE INDEX product_variants_sku_idx
  ON product_variants (sku) WHERE sku IS NOT NULL;
-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE UNIQUE INDEX product_variants_gtin_idx
  ON product_variants (gtin) WHERE gtin IS NOT NULL;

-- squawk-ignore prefer-robust-stmts
CREATE TABLE variant_option_values (
  variant_id uuid NOT NULL,
  option_id uuid NOT NULL,
  option_value_id uuid NOT NULL,
  product_id uuid NOT NULL,
  PRIMARY KEY (variant_id, option_id),
  FOREIGN KEY (variant_id, product_id)
    REFERENCES product_variants (id, product_id) ON DELETE CASCADE,
  FOREIGN KEY (option_value_id, option_id, product_id)
    REFERENCES product_option_values (id, option_id, product_id)
    ON DELETE CASCADE
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX variant_option_values_value_idx
  ON variant_option_values (option_value_id, option_id, product_id);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE product_facets (
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  facet_key text NOT NULL,
  value_key text NOT NULL,
  PRIMARY KEY (product_id, facet_key, value_key)
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX product_facets_value_idx ON product_facets (facet_key, value_key);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE label_details (
  product_id uuid PRIMARY KEY REFERENCES products (id) ON DELETE CASCADE,
  classification text,
  composition text NOT NULL DEFAULT '',
  manufacturer_name text,
  manufacturer_cnpj text,
  usage_notes text,
  storage_after_opening text,
  storage_after_opening_hours integer, -- squawk-ignore prefer-bigint-over-int
  energy_kcal_per_kg integer, -- squawk-ignore prefer-bigint-over-int
  yield_days integer, -- squawk-ignore prefer-bigint-over-int
  warnings text
);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE food_nutrients (
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  nutrient_key text NOT NULL,
  value numeric(10, 2) NOT NULL,
  position integer NOT NULL DEFAULT 0, -- squawk-ignore prefer-bigint-over-int
  PRIMARY KEY (product_id, nutrient_key)
);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE dosage_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  weight_min_kg numeric(5, 1) NOT NULL,
  weight_max_kg numeric(5, 1) NOT NULL,
  amount_min numeric(8, 1) NOT NULL,
  amount_max numeric(8, 1) NOT NULL,
  amount_unit text NOT NULL,
  life_stage text,
  position integer NOT NULL DEFAULT 0 -- squawk-ignore prefer-bigint-over-int
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX dosage_rows_product_id_idx ON dosage_rows (product_id);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE variant_fit (
  variant_id uuid PRIMARY KEY REFERENCES product_variants (id) ON DELETE CASCADE,
  neck_min_cm numeric(5, 1),
  neck_max_cm numeric(5, 1),
  chest_min_cm numeric(5, 1),
  chest_max_cm numeric(5, 1),
  back_min_cm numeric(5, 1),
  back_max_cm numeric(5, 1)
);

-- squawk-ignore prefer-robust-stmts
CREATE TABLE personalization_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  label text NOT NULL,
  max_length integer NOT NULL, -- squawk-ignore prefer-bigint-over-int
  required boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0 -- squawk-ignore prefer-bigint-over-int
);

-- squawk-ignore prefer-robust-stmts,require-concurrent-index-creation
CREATE INDEX personalization_fields_product_id_idx
  ON personalization_fields (product_id);

INSERT INTO categories (id, name, slug, position)
VALUES
  ('a1d30000-0000-4000-8000-000000000001', 'Materiais de adestramento', 'materiais-de-adestramento', 1),
  ('a1d30000-0000-4000-8000-000000000002', 'Petiscos naturais', 'petiscos-naturais', 2),
  ('a1d30000-0000-4000-8000-000000000003', 'Alimentação natural', 'alimentacao-natural', 3),
  ('a1d30000-0000-4000-8000-000000000004', 'Brinquedos', 'brinquedos', 4),
  ('a1d30000-0000-4000-8000-000000000005', 'Higiene e cuidados', 'higiene-e-cuidados', 5),
  ('a1d30000-0000-4000-8000-000000000006', 'Comedouros e acessórios', 'comedouros-e-acessorios', 6),
  ('a1d30000-0000-4000-8000-000000000007', 'Passeio', 'passeio', 7),
  ('a1d30000-0000-4000-8000-000000000008', 'Suplementos e bem-estar', 'suplementos-e-bem-estar', 8);
