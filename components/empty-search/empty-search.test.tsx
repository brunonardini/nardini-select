import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptySearch } from './empty-search';

describe('EmptySearch', () => {
  it('provides a useful default below a page heading', () => {
    render(<EmptySearch />);
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Nenhum resultado por aqui.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Não encontramos resultados. Tente outro termo ou ajuste os filtros.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
  it('supports standalone headings and caller-owned content without generic copy', () => {
    render(
      <EmptySearch
        headingLevel={1}
        title="Cadastro em aprovação"
        description=""
      >
        <p>Aguarde um administrador.</p>
        <form aria-label="Sair">
          <button>Sair</button>
        </form>
      </EmptySearch>,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cadastro em aprovação' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Aguarde um administrador.')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Sair' })).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Não encontramos resultados. Tente outro termo ou ajuste os filtros.',
      ),
    ).not.toBeInTheDocument();
  });
  it('accepts a specific explanation and recovery action', () => {
    render(
      <EmptySearch title="Nenhuma categoria" description="Confira os filtros.">
        <button disabled>Limpar busca</button>
      </EmptySearch>,
    );
    expect(
      screen.getByRole('heading', { name: 'Nenhuma categoria' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Confira os filtros.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Limpar busca' })).toBeDisabled();
  });
});
