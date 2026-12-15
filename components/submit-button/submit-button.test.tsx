import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { SubmitButton } from './submit-button';

it('is busy while the form action runs, then idle again', async () => {
  let finish = () => {};
  const action = () =>
    new Promise<void>((resolve) => {
      finish = resolve;
    });
  render(
    <form action={action}>
      <SubmitButton loadingLabel="Aceitando…">Continuar</SubmitButton>
    </form>,
  );
  const idle = screen.getByRole('button', { name: 'Continuar' });
  expect(idle).toHaveAttribute('type', 'submit');

  await userEvent.click(idle);
  const busy = await screen.findByRole('button', { name: 'Aceitando…' });
  expect(busy).toBeDisabled();
  expect(busy).toHaveAttribute('aria-busy', 'true');

  await act(async () => finish());
  expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled();
});

it('is busy when the caller says so', () => {
  render(
    <form>
      <SubmitButton busy variant="outline" loadingLabel="Conectando…">
        Entrar
      </SubmitButton>
    </form>,
  );
  expect(screen.getByRole('button', { name: 'Conectando…' })).toHaveClass(
    'button-outline',
  );
});
