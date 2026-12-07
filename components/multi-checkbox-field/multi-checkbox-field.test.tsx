import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { MultiCheckboxField } from './multi-checkbox-field';

const options = [
  { value: 'catalog.view', label: 'Ver o catálogo' },
  {
    value: 'catalog.edit',
    label: 'Editar o catálogo',
    description: 'Cria e altera produtos.',
  },
];

function submitted(form: HTMLFormElement): string[] {
  return new FormData(form)
    .getAll('permissions')
    .filter((value): value is string => typeof value === 'string');
}

describe('MultiCheckboxField', () => {
  it('names the group with the legend and each option with its label', () => {
    render(
      <MultiCheckboxField
        legend="Permissões"
        name="permissions"
        options={options}
      />,
    );
    expect(screen.getByRole('group', { name: 'Permissões' })).toBeVisible();
    expect(
      screen.getByRole('checkbox', { name: 'Editar o catálogo' }),
    ).toHaveAccessibleDescription('Cria e altera produtos.');
  });

  it('submits every ticked value under one name', async () => {
    render(
      <form data-testid="form">
        <MultiCheckboxField
          legend="Permissões"
          name="permissions"
          options={options}
          defaultValue={['catalog.view']}
        />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    expect(submitted(form)).toEqual(['catalog.view']);

    const edit = screen.getByRole('checkbox', { name: 'Editar o catálogo' });
    expect(edit.querySelector('.checkbox-check')).toBeNull();
    await userEvent.click(edit);
    expect(submitted(form)).toEqual(['catalog.view', 'catalog.edit']);
    expect(edit.querySelector('.checkbox-check')).toBeInTheDocument();
  });

  it('lets a controlled parent rewrite the selection', async () => {
    function Controlled() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <MultiCheckboxField
          legend="Permissões"
          name="permissions"
          options={options}
          value={value}
          onValueChange={(next) =>
            setValue(
              next.includes('catalog.edit') ? ['catalog.view', ...next] : next,
            )
          }
        />
      );
    }
    render(<Controlled />);
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Editar o catálogo' }),
    );
    expect(
      screen.getByRole('checkbox', { name: 'Ver o catálogo' }),
    ).toBeChecked();
  });

  it('shows the disabled reason and ignores clicks while disabled', async () => {
    const onValueChange = vi.fn();
    render(
      <MultiCheckboxField
        legend="Permissões"
        name="permissions"
        options={options}
        value={['catalog.view']}
        onValueChange={onValueChange}
        disabled
        disabledReason="O papel admin tem todas as permissões."
      />,
    );
    const checkbox = screen.getByRole('checkbox', {
      name: 'Editar o catálogo',
    });
    expect(checkbox).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(checkbox);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(
      screen.getByText('O papel admin tem todas as permissões.'),
    ).toBeVisible();
  });

  it('shows an error', () => {
    render(
      <MultiCheckboxField
        legend="Permissões"
        name="permissions"
        options={options}
        description="Escolha o que o papel pode fazer."
        error="Escolha ao menos uma opção."
      />,
    );
    expect(screen.getByText('Escolha ao menos uma opção.')).toBeVisible();
    expect(screen.getByText('Escolha o que o papel pode fazer.')).toBeVisible();
  });
});
