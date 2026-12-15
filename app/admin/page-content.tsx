import { Suspense, ViewTransition, type ReactNode } from 'react';

/**
 * The part of an Admin page that waits for data, after the page checked
 * access and read the record in its address. Those checks stay outside:
 * the first fallback fixes the HTTP status at 200.
 */
export function PageContent({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return (
    <Suspense fallback={fallback}>
      <ViewTransition enter="page-fade" default="none">
        {children}
      </ViewTransition>
    </Suspense>
  );
}
