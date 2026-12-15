'use client';

import type { useRouter } from 'next/navigation';
import { createContext } from 'react';

export type Navigation = Pick<
  ReturnType<typeof useRouter>,
  'push' | 'replace' | 'refresh'
>;

/**
 * Navigation that reports its wait to the progress bar. Null outside the
 * Admin. It sits apart from the bar so that links on public pages don't
 * load it.
 */
export const NavigationContext = createContext<Navigation | null>(null);
