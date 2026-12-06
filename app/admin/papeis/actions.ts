'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import { permissionKeys } from '@/lib/permissions/catalog';
import { createRole, deleteRole, updateRole } from '@/lib/roles/io/roles';
import {
  roleFormRefusal,
  roleName,
  type RoleFormResult,
} from '@/lib/roles/logic/rules';
import { isUuid, type MutationResult } from '@/lib/users/logic/rules';

const LISTING = '/admin/papeis';
const MISSING = 'Papel não encontrado.';

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

function permissions(formData: FormData): string[] {
  return formData
    .getAll('permissions')
    .filter((value): value is string => typeof value === 'string');
}

/** Only catalog keys; anything else is refused before the transaction. */
const permissionList = z
  .array(z.enum(permissionKeys as [string, ...string[]]))
  .max(permissionKeys.length);

/** Creates a role from the form and reports where the problem is. */
export async function saveNewRole(
  _previous: RoleFormResult | null,
  formData: FormData,
): Promise<RoleFormResult> {
  const result = await withAction(
    'saveNewRole',
    { allow: ['active'], adminOnly: true },
    z.object({ name: z.string(), permissions: permissionList }),
    async (ctx, input, trx) =>
      createRole(ctx, trx, {
        name: input.name,
        permissions: input.permissions,
        now: new Date(),
      }),
  )({ name: text(formData.get('name')), permissions: permissions(formData) });
  if (!result.ok) return roleFormRefusal(result);
  revalidatePath(LISTING);
  return { ok: true, name: roleName(text(formData.get('name'))) ?? '' };
}

/** Saves a role's name and permissions and reports where the problem is. */
export async function saveRole(
  _previous: RoleFormResult | null,
  formData: FormData,
): Promise<RoleFormResult> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) return { ok: false, message: MISSING };
  const result = await withAction(
    'saveRole',
    { allow: ['active'], adminOnly: true },
    z.object({
      id: z.string(),
      name: z.string(),
      permissions: permissionList,
    }),
    async (ctx, input, trx) =>
      updateRole(ctx, trx, {
        id: input.id,
        name: input.name,
        permissions: input.permissions,
        now: new Date(),
      }),
  )({
    id,
    name: text(formData.get('name')),
    permissions: permissions(formData),
  });
  if (!result.ok) return roleFormRefusal(result);
  revalidatePath(LISTING);
  revalidatePath(`${LISTING}/${id}`);
  return { ok: true, name: roleName(text(formData.get('name'))) ?? '' };
}

/** Deletes from the listing and reports the result without leaving the page. */
export async function removeListedRole(
  formData: FormData,
): Promise<MutationResult> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) return { ok: false, reason: 'missing', message: MISSING };
  const result = await withAction(
    'removeListedRole',
    { allow: ['active'], adminOnly: true },
    z.object({ id: z.string() }),
    async (ctx, input, trx) => deleteRole(ctx, trx, { id: input.id }),
  )({ id });
  if (result.ok) revalidatePath(LISTING);
  return result;
}
