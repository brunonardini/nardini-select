import preview from '../../.storybook/preview';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { ListFrame, ListRow } from '@/components/list-row/list-row';

import { SortableList } from './sortable-list';

type Category = { id: string; name: string; parentId: string | null };

const tree: Category[] = [
  { id: 'food', name: 'Alimentação', parentId: null },
  { id: 'dry', name: 'Ração seca', parentId: 'food' },
  { id: 'wet', name: 'Ração úmida', parentId: 'food' },
  { id: 'treats', name: 'Petiscos', parentId: 'food' },
  { id: 'supplements', name: 'Suplementos', parentId: 'food' },
  { id: 'walk', name: 'Passeio', parentId: null },
  { id: 'collars', name: 'Coleiras', parentId: 'walk' },
  { id: 'toys', name: 'Brinquedos', parentId: null },
  { id: 'beds', name: 'Camas e casinhas', parentId: null },
];

const moved = fn();

function move(list: Category[], id: string, position: number) {
  const item = list.find((entry) => entry.id === id) as Category;
  const group = list.filter((entry) => entry.parentId === item.parentId);
  const rest = group.filter((entry) => entry !== item);
  rest.splice(position, 0, item);
  let next = 0;
  return list.map((entry) =>
    entry.parentId === item.parentId ? rest[next++]! : entry,
  );
}

function Tree({
  editable = true,
  busy = false,
  initial = tree,
}: {
  editable?: boolean;
  busy?: boolean;
  initial?: Category[];
}) {
  const [items, setItems] = useState(initial);
  const onMove = editable
    ? (id: string, position: number) => {
        moved(id, position);
        setItems((list) => move(list, id, position));
      }
    : undefined;
  const group = (parentId: string | null) =>
    items.filter((item) => item.parentId === parentId);
  return (
    <ListFrame heading="Categoria" leading={editable}>
      <SortableList
        id="story-root"
        label="Categorias principais"
        items={group(null)}
        itemName={(item) => item.name}
        onMove={onMove}
        busy={busy}
        renderItem={(root, handle) => (
          <>
            <ListRow title={root.name} leading={handle} />
            {group(root.id).length ? (
              <SortableList
                id={`story-${root.id}`}
                label={`Subcategorias de ${root.name}`}
                items={group(root.id)}
                itemName={(item) => item.name}
                onMove={onMove}
                busy={busy}
                renderItem={(child, childHandle) => (
                  <ListRow title={child.name} nested leading={childHandle} />
                )}
              />
            ) : null}
          </>
        )}
      />
    </ListFrame>
  );
}

const names = (list: HTMLElement) =>
  Array.from(list.children).map((item) =>
    item
      .querySelector('button')
      ?.getAttribute('aria-label')
      ?.replace('Reordenar ', ''),
  );

const meta = preview.meta({
  title: 'Data Display/SortableList',
  component: SortableList,
  args: {
    id: 'story-root',
    label: 'Categorias principais',
    items: tree.filter((item) => item.parentId === null),
    itemName: (item) => (item as Category).name,
    renderItem: (item) => (item as Category).name,
  },
  render: () => <Tree />,
  beforeEach: () => {
    moved.mockClear();
  },
});

/** Top-level categories and their subcategories, each group sortable by its handle. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('list', { name: 'Categorias principais' }),
    ).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Reordenar Petiscos' }),
    ).toBeVisible();
  },
});

/** Without `onMove` there are no handles. */
export const ReadOnly = meta.story({
  render: () => <Tree editable={false} />,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
});

/** While a move saves, handles stay focusable but disabled. */
export const Busy = meta.story({
  render: () => <Tree busy />,
  play: async ({ canvas }) => {
    const handle = canvas.getByRole('button', { name: 'Reordenar Passeio' });
    await expect(handle).toHaveAttribute('aria-disabled', 'true');
    handle.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard(' ');
    await expect(moved).not.toHaveBeenCalled();
    await expect(handle).toHaveFocus();
  },
});

/** Space picks a row up, arrows move it and Space drops it; focus stays on the handle. */
export const KeyboardMove = meta.story({
  play: async ({ canvas }) => {
    const handle = canvas.getByRole('button', { name: 'Reordenar Brinquedos' });
    handle.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard(' ');
    await waitFor(() => expect(moved).toHaveBeenCalledWith('toys', 0));
    await expect(
      names(canvas.getByRole('list', { name: 'Categorias principais' })),
    ).toEqual(['Brinquedos', 'Alimentação', 'Passeio', 'Camas e casinhas']);
    await expect(
      canvas.getByRole('button', { name: 'Reordenar Brinquedos' }),
    ).toHaveFocus();
  },
});

/** Esc puts the row back and saves nothing. */
export const KeyboardCancel = meta.story({
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Reordenar Passeio' }).focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Escape}');
    await expect(moved).not.toHaveBeenCalled();
    await expect(
      names(canvas.getByRole('list', { name: 'Categorias principais' })),
    ).toEqual(['Alimentação', 'Passeio', 'Brinquedos', 'Camas e casinhas']);
  },
});

/** A row held with the keyboard, left picked up so the scan covers that state. */
export const PickedUp = meta.story({
  play: async ({ canvas }) => {
    const handle = canvas.getByRole('button', {
      name: 'Reordenar Ração úmida',
    });
    handle.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(handle).toHaveAttribute('aria-pressed', 'true'));
  },
});

async function drag(from: HTMLElement, to: HTMLElement, below = false) {
  const start = from.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  const x = start.left + start.width / 2;
  const y = start.top + start.height / 2;
  const targetY = below ? end.bottom - 4 : end.top + 4;
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: from, coords: { clientX: x, clientY: y } },
    { coords: { clientX: x, clientY: y + Math.sign(targetY - y) * 8 } },
    { coords: { clientX: x, clientY: (y + targetY) / 2 } },
    { coords: { clientX: x, clientY: targetY } },
    { keys: '[/MouseLeft]' },
  ]);
}

/** Dragging a subcategory reorders its own group and leaves the parents alone. */
export const DragSubcategory = meta.story({
  play: async ({ canvas }) => {
    await drag(
      canvas.getByRole('button', { name: 'Reordenar Petiscos' }),
      canvas.getByRole('button', { name: 'Reordenar Ração seca' }),
    );
    await waitFor(() => expect(moved).toHaveBeenCalledWith('treats', 0));
    await expect(moved).toHaveBeenCalledTimes(1);
    await expect(
      names(canvas.getByRole('list', { name: 'Subcategorias de Alimentação' })),
    ).toEqual(['Petiscos', 'Ração seca', 'Ração úmida', 'Suplementos']);
    await expect(
      names(canvas.getByRole('list', { name: 'Categorias principais' })),
    ).toEqual(['Alimentação', 'Passeio', 'Brinquedos', 'Camas e casinhas']);
  },
});

/** A tall parent with four children dropped past a short one lands where the pointer is. */
export const DragTallPastShort = meta.story({
  play: async ({ canvas }) => {
    await drag(
      canvas.getByRole('button', { name: 'Reordenar Alimentação' }),
      canvas.getByRole('button', { name: 'Reordenar Brinquedos' }),
      true,
    );
    await waitFor(() => expect(moved).toHaveBeenCalledWith('food', 2));
    await expect(
      names(canvas.getByRole('list', { name: 'Categorias principais' })),
    ).toEqual(['Passeio', 'Brinquedos', 'Alimentação', 'Camas e casinhas']);
  },
});
