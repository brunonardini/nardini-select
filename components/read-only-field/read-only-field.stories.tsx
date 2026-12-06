import preview from '../../.storybook/preview';
import type { StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';

import { StatusText } from '@/components/status-text/status-text';

import { ReadOnlyField } from './read-only-field';

const meta = preview.meta({
  title: 'Form/Read Only Field',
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
type Story = StoryObj<typeof meta>;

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
