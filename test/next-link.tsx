import type { ComponentProps } from 'react';
import { vi } from 'vitest';

/** Called when `next/link` would navigate by itself. */
export const defaultNavigation = vi.fn();

/**
 * Stands in for `next/link`, which resolves to its Pages Router version
 * outside a Next.js build. Like the App Router one, it skips its own
 * navigation when `onNavigate` is cancelled. Use it with
 * `vi.mock('next/link', () => import('@/test/next-link'))`.
 */
export default function Link({
  href,
  onNavigate,
  onClick,
  replace,
  scroll,
  ...props
}: ComponentProps<typeof import('next/link').default>) {
  return (
    <a
      {...props}
      href={String(href)}
      data-options={JSON.stringify({ replace, scroll })}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
        let cancelled = false;
        onNavigate?.({
          preventDefault() {
            cancelled = true;
          },
        });
        if (!cancelled) defaultNavigation(href);
      }}
    />
  );
}
