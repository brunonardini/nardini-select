import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { VariantBalance } from './variant-balance';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('../actions', () => ({ recordMovementAction: vi.fn() }));

const variant = { id: 'v1', title: 'Bola' };

it('shows the balance and opens the dialog of each kind', async () => {
  render(
    <ToastProvider>
      <VariantBalance variant={variant} balance={3} canEdit />
    </ToastProvider>,
  );
  expect(screen.getByText('3 unidades')).toBeInTheDocument();
  for (const name of ['Registrar entrada', 'Registrar saída']) {
    await userEvent.click(screen.getByRole('button', { name }));
    expect(await screen.findByRole('dialog', { name })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  }
});

it('shows only the balance to viewers', () => {
  render(<VariantBalance variant={variant} balance={0} canEdit={false} />);
  expect(screen.getByText('Sem estoque')).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});
