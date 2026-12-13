import type { ReactNode } from 'react';

import { Icon } from '@/components/icon/icon';

import styles from './read-only-field.module.css';

/**
 * A value shown in a form but never edited there. It matches the label
 * and height of an input so read-only and editable cells line up.
 */
export function ReadOnlyField({
  label,
  children,
  description,
}: {
  label: string;
  children?: ReactNode;
  /** Help below the value, such as why it never changes. */
  description?: string;
}) {
  const empty =
    children === null ||
    children === undefined ||
    children === false ||
    children === '';
  return (
    <dl className={`${styles.field} field-cells`}>
      <dt className="text-field-label">{label}</dt>
      <dd className={styles.value}>
        <span className={styles.text}>{empty ? '—' : children}</span>
        <Icon name="lock" className={styles.icon} />
      </dd>
      {description ? (
        <dd className={`${styles.description} text-field-description`}>
          {description}
        </dd>
      ) : null}
    </dl>
  );
}
