import preview from '../../.storybook/preview';
import { expect, fn, userEvent, within } from 'storybook/test';

import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';

import { SelectField } from './select';

const options = [
  { value: 'none', label: 'Sem papel' },
  { value: 'estoque', label: 'Estoque' },
];

const meta = preview.meta({
  title: 'Forms/SelectField',
  component: SelectField,
  args: {
    label: 'Papel',
    name: 'role_id',
    defaultValue: 'none',
    options,
  },
});

export const Closed = meta.story();

export const Open = meta.story({
  play: async ({ canvasElement }) => {
    const combobox = within(canvasElement).getByRole('combobox', {
      name: 'Papel',
    });
    await userEvent.click(combobox);
    if (combobox.getAttribute('aria-expanded') !== 'true') {
      combobox.focus();
      await userEvent.keyboard('{ArrowDown}');
    }
    const option = within(document.body).getByRole('option', {
      name: 'Estoque',
    });
    await expect(option).toBeInTheDocument();
    await userEvent.click(option);
    await expect(combobox).toHaveTextContent('Estoque');
  },
});

/** A choice that applies at once, like the page size of a listing. */
export const AppliesOnChange = meta.story({
  args: {
    label: 'Por página',
    name: 'por_pagina',
    defaultValue: '6',
    options: ['3', '6', '12', '24'].map((value) => ({ value, label: value })),
    onValueChange: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const combobox = within(canvasElement).getByRole('combobox', {
      name: 'Por página',
    });
    await userEvent.click(combobox);
    if (combobox.getAttribute('aria-expanded') !== 'true') {
      combobox.focus();
      await userEvent.keyboard('{ArrowDown}');
    }
    await userEvent.click(
      within(document.body).getByRole('option', { name: '12' }),
    );
    await expect(args.onValueChange).toHaveBeenCalledWith('12');
  },
});

export const WithError = meta.story({
  args: {
    defaultValue: '',
    error: 'Escolha um papel para a pessoa.',
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('combobox', { name: 'Papel' }),
    ).toHaveAccessibleDescription('Escolha um papel para a pessoa.');
  },
});

/** Help that explains several options reads better as a list. */
export const WithListDescription = meta.story({
  args: {
    description: (
      <>
        <p>O papel pode mudar depois.</p>
        <ul>
          <li>
            <strong>Sem papel:</strong> entra no painel, sem abrir nenhuma área.
          </li>
          <li>
            <strong>Estoque:</strong> vê saldos e registra movimentos.
          </li>
        </ul>
      </>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
    await expect(
      canvas.getByRole('combobox', { name: 'Papel' }),
    ).toHaveAccessibleDescription(/O papel pode mudar depois/);
  },
});

export const DisabledWithReason = meta.story({
  args: {
    disabled: true,
    disabledReason: 'Você não pode alterar o próprio acesso.',
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('combobox', { name: 'Papel' }),
    ).toHaveAccessibleDescription('Você não pode alterar o próprio acesso.');
  },
});

/** An IconButton beside the trigger, for creating a related record in place. */
export const WithAction = meta.story({
  args: {
    action: (
      <IconButton
        aria-label="Nova opção"
        title="Nova opção"
        icon={<Icon name="plus" />}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');
    const action = canvas.getByRole('button', { name: 'Nova opção' });
    const triggerBox = trigger.getBoundingClientRect();
    const actionBox = action.getBoundingClientRect();
    await expect(
      Math.abs(
        triggerBox.top +
          triggerBox.height / 2 -
          (actionBox.top + actionBox.height / 2),
      ),
    ).toBeLessThan(2);
  },
});
