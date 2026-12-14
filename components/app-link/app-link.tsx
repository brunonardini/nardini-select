'use client';

import Link from 'next/link';
import { useContext, type ComponentProps } from 'react';

import { NavigationContext } from '@/components/navigation-progress/navigation-context';

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'transitionTypes'> & {
  href: string;
};

/**
 * Link between pages of the app. Under a `NavigationProvider` the progress
 * bar follows the navigation; elsewhere it is a plain `next/link`. New
 * tabs, downloads and hashes keep their native behavior.
 */
export function AppLink({
  href,
  replace,
  scroll,
  onNavigate,
  ...props
}: Props) {
  const navigation = useContext(NavigationContext);
  return (
    <Link
      {...props}
      href={href}
      replace={replace}
      scroll={scroll}
      onNavigate={(event) => {
        let cancelled = false;
        onNavigate?.({
          preventDefault() {
            cancelled = true;
            event.preventDefault();
          },
        });
        if (cancelled || !navigation || href.startsWith('#')) return;
        event.preventDefault();
        navigation[replace ? 'replace' : 'push'](href, { scroll });
      }}
    />
  );
}
