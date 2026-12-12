import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { enterToNextField } from '@/components/form-actions/enter-to-next';

import { ComboboxField } from './combobox-field';

const options = [
  { value: 'v1', label: 'Peitoral Trilha · Tamanho: M' },
  { value: 'v2', label: 'Bolinha de borracha' },
  { value: 'v3', label: 'Petisco de maçã' },
];

function renderForm(props: Partial<Parameters<typeof ComboboxField>[0]> = {}) {
  const { container } = render(
    <form onKeyDown={enterToNextField}>
      <ComboboxField
        label="Produto"
        name="variantId"
        options={options}
        {...props}
      />
      <input aria-label="Quantidade" />
    </form>,
  );
  const form = container.querySelector('form')!;
  return {
    input: screen.getByRole('combobox', { name: 'Produto' }),
    submitted: () => new FormData(form).get('variantId'),
  };
}

describe('ComboboxField', () => {
  it('filters without accents and submits the chosen value', async () => {
    const onValueChange = vi.fn();
    const { input, submitted } = renderForm({ onValueChange });
    await userEvent.type(input, 'maca');
    expect(await screen.findAllByRole('option')).toHaveLength(1);
    await userEvent.click(
      screen.getByRole('option', { name: 'Petisco de maçã' }),
    );
    expect(input).toHaveValue('Petisco de maçã');
    expect(onValueChange).toHaveBeenLastCalledWith('v3');
    expect(submitted()).toBe('v3');
  });

  it('chooses the highlighted option on Enter, then moves on the next Enter', async () => {
    const { input, submitted } = renderForm();
    await userEvent.type(input, 'boli');
    await screen.findByRole('option', { name: 'Bolinha de borracha' });
    await userEvent.keyboard('{Enter}');
    expect(submitted()).toBe('v2');
    expect(input).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('textbox', { name: 'Quantidade' })).toHaveFocus();
  });

  it('starts with a choice and clears it with the text', async () => {
    const onValueChange = vi.fn();
    const { input, submitted } = renderForm({
      defaultValue: 'v2',
      onValueChange,
    });
    expect(input).toHaveValue('Bolinha de borracha');
    expect(submitted()).toBe('v2');
    await userEvent.clear(input);
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(submitted()).toBe('');
  });

  it('says when nothing matches', async () => {
    const { input } = renderForm();
    await userEvent.type(input, 'zzz');
    expect(
      await screen.findByText('Nenhum resultado encontrado'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('links the error and the disabled reason to the input', () => {
    const { rerender } = render(
      <ComboboxField
        id="item-variant"
        label="Produto"
        name="variantId"
        options={options}
        error="Escolha um produto."
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Produto' });
    expect(input).toHaveAttribute('id', 'item-variant');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Escolha um produto.');
    rerender(
      <ComboboxField
        label="Produto"
        name="variantId"
        options={options}
        disabled
        disabledReason="A compra já foi recebida."
      />,
    );
    const disabled = screen.getByRole('combobox', { name: 'Produto' });
    expect(disabled).toBeDisabled();
    expect(disabled).toHaveAccessibleDescription('A compra já foi recebida.');
  });
});
