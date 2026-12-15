import type { ReactNode } from 'react';

import {
  ActionMenu,
  type ActionMenuItem,
} from '@/components/action-menu/action-menu';
import { AppLink } from '@/components/app-link/app-link';
import { Checkbox } from '@/components/checkbox/checkbox';

import styles from './card.module.css';

export type CardFact = {
  key: string;
  label: ReactNode;
  value: ReactNode;
};

/** A menu entry has exactly one behavior: a callback or navigation. */
export type CardAction = ActionMenuItem;

/** One record in a card grid. Selection is optional and off unless wired. */
export function Card({
  title,
  href,
  leading,
  description,
  facts = [],
  selected = false,
  onSelectedChange,
  actions,
  children,
}: {
  title: string;
  href?: string;
  leading?: ReactNode;
  description?: ReactNode;
  facts?: CardFact[];
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  /** Icon-and-text menu entries. Omitted or empty actions hide the trigger. */
  actions?: readonly CardAction[];
  /** Actions and other content that belong to this record. */
  children?: ReactNode;
}) {
  const name = href ? (
    <AppLink className={styles.name} href={href}>
      {title}
    </AppLink>
  ) : (
    <span className={styles.name}>{title}</span>
  );

  return (
    <li className={styles.card} data-selected={selected ? '' : undefined}>
      <div className={styles.top}>
        {leading}
        {name}
        {onSelectedChange || actions?.length ? (
          <div className={styles.controls}>
            {onSelectedChange ? (
              <Checkbox
                className={styles.select}
                label={`Selecionar ${title}`}
                labelHidden
                checked={selected}
                onCheckedChange={(checked) => onSelectedChange(checked)}
              />
            ) : null}
            {actions?.length ? (
              <ActionMenu title={title} actions={actions} />
            ) : null}
          </div>
        ) : null}
      </div>
      {description ? <p className={styles.description}>{description}</p> : null}
      {facts.length > 0 ? (
        <div className={styles.facts}>
          {facts.map((fact) => (
            <div key={fact.key}>
              <span>{fact.label}</span>
              <span>{fact.value}</span>
            </div>
          ))}
        </div>
      ) : null}
      {children}
    </li>
  );
}

/** Non-interactive placeholder in the same grid as the cards. */
export function CardPlaceholder() {
  return <li className={styles.skeleton} aria-hidden="true" />;
}
