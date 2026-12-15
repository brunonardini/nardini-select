import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { AppLink } from '../app-link/app-link';
import { NavigationProvider, useNavigation } from './navigation-progress';

const { router, settle } = vi.hoisted(() => {
  const waiting: (() => void)[] = [];
  const wait = () =>
    new Promise<void>((resolve) => {
      waiting.push(resolve);
    });
  return {
    router: { push: vi.fn(wait), replace: vi.fn(wait), refresh: vi.fn(wait) },
    settle: () => waiting.shift()?.(),
  };
});
vi.mock('next/link', () => import('@/test/next-link'));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const bar = () => document.querySelector('[data-navigation-progress]');
const advance = (ms: number) => act(async () => vi.advanceTimersByTime(ms));
const finish = () => act(async () => settle());
const click = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });

function Controls() {
  const navigation = useNavigation();
  return (
    <>
      <button onClick={() => navigation.push('/admin/catalogo')}>Abrir</button>
      <button onClick={() => navigation.replace('/admin?pagina=2')}>
        Trocar
      </button>
      <button onClick={() => navigation.refresh()}>Atualizar</button>
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(async () => {
  for (let left = 0; left < 5; left++) await finish();
  vi.useRealTimers();
});

it.each([
  ['Abrir', router.push],
  ['Trocar', router.replace],
  ['Atualizar', router.refresh],
])('shows the bar 100ms after %s and hides it at the end', async (name, go) => {
  render(<Controls />, { wrapper: NavigationProvider });
  await click(name);
  expect(go).toHaveBeenCalledOnce();
  await advance(99);
  expect(bar()).not.toBeInTheDocument();
  await advance(1);
  expect(bar()).toBeInTheDocument();
  expect(bar()).toHaveAttribute('aria-hidden', 'true');
  await finish();
  expect(bar()).not.toBeInTheDocument();
});

it('never shows the bar for a fast navigation', async () => {
  render(<Controls />, { wrapper: NavigationProvider });
  await click('Abrir');
  await advance(50);
  await finish();
  await advance(2000);
  expect(bar()).not.toBeInTheDocument();
});

it('announces a wait only after a second', async () => {
  render(<Controls />, { wrapper: NavigationProvider });
  await click('Abrir');
  await advance(999);
  expect(screen.queryByText('Carregando página…')).not.toBeInTheDocument();
  await advance(1);
  expect(screen.getByText('Carregando página…')).toHaveAttribute(
    'aria-live',
    'polite',
  );
  await finish();
  expect(screen.queryByText('Carregando página…')).not.toBeInTheDocument();
});

it('keeps counting from the first click until the last navigation ends', async () => {
  render(<Controls />, { wrapper: NavigationProvider });
  await click('Abrir');
  await advance(60);
  await click('Trocar');
  await advance(40);
  expect(bar()).toBeInTheDocument();
  await finish();
  expect(bar()).toBeInTheDocument();
  await finish();
  expect(bar()).not.toBeInTheDocument();
});

it('outlasts a menu that closes on click', async () => {
  function Menu() {
    const [open, setOpen] = useState(true);
    return open ? (
      <AppLink href="/admin/estoque" onNavigate={() => setOpen(false)}>
        Saldos
      </AppLink>
    ) : null;
  }
  render(<Menu />, { wrapper: NavigationProvider });
  await act(async () => {
    fireEvent.click(screen.getByRole('link', { name: 'Saldos' }));
  });
  await advance(100);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(bar()).toBeInTheDocument();
});

it('uses the router alone without a provider', async () => {
  render(<Controls />);
  await click('Abrir');
  await advance(1000);
  expect(router.push).toHaveBeenCalledWith('/admin/catalogo');
  expect(bar()).not.toBeInTheDocument();
});
