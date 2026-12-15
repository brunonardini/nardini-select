import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { FormSkeleton, ListingSkeleton } from './page-skeleton';

it.each([
  ['cards', <ListingSkeleton key="cards" toolbar />],
  ['rows', <ListingSkeleton key="rows" layout="rows" />],
  ['a form', <FormSkeleton key="form" />],
])('announces only the wait for %s', (_name, skeleton) => {
  const { container } = render(skeleton);
  const text = screen.getByText('Carregando…');
  expect(text.parentElement).toHaveAttribute('aria-busy', 'true');
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  expect(container.querySelector('a, button, input, [tabindex]')).toBeNull();
  for (const shape of text.parentElement!.children) {
    if (shape !== text) expect(shape).toHaveAttribute('aria-hidden', 'true');
  }
});
