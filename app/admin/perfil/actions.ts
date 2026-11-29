'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import { updateProfile } from '@/lib/users/io/users';
import {
  profileFormRefusal,
  type ProfileFormResult,
} from '@/lib/users/logic/rules';

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

/** Saves the viewer's profile and reports where a problem is. */
export async function saveProfile(
  _previous: ProfileFormResult | null,
  formData: FormData,
): Promise<ProfileFormResult> {
  const input = {
    displayName: text(formData.get('display_name')),
    photo: text(formData.get('foto')),
  };
  const result = await withAction(
    'saveProfile',
    { allow: ['pending', 'active'] },
    z.object({ displayName: z.string(), photo: z.string() }),
    async (ctx, parsed, trx) =>
      updateProfile(ctx, trx, { ...parsed, now: new Date() }),
  )(input);
  if (!result.ok) return profileFormRefusal(result);
  // The header shows the name and photo on every admin page.
  revalidatePath('/admin', 'layout');
  return { ok: true };
}
