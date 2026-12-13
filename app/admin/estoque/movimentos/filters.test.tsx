import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_FILTERS } from '@/lib/inventory/logic/movements-query';

import { MovementsToolbar } from './filters';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const ID = 'a1d40000-0000-4000-8000-000000000001';
const choices = [{ value: ID, label: 'Bola · BOLA (Ativo)' }];
const click = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }));
async function choose(field: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('MovementsToolbar', () => {
  beforeEach(() => push.mockReset());

  it('applies every filter and returns to the first page', async () => {
    render(<MovementsToolbar filters={NO_FILTERS} choices={choices} />);
    expect(screen.getByText('Sem filtros')).toBeInTheDocument();
    await click('Filtros');
    await userEvent.type(
      await screen.findByRole('combobox', { name: 'Produto' }),
      'bola{Enter}',
    );
    await choose('Tipo', 'Saída');
    await choose('Motivo', 'Perda ou avaria');
    await userEvent.type(screen.getByLabelText('De'), '2026-12-01');
    await userEvent.type(screen.getByLabelText('Até'), '2026-12-12');
    await click('Aplicar filtros');
    expect(push).toHaveBeenCalledWith(
      `/admin/estoque/movimentos?variante=${ID}&tipo=saida&motivo=perda&de=2026-12-01&ate=2026-12-12`,
    );
  });

  it('leaves the filters that were not chosen out of the address', async () => {
    render(<MovementsToolbar filters={NO_FILTERS} choices={choices} />);
    await click('Filtros');
    await choose('Tipo', 'Entrada');
    await click('Aplicar filtros');
    expect(push).toHaveBeenCalledWith('/admin/estoque/movimentos?tipo=entrada');
  });

  it('shows the filters in use and clears them', async () => {
    const { rerender } = render(
      <MovementsToolbar
        filters={{ ...NO_FILTERS, variantId: ID, kind: 'entry' }}
        choices={choices}
      />,
    );
    expect(screen.getByText('2 filtros aplicados')).toBeInTheDocument();
    await click('Filtros (2)');
    expect(
      await screen.findByRole('combobox', { name: 'Produto' }),
    ).toHaveValue('Bola · BOLA (Ativo)');
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent(
      'Entrada',
    );
    await click('Limpar filtros');
    expect(push).toHaveBeenCalledWith('/admin/estoque/movimentos');
    rerender(
      <MovementsToolbar
        filters={{ ...NO_FILTERS, reason: 'perda' }}
        choices={choices}
      />,
    );
    expect(screen.getByText('1 filtro aplicado')).toBeInTheDocument();
  });
});
