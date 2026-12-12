import Image from 'next/image';
import type { ReactNode } from 'react';

import styles from './empty-state.module.css';

export type EmptyStateProps = {
  title?: string;
  /** Pass an empty string to omit the description. */
  description?: string;
  /** Caller-owned content, including recovery actions. */
  children?: ReactNode;
  /** Use 1 only when this component owns the page heading. */
  headingLevel?: 1 | 2;
};

/** A compact, illustrated empty listing below its page heading and controls. */
export function EmptyState({
  title = 'Por aqui, ainda nada.',
  description = 'Os registros cadastrados vão aparecer aqui.',
  children,
  headingLevel = 2,
}: EmptyStateProps) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <section className={styles.frame}>
      <div className={styles.content}>
        <Image
          className={styles.image}
          src="/images/empty-state-landscape.webp"
          alt=""
          width={1200}
          height={800}
          loading="eager"
          sizes="(max-width: 374px) calc(100vw - 44px), (max-width: 643px) 330px, 360px"
        />
        <div className={styles.copy}>
          <Heading className={styles.title}>{title}</Heading>
          {description ? (
            <p className={styles.description}>{description}</p>
          ) : null}
          {children ? <div className={styles.details}>{children}</div> : null}
        </div>
      </div>
    </section>
  );
}
