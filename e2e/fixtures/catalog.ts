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
    const brandId = brandRow.rows[0].id;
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
    return { productId: product.rows[0].id, brandId, name, brand };
  });
}

export async function productName(productId: string): Promise<string> {
  return withDb(async (client) => {
    const row = await client.query<{ name: string }>(
      'select name from products where id = $1',
      [productId],
    );
    return row.rows[0].name;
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
    const id = role.rows[0].id;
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
  children: string[];
}> {
  const parent = `Grupo ${token}`;
  const children = ['A', 'B', 'C'].map((letter) => `${letter} ${token}`);
  return withDb(async (client) => {
    const row = await client.query<{ id: string }>(
      `insert into categories (name, slug, position)
       values ($1, $2, (select coalesce(max(position), 0) + 1
                        from categories where parent_id is null))
       returning id`,
      [parent, `grupo-${token}`],
    );
    const parentId = row.rows[0].id;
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
    return row.rows[0].version;
  });
}
