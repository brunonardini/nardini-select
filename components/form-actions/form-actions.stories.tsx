import preview from '../../.storybook/preview';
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

const meta = preview.meta({
  title: 'Form/Form Actions',
  component: Sample,
});

export const Default = meta.story({
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'Cancelar' }),
    ).toHaveAttribute('href', '/admin/usuarios');
  },
});

export const Saving = meta.story({
  args: { saving: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: /Salvando/ }),
    ).toBeDisabled();
  },
});

export const Mobile = meta.story({
  globals: { viewport: { value: 'mobile' } },
});
