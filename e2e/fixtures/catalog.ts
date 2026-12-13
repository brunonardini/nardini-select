import pg from 'pg';

import { CATEGORY_IDS } from '../../db/seeds/ids';
import { searchText } from '../../lib/catalog/logic/text';
import { withDatabaseName } from '../database-env';

async function withDb<T>(run: (client: pg.Client) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set.');
  const client = new pg.Client({ connectionString: withDatabaseName(url) });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** A marker unique to this worker and run, so retries never collide. */
export function runToken(slot: number): string {
  return `w${slot}${Date.now().toString(36)}`;
}

/** A brand and a draft product of type `alimento`, made directly in the database. */
export async function createDraft(token: string): Promise<{
  productId: string;
  brandId: string;
  name: string;
  brand: string;
}> {
  const brand = `Marca ${token}`;
  const name = `Petisco ${token}`;
  return withDb(async (client) => {
    const brandRow = await client.query<{ id: string }>(
      `insert into brands (name, slug) values ($1, $2) returning id`,
      [brand, `marca-${token}`],
    );
    const brandId = brandRow.rows[0]!.id;
    const product = await client.query<{ id: string }>(
      `insert into products
         (slug, name, brand_id, category_id, product_type, search_text)
       values ($1, $2, $3, $4, 'alimento', $5)
       returning id`,
      [
        `petisco-${token}`,
        name,
        brandId,
        CATEGORY_IDS['petiscos-naturais'],
        searchText({ name, brand, skus: [] }),
      ],
    );
    return { productId: product.rows[0]!.id, brandId, name, brand };
  });
}

export async function productName(productId: string): Promise<string> {
  return withDb(async (client) => {
    const row = await client.query<{ name: string }>(
      'select name from products where id = $1',
      [productId],
    );
    return row.rows[0]!.name;
  });
}

/** A role with exactly these permission keys. */
export async function createRole(
  name: string,
  keys: string[],
): Promise<string> {
  return withDb(async (client) => {
    const role = await client.query<{ id: string }>(
      'insert into roles (name) values ($1) returning id',
      [name],
    );
    const id = role.rows[0]!.id;
    for (const key of keys) {
      await client.query(
        'insert into role_permissions (role_id, permission_key) values ($1, $2)',
        [id, key],
      );
    }
    return id;
  });
}

export async function setPermissions(
  roleId: string,
  keys: string[],
): Promise<void> {
  await withDb(async (client) => {
    await client.query('delete from role_permissions where role_id = $1', [
      roleId,
    ]);
    for (const key of keys) {
      await client.query(
        'insert into role_permissions (role_id, permission_key) values ($1, $2)',
        [roleId, key],
      );
    }
  });
}

export async function deleteRole(roleId: string): Promise<void> {
  await withDb(async (client) => {
    await client.query('update users set role_id = null where role_id = $1', [
      roleId,
    ]);
    await client.query('delete from roles where id = $1', [roleId]);
  });
}

/**
 * A top-level category with three subcategories (A, B, C in that order),
 * named after the token so each test reorders only its own group.
 */
export async function createCategoryGroup(token: string): Promise<{
  parentId: string;
  parent: string;
  children: [string, string, string];
}> {
  const parent = `Grupo ${token}`;
  const children: [string, string, string] = [
    `A ${token}`,
    `B ${token}`,
    `C ${token}`,
  ];
  return withDb(async (client) => {
    const row = await client.query<{ id: string }>(
      `insert into categories (name, slug, position)
       values ($1, $2, (select coalesce(max(position), 0) + 1
                        from categories where parent_id is null))
       returning id`,
      [parent, `grupo-${token}`],
    );
    const parentId = row.rows[0]!.id;
    for (const [index, name] of children.entries()) {
      await client.query(
        `insert into categories (name, slug, parent_id, position)
         values ($1, $2, $3, $4)`,
        [
          name,
          `${name.toLowerCase().replace(/\s+/g, '-')}`,
          parentId,
          index + 1,
        ],
      );
    }
    return { parentId, parent, children };
  });
}

/** Subcategory names of a parent, in saved order. */
export async function childOrder(parentId: string): Promise<string[]> {
  return withDb(async (client) => {
    const rows = await client.query<{ name: string }>(
      'select name from categories where parent_id = $1 order by position',
      [parentId],
    );
    return rows.rows.map((row) => row.name);
  });
}

export async function deleteCategoryGroup(parentId: string): Promise<void> {
  await withDb(async (client) => {
    await client.query('delete from categories where parent_id = $1', [
      parentId,
    ]);
    await client.query('delete from categories where id = $1', [parentId]);
  });
}

/** Photo rows pointing at a made-up key, to fill a product up to a limit. */
export async function addImageRows(
  productId: string,
  count: number,
): Promise<void> {
  await withDb(async (client) => {
    for (let index = 0; index < count; index += 1) {
      await client.query(
        `insert into product_images
           (product_id, blob_key, width, height, alt_text, position)
         values ($1, $2, 1600, 1200, $3, $4)`,
        [productId, 'f'.repeat(64), `Foto ${index + 1}`, index + 1],
      );
    }
  });
}

export async function imageRows(
  productId: string,
): Promise<{ blob_key: string; alt_text: string; width: number }[]> {
  return withDb(async (client) => {
    const rows = await client.query<{
      blob_key: string;
      alt_text: string;
      width: number;
    }>(
      `select blob_key, alt_text, width from product_images
        where product_id = $1 order by position`,
      [productId],
    );
    return rows.rows;
  });
}

export async function productVersion(productId: string): Promise<number> {
  return withDb(async (client) => {
    const row = await client.query<{ version: number }>(
      'select version from products where id = $1',
      [productId],
    );
    return row.rows[0]!.version;
  });
}

/**
 * A draft that passes the publication checklist: facets, curator note,
 * label, one sellable variant and one photo row. Pass `status` to store
 * it already active or archived.
 */
export async function createCompleteProduct(
  token: string,
  status: 'draft' | 'active' | 'archived' = 'draft',
): Promise<{ productId: string; name: string; imageId: string }> {
  const draft = await createDraft(token);
  return withDb(async (client) => {
    const id = draft.productId;
    await client.query(
      `update products
          set curator_note = 'Feito só com frango, sem conservantes.',
              status = $2,
              activated_at = case when $2 = 'draft' then null else now() end,
              archived_at = case when $2 = 'archived' then now() else null end
        where id = $1`,
      [id, status],
    );
    for (const [facet, value] of [
      ['porte', 'todos'],
      ['fase_vida', 'todas'],
      ['tipo_alimento', 'petisco'],
    ]) {
      await client.query(
        `insert into product_facets (product_id, facet_key, value_key)
         values ($1, $2, $3)`,
        [id, facet, value],
      );
    }
    await client.query(
      `insert into label_details (product_id, classification, composition)
       values ($1, 'petisco', 'Peito de frango desidratado.')`,
      [id],
    );
    await client.query(
      `insert into product_variants
         (product_id, sku, price_cents, net_content, net_content_unit,
          shipping_weight_g, box_length_mm, box_width_mm, box_height_mm,
          position)
       values ($1, $2, 2990, 100, 'g', 150, 200, 120, 40, 1)`,
      [id, `SKU-${token}`],
    );
    const image = await client.query<{ id: string }>(
      `insert into product_images
         (product_id, blob_key, width, height, alt_text, position)
       values ($1, $2, 1600, 1200, 'Pacote de bifinho de frango', 1)
       returning id`,
      [id, 'e'.repeat(64)],
    );
    return { productId: id, name: draft.name, imageId: image.rows[0]!.id };
  });
}

/**
 * A complete kit of the given variants, one unit each, except that it
 * holds no component yet when `variantIds` is empty.
 */
export async function createKit(
  token: string,
  variantIds: string[],
  status: 'draft' | 'active' = 'draft',
): Promise<{ productId: string; name: string }> {
  const kit = await createCompleteProduct(token, status);
  const name = `Kit ${token}`;
  await withDb(async (client) => {
    await client.query(
      "update products set product_type = 'kit', name = $2 where id = $1",
      [kit.productId, name],
    );
    for (const table of ['product_facets', 'label_details']) {
      await client.query(`delete from ${table} where product_id = $1`, [
        kit.productId,
      ]);
    }
    for (const variantId of variantIds) {
      await client.query(
        `insert into kit_components (kit_product_id, variant_id, quantity)
         values ($1, $2, 1)`,
        [kit.productId, variantId],
      );
    }
  });
  return { productId: kit.productId, name };
}

/** The first variant of a product and whether it is active. */
export async function firstVariant(
  productId: string,
): Promise<{ id: string; is_active: boolean }> {
  return withDb(async (client) => {
    const row = await client.query<{ id: string; is_active: boolean }>(
      `select id, is_active from product_variants
        where product_id = $1 order by position limit 1`,
      [productId],
    );
    return row.rows[0]!;
  });
}

export async function kitComponents(
  productId: string,
): Promise<{ variant_id: string; quantity: number }[]> {
  return withDb(async (client) => {
    const rows = await client.query<{ variant_id: string; quantity: number }>(
      `select variant_id, quantity from kit_components
        where kit_product_id = $1 order by quantity, variant_id`,
      [productId],
    );
    return rows.rows;
  });
}

/** Status and timestamps as stored, or null once the product is gone. */
export async function productStatus(productId: string): Promise<{
  status: string;
  activated_at: Date | null;
  archived_at: Date | null;
} | null> {
  return withDb(async (client) => {
    const row = await client.query<{
      status: string;
      activated_at: Date | null;
      archived_at: Date | null;
    }>('select status, activated_at, archived_at from products where id = $1', [
      productId,
    ]);
    return row.rows[0] ?? null;
  });
}

/** Changes the stored type behind an open page, without a new version. */
export async function setProductType(
  productId: string,
  type: string,
): Promise<void> {
  await withDb(async (client) => {
    await client.query('update products set product_type = $2 where id = $1', [
      productId,
      type,
    ]);
  });
}

export async function deleteImageRows(productId: string): Promise<void> {
  await withDb(async (client) => {
    await client.query('delete from product_images where product_id = $1', [
      productId,
    ]);
  });
}
