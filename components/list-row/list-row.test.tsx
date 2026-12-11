import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ListFrame, ListRow } from './list-row';

const columns = [
  { key: 'products', label: 'Produtos', width: '140px' },
  { key: 'state', label: 'Situação', width: '110px' },
];

describe('ListRow', () => {
  it('reads as title, meta and facts, with a named menu', () => {
    render(
      <ListFrame heading="Categoria" columns={columns} actions>
        <ListRow
          title="Passeio"
          tag="Inativa"
          meta="2 produtos"
          facts={[
            { key: 'products', value: '2 produtos' },
            { key: 'state', value: 'Inativa' },
          ]}
          actions={[
            { key: 'edit', label: 'Editar', icon: 'edit', onClick: vi.fn() },
          ]}
        />
      </ListFrame>,
    );
    expect(screen.getByText('Passeio')).toBeInTheDocument();
    expect(screen.getAllByText('2 produtos')).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: 'Ações de Passeio' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Produtos').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('shows media beside the title and a strong badge', () => {
    render(
      <ListFrame heading="Imagem">
        <ListRow
          title="Bola azul"
          media={<img src="/x.webp" alt="Bola azul de frente" />}
          tag="Principal"
          tagTone="strong"
        />
      </ListFrame>,
    );
    expect(
      screen.getByRole('img', { name: 'Bola azul de frente' }),
    ).toBeVisible();
    expect(screen.getByText('Principal')).toHaveAttribute(
      'data-tone',
      'strong',
    );
  });

  it('marks a saving row busy and leaves out empty parts', () => {
    const { container } = render(
      <ListFrame heading="Categoria">
        <ListRow title="Coleiras" nested busy />
      </ListFrame>,
    );
    const row = container.querySelector('[aria-busy="true"]');
    expect(row).toHaveAttribute('data-nested', 'true');
    expect(screen.getByText('Salvando…')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText('Categoria')).not.toBeInTheDocument();
  });
});
