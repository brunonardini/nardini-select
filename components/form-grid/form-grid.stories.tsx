import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';

import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { SelectField } from '@/components/select/select';
import { StatusText } from '@/components/status-text/status-text';
import { TextField } from '@/components/text-field/text-field';

import { FormField, FormGrid, FormSection } from './form-grid';

const roles = [
  { value: 'none', label: 'Sem papel' },
  { value: 'estoque', label: 'Estoque' },
];

function Sample() {
  return (
    <form style={{ maxWidth: 920 }}>
      <FormSection title="Identificação">
        <FormGrid>
          <FormField>
            <TextField
              label="Nome completo"
              name="full_name"
              defaultValue="Mariana Costa Ribeiro"
            />
          </FormField>
          <FormField span={6}>
            <ReadOnlyField label="Nome de exibição">
              Mariana Costa
            </ReadOnlyField>
          </FormField>
          <FormField span={6}>
            <ReadOnlyField label="E-mail">
              mariana.costa@gmail.com
            </ReadOnlyField>
          </FormField>
        </FormGrid>
      </FormSection>
      <FormSection
        title="Acesso"
        description="O papel decide o que a pessoa pode ver e alterar no painel."
      >
        <FormGrid>
          <FormField span={6}>
            <SelectField
              label="Papel"
              name="role_id"
              defaultValue="estoque"
              options={roles}
            />
          </FormField>
          <FormField span={6}>
            <ReadOnlyField label="Estado">
              <StatusText state="active" />
            </ReadOnlyField>
          </FormField>
        </FormGrid>
      </FormSection>
      <FormSection title="Histórico">
        <FormGrid>
          <FormField span={4}>
            <ReadOnlyField label="Convidado em">
              02/09/2026, 14:20
            </ReadOnlyField>
          </FormField>
          <FormField span={4}>
            <ReadOnlyField label="Cadastro">03/09/2026, 09:05</ReadOnlyField>
          </FormField>
          <FormField span={4}>
            <ReadOnlyField label="Último acesso" />
          </FormField>
        </FormGrid>
      </FormSection>
    </form>
  );
}

const meta = {
  title: 'Form/Form Grid',
  component: Sample,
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
} satisfies Meta<typeof Sample>;

export default meta;
type Story = StoryObj<typeof meta>;

const columns = (element: HTMLElement) =>
  getComputedStyle(element).gridTemplateColumns.split(' ').length;

export const Desktop: Story = {
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    const grid = canvas
      .getByRole('textbox', { name: 'Nome completo' })
      .closest('[data-span]')?.parentElement as HTMLElement;
    await expect(columns(grid)).toBe(12);
    await expect(
      canvas.getByText(
        'O papel decide o que a pessoa pode ver e alterar no painel.',
      ),
    ).toBeVisible();
  },
};

export const Tablet: Story = {
  globals: { viewport: { value: 'tablet' } },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile' } },
  play: async ({ canvas }) => {
    const grid = canvas
      .getByRole('textbox', { name: 'Nome completo' })
      .closest('[data-span]')?.parentElement as HTMLElement;
    await expect(columns(grid)).toBe(1);
  },
};
