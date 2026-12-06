import type { ReactNode } from 'react';

import styles from './form-grid.module.css';

/**
 * Titled group of fields, separated from the next group by a rule. The
 * optional description says what the fields are for.
 */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {children}
    </section>
  );
}

/**
 * Field grid that sizes from its own width: one column below 560px,
 * twelve columns from there. Fields fill their cell.
 */
export function FormGrid({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <div className={styles.grid}>{children}</div>
    </div>
  );
}

/**
 * One grid cell. `span` applies at twelve columns; one column always
 * spans all. Fields share label, control and message rows with their
 * neighbors. `align="control"` puts a lone control, such as a checkbox,
 * on the control row.
 */
export function FormField({
  span = 12,
  align = 'label',
  children,
}: {
  span?: 4 | 6 | 12;
  align?: 'label' | 'control';
  children: ReactNode;
}) {
  return (
    <div
      className={styles.field}
      data-span={span}
      data-align={align === 'control' ? 'control' : undefined}
    >
      {children}
    </div>
  );
}
