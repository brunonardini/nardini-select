'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import {
  anonymizeUser,
  changeRole,
  deleteUser,
  disableUser,
  enableUser,
  updateFullName,
} from '@/lib/users/io/users';
import {
  isUuid,
  userChangeMessage,
  type MutationResult,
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

function finish(
  id: string,
  result: MutationResult,
  next = `/admin/usuarios/${id}`,
): never {
  if (!result.ok) redirect(`/admin/usuarios/${id}?erro=${result.reason}`);
  redirect(next);
}

export async function saveFullName(formData: FormData): Promise<void> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) redirect('/admin/usuarios');
  const result = await run(
    'saveFullName',
    { id, fullName: text(formData.get('full_name')) },
    (ctx, input, trx) =>
      updateFullName(ctx, trx, {
        id: input.id,
        fullName: input.fullName ?? '',
        now: new Date(),
      }),
  );
  finish(id, result);
}

export async function saveRole(formData: FormData): Promise<void> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) redirect('/admin/usuarios');
  const role = text(formData.get('role_id'));
  const result = await run(
    'saveRole',
    { id, roleId: role },
    (ctx, input, trx) =>
      changeRole(ctx, trx, {
        id: input.id,
        roleId: !input.roleId || input.roleId === 'none' ? null : input.roleId,
        now: new Date(),
      }),
  );
  finish(id, result);
}

export async function disableAccount(formData: FormData): Promise<void> {
  const id = text(formData.get('id'));
  if (!isUuid(id)) redirect('/admin/usuarios');
  const result = await run('disableAccount', { id }, (ctx, input, trx) =>
    disableUser(ctx, trx, { id: input.id, now: new Date() }),
  );
  finish(id, result);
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
