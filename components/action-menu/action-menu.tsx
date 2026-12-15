'use client';

import { Menu } from '@base-ui/react/menu';

import type { ComponentProps } from 'react';

import { AppLink } from '@/components/app-link/app-link';
import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';

import styles from './action-menu.module.css';

/** A menu entry has exactly one behavior: a callback or navigation. */
export type ActionMenuItem = {
  key: string;
  label: string;
  icon: ComponentProps<typeof Icon>['name'];
  disabled?: boolean;
} & ({ onClick: () => void; href?: never } | { href: string; onClick?: never });

/**
 * Icon-and-text actions of one record behind a ⋮ trigger named
 * “Ações de <title>”. Callers hide it when there are no actions.
 */
export function ActionMenu({
  title,
  actions,
}: {
  title: string;
  actions: readonly ActionMenuItem[];
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <IconButton
            variant="secondary"
            aria-label={`Ações de ${title}`}
            icon={<Icon name="more-vertical" />}
          />
        }
      />
      <Menu.Portal>
        <Menu.Positioner
          role="region"
          aria-label={`Ações de ${title}`}
          className={styles.positioner}
          align="end"
          sideOffset={6}
          collisionPadding={12}
        >
          <Menu.Popup className={styles.popup} aria-label={`Ações de ${title}`}>
            {actions.map((action) => {
              const content = (
                <>
                  <Icon name={action.icon} width={20} height={20} />
                  <span>{action.label}</span>
                </>
              );

              return action.href !== undefined && !action.disabled ? (
                <Menu.LinkItem
                  key={action.key}
                  className={styles.item}
                  closeOnClick
                  render={<AppLink href={action.href} />}
                >
                  {content}
                </Menu.LinkItem>
              ) : (
                <Menu.Item
                  key={action.key}
                  className={styles.item}
                  disabled={action.disabled}
                  onClick={action.onClick}
                >
                  {content}
                </Menu.Item>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
