import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { PageTransition } from './page-transition';

const route = vi.hoisted(() => ({ pathname: '/admin/catalogo' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

it('keeps the page on the same pathname and replaces it on another', () => {
  const page = () => (
    <PageTransition>
      <input aria-label="Busca" />
    </PageTransition>
  );
  const { rerender } = render(page());
  const field = screen.getByRole('textbox', { name: 'Busca' });

  rerender(page());
  expect(screen.getByRole('textbox', { name: 'Busca' })).toBe(field);

  route.pathname = '/admin/estoque';
  rerender(page());
  expect(screen.getByRole('textbox', { name: 'Busca' })).not.toBe(field);
});
