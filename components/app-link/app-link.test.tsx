import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import { defaultNavigation } from '@/test/next-link';

import { NavigationContext } from '../navigation-progress/navigation-context';
import { AppLink } from './app-link';

const navigation = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
vi.mock('next/link', () => import('@/test/next-link'));

beforeEach(() => vi.clearAllMocks());

function open(props: Partial<ComponentProps<typeof AppLink>>, provided = true) {
  render(
    <NavigationContext value={provided ? navigation : null}>
      <AppLink href="/admin/catalogo" {...props}>
        Produtos
      </AppLink>
    </NavigationContext>,
  );
  fireEvent.click(screen.getByRole('link', { name: 'Produtos' }));
}

it('navigates once, through the provider', () => {
  const onNavigate = vi.fn();
  open({ onNavigate, className: 'item' });
  expect(onNavigate).toHaveBeenCalledOnce();
  expect(navigation.push).toHaveBeenCalledExactlyOnceWith('/admin/catalogo', {
    scroll: undefined,
  });
  expect(defaultNavigation).not.toHaveBeenCalled();
  expect(screen.getByRole('link')).toHaveClass('item');
});

it('keeps replace and scroll', () => {
  open({ replace: true, scroll: false });
  expect(navigation.replace).toHaveBeenCalledExactlyOnceWith(
    '/admin/catalogo',
    { scroll: false },
  );
  expect(navigation.push).not.toHaveBeenCalled();
});

it('is a plain link without a provider', () => {
  open({}, false);
  expect(defaultNavigation).toHaveBeenCalledExactlyOnceWith('/admin/catalogo');
});

it('leaves hashes to the browser', () => {
  open({ href: '#nome' });
  expect(defaultNavigation).toHaveBeenCalledExactlyOnceWith('#nome');
  expect(navigation.push).not.toHaveBeenCalled();
});

it('goes nowhere when the caller cancels', () => {
  open({ onNavigate: (event) => event.preventDefault() });
  expect(navigation.push).not.toHaveBeenCalled();
  expect(defaultNavigation).not.toHaveBeenCalled();
});
