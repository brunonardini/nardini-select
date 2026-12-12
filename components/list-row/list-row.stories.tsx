import preview from '../../.storybook/preview';
import { expect, fn } from 'storybook/test';

import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';
import { StatusText } from '@/components/status-text/status-text';

import { ListFrame, ListRow, type ListColumn } from './list-row';

const columns: ListColumn[] = [
  { key: 'products', label: 'Produtos', width: '140px' },
  { key: 'state', label: 'Situação', width: '110px' },
];

const edit = fn();

const actions = [
  { key: 'edit', label: 'Editar', icon: 'edit' as const, onClick: edit },
];

const handle = (name: string) => (
  <IconButton
    variant="secondary"
    aria-label={`Reordenar ${name}`}
    icon={<Icon name="grip" />}
  />
);

const facts = (products: string, state: string) => [
  { key: 'products', value: products },
  { key: 'state', value: <StatusText state={state} /> },
];

const meta = preview.meta({
  title: 'Data Display/ListRow',
  component: ListRow,
  args: { title: 'Passeio' },
  render: (args) => (
    <ListFrame heading="Categoria" columns={columns} leading actions>
      <ListRow {...args} />
    </ListFrame>
  ),
});

/** A top-level row: handle, title, meta line and menu. From 640px the facts become columns. */
export const TopLevel = meta.story({
  args: {
    leading: handle('Passeio'),
    meta: '3 subcategorias · 2 produtos',
    facts: facts('2 produtos', 'Ativa'),
    actions,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Passeio')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Ações de Passeio' }),
    ).toBeVisible();
  },
});

/** A child row, indented on a tinted band. */
export const Nested = meta.story({
  args: {
    title: 'Coleiras',
    nested: true,
    leading: handle('Coleiras'),
    meta: '18 produtos',
    facts: facts('18 produtos', 'Ativa'),
    actions,
  },
});

/** Below 640px the tag marks an inactive record; from there the Situação column does. */
export const Inactive = meta.story({
  args: {
    title: 'Farmácia',
    leading: handle('Farmácia'),
    tag: 'Inativa',
    meta: 'Nenhum produto',
    facts: facts('Nenhum produto', 'Inativa'),
    actions,
  },
});

/** While its change saves, the row says so. */
export const Busy = meta.story({
  args: { ...TopLevel.input.args, busy: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Salvando…')).toBeVisible();
  },
});

/** Without edit rights: no handle and no menu, the columns stay aligned. */
export const ReadOnly = meta.story({
  args: { meta: '2 produtos', facts: facts('2 produtos', 'Ativa') },
  render: (args) => (
    <ListFrame heading="Categoria" columns={columns}>
      <ListRow {...args} />
    </ListFrame>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
});

/** Long names wrap without pushing the controls out. */
export const LongName = meta.story({
  args: {
    title: 'Ração seca super premium para cães de porte grande e gigante',
    nested: true,
    leading: handle('Ração seca'),
    meta: '48 produtos',
    facts: facts('48 produtos', 'Ativa'),
    actions,
  },
});

/** Several rows in one frame, with the column header from 640px. */
export const InFrame = meta.story({
  render: () => (
    <ListFrame heading="Categoria" columns={columns} leading actions>
      <ListRow
        title="Alimentação"
        leading={handle('Alimentação')}
        meta="2 subcategorias · 3 produtos"
        facts={facts('3 produtos', 'Ativa')}
        actions={actions}
      />
      <ListRow
        title="Ração seca"
        nested
        leading={handle('Ração seca')}
        meta="48 produtos"
        facts={facts('48 produtos', 'Ativa')}
        actions={actions}
      />
      <ListRow
        title="Petiscos"
        nested
        leading={handle('Petiscos')}
        meta="31 produtos"
        facts={facts('31 produtos', 'Ativa')}
        actions={actions}
      />
      <ListRow
        title="Farmácia"
        leading={handle('Farmácia')}
        tag="Inativa"
        meta="Nenhum produto"
        facts={facts('Nenhum produto', 'Inativa')}
        actions={actions}
      />
    </ListFrame>
  ),
});

const thumb = (
  <span
    aria-hidden="true"
    style={{
      display: 'block',
      width: 56,
      height: 56,
      borderRadius: 8,
      background: 'var(--areia)',
    }}
  />
);

/** A photo row: handle, preview, a strong “Principal” badge and the menu. Without facts the badge stays at every width. */
export const WithMedia = meta.story({
  render: (args) => (
    <ListFrame heading="Imagem" leading actions>
      <ListRow {...args} />
    </ListFrame>
  ),
  args: {
    title: 'Bola azul de frente',
    leading: handle('Bola azul de frente'),
    media: thumb,
    tag: 'Principal',
    tagTone: 'strong',
    meta: 'Todas as variantes',
    actions,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Principal')).toBeVisible();
    await expect(canvas.getByText('Principal')).toHaveAttribute(
      'data-tone',
      'strong',
    );
    await expect(canvas.getByText('Todas as variantes')).toBeVisible();
  },
});
