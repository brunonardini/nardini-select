'use client';

import { usePathname } from 'next/navigation';
import { ViewTransition, type ReactNode } from 'react';

/**
 * Fades the page when the pathname changes. The key makes React remove one
 * transition and insert another, since the layout itself persists. Search
 * and filter changes keep the pathname, so they neither fade nor remount.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      key={usePathname()}
      enter="page-fade"
      exit="page-fade"
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
