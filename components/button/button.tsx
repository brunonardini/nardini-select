import { Button as BaseButton } from '@base-ui/react/button';
import type { ComponentProps, ReactNode } from 'react';

import { AppLink } from '@/components/app-link/app-link';
import { opensAdminPage } from '@/lib/navigation/logic/admin-address';

type NeutralVariant = 'primary' | 'secondary' | 'outline';
type LinkProps = Omit<ComponentProps<'a'>, 'className'> & {
  href: string;
  /** Load the address as a new document, such as to retry a failed layout. */
  reload?: boolean;
  loading?: never;
  loadingLabel?: never;
};
type ActionProps = Omit<BaseButton.Props, 'className' | 'render'> & {
  href?: never;
  reload?: never;
  /** Disable the action and show the indeterminate paw animation. */
  loading?: boolean;
  /** Accessible text shown while loading; no estimated progress. */
  loadingLabel?: string;
};
export type ButtonProps = (
  | ((LinkProps | ActionProps) & {
      variant?: NeutralVariant;
      emphasis?: never;
    })
  | (ActionProps & {
      variant: 'danger';
      emphasis?: 'solid' | 'subdued';
    })
) & {
  /** Minimum height. Defaults to the 50px standard size. */
  size?: 'compact' | 'standard' | 'large';
  className?: string;
  /** Decorative leading icon, replaced by paws while loading. */
  leadingIcon?: ReactNode;
  /** Decorative trailing icon, hidden while loading. */
  trailingIcon?: ReactNode;
};
const isLink = (props: LinkProps | ActionProps): props is LinkProps =>
  typeof props.href === 'string';

/** The indeterminate three-paw treatment, for controls that wait on data. */
export function PawLoading() {
  return (
    <span className="button-paws" aria-hidden="true">
      {[0, 1, 2].map((paw) => (
        <span key={paw}>
          <svg viewBox="0 0 24 24" fill="currentColor">
            <ellipse
              cx="5"
              cy="9"
              rx="2.7"
              ry="3.5"
              transform="rotate(-25 5 9)"
            />
            <ellipse
              cx="10"
              cy="5"
              rx="2.6"
              ry="3.5"
              transform="rotate(-8 10 5)"
            />
            <ellipse
              cx="16"
              cy="5.5"
              rx="2.6"
              ry="3.5"
              transform="rotate(15 16 5.5)"
            />
            <ellipse
              cx="20"
              cy="10"
              rx="2.6"
              ry="3.5"
              transform="rotate(30 20 10)"
            />
            <path d="M12 11c-2.2 0-3.5 2-4.5 3.5S4 17.2 4.5 19.4c.6 2.7 3.3 2.5 5.1 1.6 1.6-.8 3.2-.8 4.8 0 1.8.9 4.5 1.1 5.1-1.6.5-2.2-2-3.4-3-4.9S14.2 11 12 11Z" />
          </svg>
        </span>
      ))}
    </span>
  );
}

/**
 * Brand action or link. Loading belongs to actions, never navigation: a
 * link to an Admin page reports its wait to the progress bar.
 */
export function Button({
  variant = 'primary',
  emphasis,
  size = 'standard',
  className,
  ...props
}: ButtonProps) {
  const classes = [
    'button',
    `button-${variant}`,
    `button-${size}`,
    emphasis === 'subdued' && 'button-danger-subdued',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  if (isLink(props)) {
    const {
      leadingIcon,
      trailingIcon,
      children,
      reload = false,
      ...linkProps
    } = props;
    const Anchor = !reload && opensAdminPage(linkProps) ? AppLink : 'a';
    return (
      <Anchor className={classes} {...linkProps}>
        {leadingIcon}
        {children}
        {trailingIcon}
      </Anchor>
    );
  }
  const {
    leadingIcon,
    trailingIcon,
    loading = false,
    loadingLabel = 'Carregando…',
    children,
    ...actionProps
  } = props;
  return (
    <BaseButton
      className={classes}
      {...actionProps}
      disabled={loading || actionProps.disabled}
      aria-busy={loading || actionProps['aria-busy']}
    >
      {loading ? <PawLoading /> : leadingIcon}
      {loading ? loadingLabel : children}
      {loading ? null : trailingIcon}
    </BaseButton>
  );
}
