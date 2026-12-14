import type { ReactNode } from 'react';

import { CardPlaceholder } from '@/components/card/card';
import { CardGridList } from '@/components/card-grid/card-grid';
import { FormField, FormGrid } from '@/components/form-grid/form-grid';

import styles from './page-skeleton.module.css';

const slots = [0, 1, 2, 3, 4, 5];

function Busy({ children }: { children: ReactNode }) {
  return (
    <div className={styles.busy} aria-busy="true">
      <span className="sr-only">Carregando…</span>
      {children}
    </div>
  );
}

/**
 * Placeholder of a listing below its heading, in the columns of the card
 * grid or as full-width rows.
 */
export function ListingSkeleton({
  layout = 'cards',
  toolbar = false,
}: {
  layout?: 'cards' | 'rows';
  /** Hold the place of the search and its actions. */
  toolbar?: boolean;
}) {
  return (
    <Busy>
      {toolbar ? (
        <div className={styles.toolbar} aria-hidden="true">
          <span className={styles.search} />
          <span className={styles.action} />
          <span className={styles.action} />
        </div>
      ) : null}
      {layout === 'cards' ? (
        <CardGridList hidden>
          {slots.map((slot) => (
            <CardPlaceholder key={slot} />
          ))}
        </CardGridList>
      ) : (
        <div className={styles.rows} aria-hidden="true">
          {slots.map((slot) => (
            <span key={slot} className={styles.row} />
          ))}
        </div>
      )}
    </Busy>
  );
}

/** Placeholder of the fields of a form, in the columns of the form grid. */
export function FormSkeleton() {
  return (
    <Busy>
      <div className={styles.form} aria-hidden="true">
        <FormGrid>
          {slots.map((slot) => (
            <FormField key={slot} span={6}>
              <span className={styles.label} />
              <span className={styles.control} />
            </FormField>
          ))}
        </FormGrid>
      </div>
    </Busy>
  );
}
