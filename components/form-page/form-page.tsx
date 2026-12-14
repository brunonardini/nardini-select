import type { ReactNode } from 'react';

import { AppLink } from '@/components/app-link/app-link';
import { Icon } from '@/components/icon/icon';

import styles from './form-page.module.css';

/**
 * Admin form page: a link back to the listing, the heading and a short
 * lede above a centered form column. Sizes from the main column.
 */
export function FormPage({
  backHref,
  backLabel,
  title,
  lede,
  action,
  children,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  lede: string;
  /** A button or link on the right of the heading. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <AppLink
          className={styles.back}
          href={backHref}
          aria-label={`Voltar para ${backLabel}`}
        >
          <Icon name="left" />
          {backLabel}
        </AppLink>
        <div className={styles.heading}>
          <h1 className={styles.title}>{title}</h1>
          {action}
        </div>
        <p className={styles.lede}>{lede}</p>
        {children}
      </div>
    </div>
  );
}
