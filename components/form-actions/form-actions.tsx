import type { ReactNode } from 'react';

import styles from './form-actions.module.css';

/**
 * Closing actions of a form, at its end on every viewport. Put the
 * secondary action first and the primary last. Below 560px of width the
 * actions share the row.
 */
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <div className={styles.actions}>{children}</div>
    </div>
  );
}
