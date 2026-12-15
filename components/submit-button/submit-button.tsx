'use client';

import type { ComponentProps } from 'react';
import { useFormStatus } from 'react-dom';

import { Button } from '@/components/button/button';

type Props = Omit<
  Extract<ComponentProps<typeof Button>, { href?: never }>,
  'type' | 'loading' | 'href' | 'variant' | 'emphasis'
> & {
  variant?: 'primary' | 'secondary' | 'outline';
  /** Busy for a reason the form can't report, such as a native post. */
  busy?: boolean;
};

/**
 * Submit button of a form whose action runs on the server. While the
 * action and the page it opens are pending, it shows the paws, so a slow
 * answer is not mistaken for a missed click and the form isn't sent twice.
 */
export function SubmitButton({ busy = false, ...props }: Props) {
  const { pending } = useFormStatus();
  return <Button {...props} type="submit" loading={pending || busy} />;
}
