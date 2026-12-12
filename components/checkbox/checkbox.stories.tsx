import preview from '../../.storybook/preview';
import { expect, fn, userEvent, within } from 'storybook/test';

import { Checkbox } from './checkbox';

const meta = preview.meta({
  title: 'Forms/Checkbox',
  component: Checkbox,
  args: {
    label: 'Li e aceito os termos de uso',
    onCheckedChange: fn(),
  },
  parameters: {
    docs: {
      description: {
        component:
          'Brand checkbox on Base UI. The label is the accessible name. Interface text stays in pt-BR.',
      },
    },
  },
});

export const Unchecked = meta.story({
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox', {
      name: 'Li e aceito os termos de uso',
    });
    await expect(checkbox).not.toBeChecked();
  },
});

/** Ticked: an Off-white check on a Café box, as in Base UI's checkbox. */
export const Checked = meta.story({
  args: { checked: true },
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox');
    await expect(checkbox).toBeChecked();
    await expect(checkbox.querySelector('.checkbox-check')).toBeVisible();
  },
});

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ args, canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox');
    await expect(checkbox).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(checkbox);
    await expect(args.onCheckedChange).not.toHaveBeenCalled();
  },
});

/** Mixed state for a page whose cards are only partly selected. */
export const Indeterminate = meta.story({
  args: { indeterminate: true, label: 'Selecionar página' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('checkbox')).toHaveAttribute(
      'aria-checked',
      'mixed',
    );
    await expect(canvasElement.querySelector('.checkbox-dash')).toBeVisible();
    await expect(
      canvasElement.querySelector('.checkbox-check'),
    ).not.toBeVisible();
  },
});

/** The label stays the accessible name when the card shows only the box. */
export const HiddenLabel = meta.story({
  args: { labelHidden: true, label: 'Selecionar Ana Souza' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('checkbox', {
        name: 'Selecionar Ana Souza',
      }),
    ).toBeInTheDocument();
  },
});

export const Focused = meta.story({
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('checkbox')).toHaveFocus();
  },
});
