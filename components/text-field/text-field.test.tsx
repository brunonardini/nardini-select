import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { TextField } from './text-field';

describe('TextField', () => {
  it('names the input from the label and shows an error', () => {
    render(
      <TextField
        label="Nome completo"
        name="full_name"
        error="Informe o nome."
      />,
    );
    expect(
      screen.getByRole('textbox', { name: 'Nome completo' }),
    ).toBeVisible();
    const input = screen.getByRole('textbox', { name: 'Nome completo' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Informe o nome.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the description and stays disabled', () => {
    render(
      <TextField label="Nome" description="Como você aparece." disabled />,
    );
    expect(screen.getByText('Como você aparece.')).toBeVisible();
    expect(screen.getByRole('textbox')).toBeDisabled();
  });

  it('accepts typing', async () => {
    render(<TextField label="Nome" name="name" />);
    await userEvent.type(screen.getByRole('textbox'), 'Ana');
    expect(screen.getByRole('textbox')).toHaveValue('Ana');
  });

  it('shows the unit and reads it after the label', () => {
    render(<TextField label="Largura" unit="cm" />);
    expect(screen.getByRole('textbox', { name: 'Largura (cm)' })).toBeVisible();
    expect(screen.getByText('cm')).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps a leading icon decorative and the search input labeled', () => {
    render(
      <TextField
        label="Buscar"
        type="search"
        leadingIcon={<svg data-testid="search-icon" />}
      />,
    );
    expect(screen.getByRole('searchbox', { name: 'Buscar' })).toBeVisible();
    expect(screen.getByTestId('search-icon').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('explains why it is disabled and hides the reason when enabled', () => {
    const { rerender } = render(
      <TextField
        label="Nome completo"
        disabled
        disabledReason="Um usuário anonimizado não pode ser alterado."
      />,
    );
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(
      'Um usuário anonimizado não pode ser alterado.',
    );
    rerender(
      <TextField
        label="Nome completo"
        disabledReason="Um usuário anonimizado não pode ser alterado."
      />,
    );
    expect(
      screen.queryByText('Um usuário anonimizado não pode ser alterado.'),
    ).not.toBeInTheDocument();
  });

  it('puts an action beside the input', () => {
    render(
      <TextField
        label="Opção 1"
        description="Por exemplo Tamanho, Embalagem ou Cor."
        action={
          <button
            type="button"
            aria-label="Remover opção 1"
            title="Remover opção 1"
          />
        }
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Opção 1' });
    const action = screen.getByRole('button', { name: 'Remover opção 1' });
    expect(action.parentElement).toBe(input.parentElement?.parentElement);
    expect(action.parentElement).toHaveClass('text-field-row');
  });
});
