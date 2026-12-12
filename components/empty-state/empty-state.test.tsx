import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './empty-state';

describe('EmptyState', () => {
  it('provides a useful default below a page heading', () => {
    render(<EmptyState />);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Por aqui, ainda nada.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Os registros cadastrados vão aparecer aqui.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
  it('supports standalone headings and caller-owned content without generic copy', () => {
    render(
      <EmptyState headingLevel={1} title="Cadastro em aprovação" description="">
        <p>Aguarde um administrador.</p>
        <form aria-label="Sair">
          <button>Sair</button>
        </form>
      </EmptyState>,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cadastro em aprovação' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Aguarde um administrador.')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Sair' })).toBeInTheDocument();
    expect(
      screen.queryByText('Os registros cadastrados vão aparecer aqui.'),
    ).not.toBeInTheDocument();
  });
  it('accepts a specific explanation and recovery action', () => {
    render(
      <EmptyState title="Nenhuma categoria" description="Confira os filtros.">
        <button disabled>Limpar busca</button>
      </EmptyState>,
    );
    expect(
      screen.getByRole('heading', { name: 'Nenhuma categoria' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Confira os filtros.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Limpar busca' })).toBeDisabled();
  });
});
