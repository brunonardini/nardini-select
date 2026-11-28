import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';

import { Button } from '@/components/button/button';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { TextField } from '@/components/text-field/text-field';

import { FormPage } from './form-page';

const meta = {
  title: 'Form/Form Page',
  component: FormPage,
  args: {
    backHref: '/admin/papeis',
    backLabel: 'Papéis',
    title: 'Estoque',
    lede: 'Edite os dados do papel.',
    children: (
      <form aria-label="Papel">
        <FormSection title="Identificação">
          <FormGrid>
            <FormField span={6}>
              <TextField label="Nome" name="name" defaultValue="Estoque" />
            </FormField>
            <FormField span={6}>
              <ReadOnlyField label="Usuários">3 usuários</ReadOnlyField>
            </FormField>
          </FormGrid>
        </FormSection>
        <FormActions>
          <Button href="/admin/papeis" variant="secondary">
            Cancelar
          </Button>
          <Button type="submit">Salvar alterações</Button>
        </FormActions>
      </form>
    ),
  },
  parameters: {
    viewport: {
      options: {
        tablet: {
          name: 'Tablet (834×1194)',
          styles: { width: '834px', height: '1194px' },
          type: 'tablet',
        },
      },
    },
  },
} satisfies Meta<typeof FormPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'Voltar para Papéis' }),
    ).toHaveAttribute('href', '/admin/papeis');
  },
};

export const Tablet: Story = {
  globals: { viewport: { value: 'tablet' } },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile' } },
};
