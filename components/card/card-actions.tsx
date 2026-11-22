'use client';

import { Menu } from '@base-ui/react/menu';
import Link from 'next/link';

import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';

import type { CardAction } from './card';
import styles from './card-actions.module.css';

export function CardActions({
  title,
  actions,
}: {
  title: string;
  actions: readonly CardAction[];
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
                  render={<Link href={action.href} />}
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
