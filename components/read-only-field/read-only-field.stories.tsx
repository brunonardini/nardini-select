import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';

import { FormField, FormGrid } from '@/components/form-grid/form-grid';
import { StatusText } from '@/components/status-text/status-text';
import { TextField } from '@/components/text-field/text-field';

import { ReadOnlyField } from './read-only-field';

const meta = preview.meta({
  title: 'Forms/ReadOnlyField',
  component: ReadOnlyField,
  args: { label: 'E-mail', children: 'mariana.costa@gmail.com' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 420 }}>
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('definition')).toHaveTextContent(
      'mariana.costa@gmail.com',
    );
  },
});

export const Empty = meta.story({
  args: { label: 'Último acesso', children: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('definition')).toHaveTextContent('—');
  },
});

export const LongValue = meta.story({
  args: {
    children:
      'maria.aparecida.figueiredo.nascimento@petshopnardiniselect.com.br',
  },
});

export const Status = meta.story({
  args: { label: 'Estado', children: <StatusText state="active" /> },
});

const TYPE_HELP =
  'O tipo não muda depois do cadastro. Se estiver errado, exclua o rascunho e cadastre de novo.';

export const WithDescription = meta.story({
  args: { label: 'Tipo', children: 'Alimento', description: TYPE_HELP },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(TYPE_HELP)).toBeVisible();
    await expect(canvas.getAllByRole('definition')).toHaveLength(2);
  },
});

/** Beside an editable field: both boxes share one row center. */
export const WithDescriptionInGrid = meta.story({
  args: { label: 'Tipo', children: 'Alimento', description: TYPE_HELP },
  render: (args) => (
    <FormGrid>
      <FormField span={6}>
        <ReadOnlyField {...args} />
      </FormField>
      <FormField span={6}>
        <TextField label="Nome na URL" name="slug" defaultValue="bifinho" />
      </FormField>
    </FormGrid>
  ),
  decorators: [
    (Story) => (
      <div style={{ width: 920 }}>
        <Story />
      </div>
    ),
  ],
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    const value = canvas.getAllByRole('definition')[0] as HTMLElement;
    const input = canvas.getByRole('textbox', { name: 'Nome na URL' });
    const center = (element: HTMLElement) => {
      const box = element.getBoundingClientRect();
      return box.top + box.height / 2;
    };
    await expect(Math.abs(center(value) - center(input))).toBeLessThan(1);
  },
});
