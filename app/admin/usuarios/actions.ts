'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import {
  anonymizeUser,
  deleteUser,
  disableUser,
  enableUser,
  updateUser,
} from '@/lib/users/io/users';
import {
  isUuid,
  readUserForm,
  userChangeMessage,
  userFormRefusal,
  type MutationResult,
  type UserFormResult,
} from '@/lib/users/logic/rules';

const idSchema = z.object({
  id: z.string(),
  fullName: z.string().optional(),
  roleId: z.string().optional(),
  confirmation: z.string().optional(),
});

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

function optional(value: FormDataEntryValue | null): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

async function run(
  name: string,
  input: z.infer<typeof idSchema>,
  handler: (
    ctx: Parameters<Parameters<typeof withAction>[3]>[0],
    parsed: z.infer<typeof idSchema>,
    trx: Parameters<Parameters<typeof withAction>[3]>[2],
  ) => Promise<MutationResult>,
): Promise<MutationResult> {
  return withAction(
    name,
    { allow: ['active'], adminOnly: true },
    idSchema,
    handler,
  )(input);
}

/** Saves the user form at once: full name and role, or nothing. */
export async function saveUser(
  _previous: UserFormResult | null,
  formData: FormData,
): Promise<UserFormResult> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) {
    return { ok: false, fields: {}, message: userChangeMessage('missing') };
  }
  const read = readUserForm({
    fullName: optional(formData.get('full_name')),
    roleId: optional(formData.get('role_id')),
  });
  if (!read.ok) return read;
  const result = await run(
    'saveUser',
    { id, fullName: read.fullName, roleId: read.roleId ?? undefined },
    (ctx, input, trx) =>
      updateUser(ctx, trx, {
        id: input.id,
        ...(read.fullName !== undefined ? { fullName: read.fullName } : {}),
        ...(read.roleId !== undefined ? { roleId: read.roleId } : {}),
        now: new Date(),
      }),
  );
  if (!result.ok) return userFormRefusal(result);
  revalidatePath('/admin/usuarios');
  revalidatePath(`/admin/usuarios/${id}`);
  return { ok: true };
}

/** Disables from the listing and reports the result without leaving the page. */
export async function disableListedAccount(
  formData: FormData,
): Promise<MutationResult> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) return missingAccount();
  return run('disableListedAccount', { id }, (ctx, input, trx) =>
    disableUser(ctx, trx, { id: input.id, now: new Date() }),
  );
}

/** Enables from the listing and reports the result without leaving the page. */
export async function enableListedAccount(
  formData: FormData,
): Promise<MutationResult> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) return missingAccount();
  return run('enableListedAccount', { id }, (ctx, input, trx) =>
    enableUser(ctx, trx, { id: input.id, now: new Date() }),
  );
}

/** Deletes from the listing and reports the result without leaving the page. */
export async function removeListedAccount(
  formData: FormData,
): Promise<MutationResult> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) return missingAccount();
  return run('removeListedAccount', { id }, (ctx, input, trx) =>
    deleteUser(ctx, trx, { id: input.id }),
  );
}

/** Anonymizes from the listing and reports the result without leaving the page. */
export async function anonymizeListedAccount(
  formData: FormData,
): Promise<MutationResult> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) return missingAccount();
  return run(
    'anonymizeListedAccount',
    { id, confirmation: text(formData.get('confirmacao')) },
    (ctx, input, trx) =>
      anonymizeUser(ctx, trx, {
        id: input.id,
        confirmation: input.confirmation ?? '',
        now: new Date(),
      }),
  );
}

function missingAccount(): MutationResult {
  return {
    ok: false,
    reason: 'missing',
    message: userChangeMessage('missing'),
  };
}
