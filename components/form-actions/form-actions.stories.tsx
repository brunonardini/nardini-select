import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';

import { Button } from '@/components/button/button';

import { FormActions } from './form-actions';

function Sample({ saving = false }: { saving?: boolean }) {
  return (
    <FormActions>
      <Button href="/admin/usuarios" variant="secondary">
        Cancelar
      </Button>
      <Button type="submit" loading={saving} loadingLabel="Salvando…">
        Salvar alterações
      </Button>
    </FormActions>
  );
}

const meta = {
  title: 'Form/Form Actions',
  component: Sample,
} satisfies Meta<typeof Sample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'Cancelar' }),
    ).toHaveAttribute('href', '/admin/usuarios');
  },
};

export const Saving: Story = {
  args: { saving: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: /Salvando/ }),
    ).toBeDisabled();
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile' } },
};
