import 'server-only';

import { sql, type Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { newId } from '@/lib/auth/io/transaction';
import { getDatabase } from '@/lib/db/io/client';
import type { PermissionKey } from '@/lib/permissions/catalog';
import {
  grantChanges,
  knownGrants,
  normalizeGrants,
} from '@/lib/permissions/logic/check';
import {
  canDeleteRole,
  canRenameRole,
  roleName,
  ROLE_IN_USE_MESSAGE,
  ROLE_NAME_MESSAGE,
  ROLE_SYSTEM_MESSAGE,
  ROLE_TAKEN_MESSAGE,
  sameRoleName,
} from '@/lib/roles/logic/rules';
import type { MutationResult } from '@/lib/users/logic/rules';

export type RoleListItem = {
  id: string;
  name: string;
  isSystem: boolean;
  userCount: number;
};

function requireViewer(ctx: AuthorizedContext): void {
  if (ctx.viewer.id.length === 0) throw new Error('Missing viewer.');
}

export async function listRoles(
  ctx: AuthorizedContext,
): Promise<RoleListItem[]> {
  requireViewer(ctx);
  const db = await getDatabase();
  const rows = await db
    .selectFrom('roles')
    .leftJoin('users', 'users.role_id', 'roles.id')
    .select(['roles.id', 'roles.name', 'roles.is_system'])
    .select((eb) => eb.fn.count('users.id').as('user_count'))
    .groupBy(['roles.id', 'roles.name', 'roles.is_system'])
    .orderBy('roles.name', 'asc')
    .execute();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    isSystem: row.is_system,
    userCount: Number(row.user_count),
  }));
}

export type RoleDetail = RoleListItem & { permissions: PermissionKey[] };

export async function getRole(
  ctx: AuthorizedContext,
  id: string,
): Promise<RoleDetail | null> {
  const roles = await listRoles(ctx);
  const role = roles.find((item) => item.id === id);
  if (!role) return null;
  const db = await getDatabase();
  const rows = await db
    .selectFrom('role_permissions')
    .select('permission_key')
    .where('role_id', '=', id)
    .execute();
  return {
    ...role,
    permissions: knownGrants(rows.map((row) => row.permission_key)),
  };
}

async function storedGrants(
  trx: Transaction<DB>,
  roleId: string,
): Promise<string[]> {
  const rows = await trx
    .selectFrom('role_permissions')
    .select('permission_key')
    .where('role_id', '=', roleId)
    .execute();
  return rows.map((row) => row.permission_key);
}

/**
 * Replaces the role's keys with the closure of the submitted ones and
 * records what changed. Returns whether anything changed.
 */
async function saveGrants(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  roleId: string,
  submitted: readonly string[],
): Promise<boolean> {
  const previous = await storedGrants(trx, roleId);
  const next = normalizeGrants(previous, submitted);
  const stale = previous.filter((key) => !next.includes(key as PermissionKey));
  const missing = next.filter((key) => !previous.includes(key));
  if (stale.length === 0 && missing.length === 0) return false;
  if (stale.length > 0) {
    await trx
      .deleteFrom('role_permissions')
      .where('role_id', '=', roleId)
      .where('permission_key', 'in', stale)
      .execute();
  }
  if (missing.length > 0) {
    await trx
      .insertInto('role_permissions')
      .values(missing.map((key) => ({ role_id: roleId, permission_key: key })))
      .execute();
  }
  const changes = grantChanges(previous, next);
  if (changes.added.length > 0 || changes.removed.length > 0) {
    await ctx.audit('role.permissions_changed', roleId, changes);
  }
  return true;
}

async function loadRole(trx: Transaction<DB>, id: string) {
  return trx
    .selectFrom('roles')
    .select(['id', 'name', 'is_system'])
    .where('id', '=', id)
    .forUpdate()
    .executeTakeFirst();
}

async function userCount(trx: Transaction<DB>, id: string): Promise<number> {
  const row = await trx
    .selectFrom('users')
    .select((eb) => eb.fn.countAll<string>().as('total'))
    .where('role_id', '=', id)
    .executeTakeFirstOrThrow();
  return Number(row.total);
}

export async function createRole(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { name: string; permissions: readonly string[]; now: Date },
): Promise<MutationResult & { id?: string }> {
  const name = roleName(input.name);
  if (!name)
    return { ok: false, reason: 'invalid_name', message: ROLE_NAME_MESSAGE };
  const id = await newId(trx);
  // DO NOTHING keeps the transaction usable when the name is taken.
  const inserted = await trx
    .insertInto('roles')
    .values({
      id,
      name,
      is_system: false,
      created_at: input.now.toISOString(),
      updated_at: input.now.toISOString(),
    })
    .onConflict((conflict) => conflict.doNothing())
    .executeTakeFirst();
  if (Number(inserted.numInsertedOrUpdatedRows ?? 0) === 0) {
    return { ok: false, reason: 'taken', message: ROLE_TAKEN_MESSAGE };
  }
  await ctx.audit('role.created', id, { name });
  await saveGrants(ctx, trx, id, input.permissions);
  return { ok: true, id };
}

/** Saves the name and the permissions of a role in one step. */
export async function updateRole(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: {
    id: string;
    name: string;
    permissions: readonly string[];
    now: Date;
  },
): Promise<MutationResult> {
  const name = roleName(input.name);
  if (!name)
    return { ok: false, reason: 'invalid_name', message: ROLE_NAME_MESSAGE };
  const role = await loadRole(trx, input.id);
  if (!role)
    return { ok: false, reason: 'missing', message: 'Papel não encontrado.' };
  if (!canRenameRole({ isSystem: role.is_system })) {
    return { ok: false, reason: 'system', message: ROLE_SYSTEM_MESSAGE };
  }
  const renamed = !sameRoleName(role.name, name);
  if (renamed) {
    // Checked first: a unique violation would abort the whole transaction.
    const taken = await trx
      .selectFrom('roles')
      .select('id')
      .where(sql<string>`lower(name)`, '=', name.toLowerCase())
      .where('id', '<>', input.id)
      .executeTakeFirst();
    if (taken) {
      return { ok: false, reason: 'taken', message: ROLE_TAKEN_MESSAGE };
    }
    await trx
      .updateTable('roles')
      .set({ name, updated_at: input.now.toISOString() })
      .where('id', '=', input.id)
      .execute();
    await ctx.audit('role.renamed', input.id, {
      name,
      previous_name: role.name,
    });
  }
  const granted = await saveGrants(ctx, trx, input.id, input.permissions);
  if (granted && !renamed) {
    await trx
      .updateTable('roles')
      .set({ updated_at: input.now.toISOString() })
      .where('id', '=', input.id)
      .execute();
  }
  return { ok: true };
}

export async function deleteRole(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string },
): Promise<MutationResult> {
  const role = await loadRole(trx, input.id);
  if (!role)
    return { ok: false, reason: 'missing', message: 'Papel não encontrado.' };
  const count = await userCount(trx, input.id);
  if (!canDeleteRole({ isSystem: role.is_system, userCount: count })) {
    return {
      ok: false,
      reason: role.is_system ? 'system' : 'in_use',
      message: role.is_system ? ROLE_SYSTEM_MESSAGE : ROLE_IN_USE_MESSAGE,
    };
  }
  await trx.deleteFrom('roles').where('id', '=', input.id).execute();
  await ctx.audit('role.deleted', input.id, { name: role.name });
  return { ok: true };
}
