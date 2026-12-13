import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { publishSelectedValue, SelectField } from './select';

const options = [
  { value: 'none', label: 'Sem papel' },
  { value: 'estoque', label: 'Estoque' },
];

describe('SelectField', () => {
  it('opens the list and chooses an option', async () => {
    render(
      <form>
        <SelectField
          label="Papel"
          name="role_id"
          defaultValue="none"
          options={options}
        />
      </form>,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Papel' }));
    await userEvent.click(
      await screen.findByRole('option', { name: 'Estoque' }),
    );
    expect(screen.getByRole('combobox', { name: 'Papel' })).toHaveTextContent(
      'Estoque',
    );
  });

  it('reports a chosen value at once', async () => {
    const onValueChange = vi.fn();
    render(
      <SelectField
        label="Por página"
        name="por_pagina"
        defaultValue="6"
        options={[
          { value: '6', label: '6' },
          { value: '12', label: '12' },
        ]}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Por página' }));
    await userEvent.click(await screen.findByRole('option', { name: '12' }));
    expect(onValueChange).toHaveBeenCalledWith('12');
  });

  it('ignores a cleared value and a missing listener', () => {
    const onValueChange = vi.fn();
    publishSelectedValue(null, onValueChange);
    expect(onValueChange).not.toHaveBeenCalled();
    publishSelectedValue('12');
    publishSelectedValue('12', onValueChange);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('12');
  });

  it('links the error and the disabled reason to the trigger', () => {
    const { rerender } = render(
      <SelectField
        id="role"
        label="Papel"
        name="role_id"
        defaultValue=""
        options={options}
        error="Escolha um papel para a pessoa."
      />,
    );
    const trigger = screen.getByRole('combobox', { name: 'Papel' });
    expect(trigger).toHaveAttribute('id', 'role');
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAccessibleDescription(
      'Escolha um papel para a pessoa.',
    );
    rerender(
      <SelectField
        label="Papel"
        name="role_id"
        defaultValue="none"
        options={options}
        disabled
        disabledReason="Você não pode alterar o próprio acesso."
      />,
    );
    const disabled = screen.getByRole('combobox', { name: 'Papel' });
    expect(disabled).toHaveAttribute('data-disabled');
    expect(disabled).toHaveAccessibleDescription(
      'Você não pode alterar o próprio acesso.',
    );
  });

  it('describes the trigger with a list', () => {
    render(
      <SelectField
        label="Papel"
        name="role_id"
        defaultValue="none"
        options={options}
        description={
          <ul>
            <li>Estoque vê saldos.</li>
          </ul>
        }
      />,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent(
      'Estoque vê saldos.',
    );
    expect(
      screen.getByRole('combobox', { name: 'Papel' }),
    ).toHaveAccessibleDescription('Estoque vê saldos.');
  });

  it('puts an action beside the trigger', () => {
    render(
      <SelectField
        label="Marca"
        name="brandId"
        defaultValue=""
        options={[{ value: 'b1', label: 'Campo Manso' }]}
        action={
          <button type="button" aria-label="Nova marca" title="Nova marca" />
        }
      />,
    );
    const trigger = screen.getByRole('combobox', { name: 'Marca' });
    expect(
      screen.getByRole('button', { name: 'Nova marca' }).parentElement,
    ).toBe(trigger.parentElement);
  });
});
