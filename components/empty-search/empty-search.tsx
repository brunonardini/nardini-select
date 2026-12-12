import Image from 'next/image';

import type { EmptyStateProps } from '../empty-state/empty-state';
import styles from '../empty-state/empty-state.module.css';

/** No matches for a search or filter; the listing owns recovery behavior. */
export function EmptySearch({
  title = 'Nenhum resultado por aqui.',
  description = 'Não encontramos resultados. Tente outro termo ou ajuste os filtros.',
  children,
  headingLevel = 2,
}: EmptyStateProps) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <section className={styles.frame}>
      <div className={`${styles.content} ${styles.search}`}>
        <Image
          className={styles.image}
          src="/images/empty-search-boxes.webp"
          alt=""
          width={1200}
          height={800}
          loading="eager"
          sizes="250px"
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
