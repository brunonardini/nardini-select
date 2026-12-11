import type { CSSProperties, ReactNode } from 'react';

import {
  ActionMenu,
  type ActionMenuItem,
} from '@/components/action-menu/action-menu';
import { Badge, type BadgeTone } from '@/components/badge/badge';

import styles from './list-row.module.css';

/** A fact column, shown from 640px of list width. */
export type ListColumn = { key: string; label: string; width: string };

/** One fact of a row, in the same order as the frame's columns. */
export type ListFact = { key: string; value: ReactNode };

/**
 * Bordered frame of a row list. Its own width decides the layout: stacked
 * rows below 640px, columns under a decorative header from there.
 * `leading` and `actions` reserve the handle and menu columns in the header.
 */
export function ListFrame({
  heading,
  columns = [],
  leading = false,
  actions = false,
  children,
}: {
  heading: string;
  columns?: readonly ListColumn[];
  leading?: boolean;
  actions?: boolean;
  children: ReactNode;
}) {
  const style = {
    '--list-columns': columns.map((column) => column.width).join(' ') || '',
  } as CSSProperties;
  return (
    <div className={styles.frame} style={style}>
      {columns.length ? (
        <div
          className={styles.header}
          aria-hidden="true"
          data-leading={leading || undefined}
          data-actions={actions || undefined}
          data-columns
        >
          <span className={styles.lead} />
          <span>{heading}</span>
          {columns.map((column) => (
            <span key={column.key}>{column.label}</span>
          ))}
          <span className={styles.end} />
        </div>
      ) : null}
      <div className={styles.box}>{children}</div>
    </div>
  );
}

/**
 * One record of a list: optional leading control (such as a drag handle),
 * optional media (such as a photo preview), the title with a tag and a
 * meta line, the fact columns and the ⋮ menu. Nested rows sit indented on
 * a tinted band.
 */
export function ListRow({
  title,
  nested = false,
  leading,
  media,
  tag,
  tagTone = 'neutral',
  meta,
  facts = [],
  actions = [],
  busy = false,
}: {
  title: string;
  nested?: boolean;
  leading?: ReactNode;
  /** A preview beside the title, such as a photo thumbnail. */
  media?: ReactNode;
  /** A Badge after the title. Hidden once the facts become columns. */
  tag?: string;
  tagTone?: BadgeTone;
  meta?: string;
  facts?: readonly ListFact[];
  actions?: readonly ActionMenuItem[];
  busy?: boolean;
}) {
  return (
    <div
      className={styles.row}
      data-nested={nested || undefined}
      data-leading={leading ? true : undefined}
      data-actions={actions.length ? true : undefined}
      data-columns={facts.length ? true : undefined}
      aria-busy={busy || undefined}
    >
      <span className={styles.lead}>{leading}</span>
      <div className={styles.main} data-media={media ? true : undefined}>
        {media ? <span className={styles.media}>{media}</span> : null}
        <div className={styles.text}>
          <span className={styles.title}>{title}</span>
          {tag ? (
            <Badge className={styles.tag} tone={tagTone}>
              {tag}
            </Badge>
          ) : null}
          {busy ? <span className={styles.busy}>Salvando…</span> : null}
          {meta ? <span className={styles.meta}>{meta}</span> : null}
        </div>
      </div>
      {facts.map((fact) => (
        <span key={fact.key} className={styles.fact}>
          {fact.value}
        </span>
      ))}
      <span className={styles.end}>
        {actions.length ? <ActionMenu title={title} actions={actions} /> : null}
      </span>
    </div>
  );
}
