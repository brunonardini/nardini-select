import type { ReactNode } from 'react';

import styles from './badge.module.css';

export type BadgeTone = 'neutral' | 'strong';

/**
 * A short label on a record, such as “Principal” or “Inativa”. Neutral is
 * an outline; strong is filled in Café, for the one record that stands
 * out in its list. The text carries the meaning, never the color.
 */
export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={[styles.badge, className].filter(Boolean).join(' ')}
      data-tone={tone}
    >
      {children}
    </span>
  );
}
