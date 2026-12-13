import preview from '../../.storybook/preview';
import { expect } from 'storybook/test';

import { StatusText } from './status-text';

const meta = preview.meta({
  title: 'Data Display/StatusText',
  component: StatusText,
  args: { state: 'Ativo' },
});

export const Active = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Ativo')).toBeVisible();
  },
});

export const Pending = meta.story({ args: { state: 'Pendente' } });

export const OutdatedTerms = meta.story({
  args: { state: 'Termos desatualizados' },
});

export const Disabled = meta.story({ args: { state: 'Desabilitado' } });

export const Anonymized = meta.story({ args: { state: 'Anonimizado' } });

/** Every state together, as the user cards show them. */
export const AllStates = meta.story({
  render: () => (
    <div style={{ display: 'grid', gap: 12 }}>
      {[
        'Ativo',
        'Pendente',
        'Termos desatualizados',
        'Desabilitado',
        'Anonimizado',
      ].map((state) => (
        <StatusText key={state} state={state} />
      ))}
    </div>
  ),
});

/** Catalog states: a filled Café dot for Ativa, an Argila ring for Inativa. */
export const CatalogStates = meta.story({
  render: () => (
    <div style={{ display: 'grid', gap: 12 }}>
      {['Ativa', 'Inativa'].map((state) => (
        <StatusText key={state} state={state} />
      ))}
    </div>
  ),
});

/** Purchase states. Rascunho uses the same dot as a product draft. */
export const PurchaseStates = meta.story({
  render: () => (
    <div style={{ display: 'grid', gap: 12 }}>
      {['Rascunho', 'Recebida', 'Cancelada'].map((state) => (
        <StatusText key={state} state={state} />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Recebida')).toBeVisible();
  },
});
