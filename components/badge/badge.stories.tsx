import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';

import { Badge } from './badge';

const meta = preview.meta({
  title: 'Data Display/Badge',
  component: Badge,
  args: { children: 'Inativa' },
  parameters: {
    docs: {
      description: {
        component:
          'Short label on a record. Neutral (outline) for a state such as Inativa; strong (filled Café) for the one record that stands out, such as the main product photo. The text carries the meaning. Interface text stays in pt-BR.',
      },
    },
  },
});

export const Neutral = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Inativa')).toBeVisible();
  },
});

export const Strong = meta.story({
  args: { tone: 'strong', children: 'Principal' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Principal')).toHaveAttribute(
      'data-tone',
      'strong',
    );
  },
});

export const BesideText = meta.story({
  name: 'Beside text',
  render: () => (
    <p style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <strong>Bola azul de frente</strong>
      <Badge tone="strong">Principal</Badge>
    </p>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Principal')).toBeVisible();
  },
});
