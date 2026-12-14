'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { ActionMenuItem } from '@/components/action-menu/action-menu';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '@/components/empty-state/empty-state';
import { Icon } from '@/components/icon/icon';
import {
  ListFrame,
  ListRow,
  type ListColumn,
} from '@/components/list-row/list-row';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { PageHeader } from '@/components/page-header/page-header';
import { SortableList } from '@/components/sortable-list/sortable-list';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import type { CategoryItem } from '@/lib/catalog/io/categories';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { productCountText, reorderSiblings } from '@/lib/catalog/logic/rules';

import { deleteCategoryAction, moveCategoryAction } from './actions';
import styles from './categories.module.css';
import { CategoryDialog } from './category-dialog';

type Editing = CategoryItem | 'new' | null;

/** Heading of the listing, also shown while the categories load. */
export function CategoriesHeading({ action }: { action?: ReactNode }) {
  return (
    <div className={styles.heading}>
      <PageHeader title="Categorias" action={action} />
      <p className={styles.lede}>
        A ordem desta lista é a ordem do menu da loja.
      </p>
    </div>
  );
}

const COLUMNS: ListColumn[] = [
  { key: 'products', label: 'Produtos', width: '140px' },
  { key: 'state', label: 'Situação', width: '110px' },
];

const childText = (count: number) =>
  count === 1 ? '1 subcategoria' : `${count} subcategorias`;

/**
 * Categories as a tree in shop order. Each sibling group reorders by drag
 * handle, keyboard or menu; every move saves at once. Editing needs
 * catalog.edit.
 */
export function CategoriesList({
  categories,
  canEdit,
}: {
  categories: CategoryItem[];
  canEdit: boolean;
}) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<CategoryItem | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  // The order shown while a move saves; new server props replace it.
  const [local, setLocal] = useState<{
    source: CategoryItem[];
    list: CategoryItem[];
  } | null>(null);
  const shown = local?.source === categories ? local.list : categories;
  const listRef = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | null>(null);

  // A menu move reorders the rows; keep focus on the moved row's menu.
  useEffect(() => {
    const id = refocus.current;
    if (!id) return;
    refocus.current = null;
    const frame = requestAnimationFrame(() => {
      const trigger = listRef.current?.querySelector<HTMLElement>(
        `[data-sortable-id="${id}"] [aria-haspopup="menu"]`,
      );
      if (trigger && document.activeElement !== trigger) trigger.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [shown]);

  async function run(
    task: () => Promise<CatalogResult>,
    success: { title: string; description: string },
  ) {
    const failure = {
      variant: 'danger' as const,
      title: 'Não foi possível salvar',
    };
    try {
      const result = await task();
      if (result.ok) {
        notice({ variant: 'success', ...success });
        navigation.refresh();
      } else {
        notice({
          ...failure,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
      }
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  const group = (parentId: string | null) =>
    shown.filter((item) => item.parentId === parentId);

  async function move(id: string, position: number) {
    const item = shown.find((entry) => entry.id === id);
    if (!item || saving) return;
    setLocal({
      source: categories,
      list: reorderSiblings(shown, id, position),
    });
    setSaving(id);
    const failed = {
      variant: 'danger' as const,
      title: 'Não foi possível salvar a ordem',
      description: `${item.name} voltou para a posição anterior. Tente de novo.`,
    };
    try {
      const result = await moveCategoryAction({ id, position });
      if (result.ok) {
        notice({
          variant: 'success',
          title: 'Ordem salva',
          description: `${item.name} agora é a ${result.position}ª de ${result.total}.`,
        });
        navigation.refresh();
      } else {
        setLocal(null);
        notice(failed);
      }
    } catch {
      setLocal(null);
      notice(failed);
    } finally {
      setSaving(null);
    }
  }

  function actions(item: CategoryItem): ActionMenuItem[] {
    if (!canEdit) return [];
    const siblings = group(item.parentId);
    const index = siblings.findIndex((other) => other.id === item.id);
    const first = index === 0 || saving !== null;
    const last = index === siblings.length - 1 || saving !== null;
    const to = (position: number) => () => {
      refocus.current = item.id;
      void move(item.id, position);
    };
    return [
      {
        key: 'edit',
        label: 'Editar',
        icon: 'edit',
        onClick: () => setEditing(item),
      },
      {
        key: 'up',
        label: 'Mover para cima',
        icon: 'up',
        disabled: first,
        onClick: to(index - 1),
      },
      {
        key: 'down',
        label: 'Mover para baixo',
        icon: 'down',
        disabled: last,
        onClick: to(index + 1),
      },
      {
        key: 'start',
        label: 'Mover para o início',
        icon: 'up',
        disabled: first,
        onClick: to(0),
      },
      {
        key: 'end',
        label: 'Mover para o fim',
        icon: 'down',
        disabled: last,
        onClick: to(siblings.length - 1),
      },
      {
        key: 'delete',
        label: 'Excluir',
        icon: 'trash',
        disabled: item.productCount > 0 || item.childCount > 0,
        onClick: () => setDeleting(item),
      },
    ];
  }

  function row(item: CategoryItem, handle: ReactNode) {
    const products = productCountText(item.productCount);
    const children = group(item.id).length;
    const state = item.isActive ? 'Ativa' : 'Inativa';
    return (
      <ListRow
        title={item.name}
        nested={item.parentId !== null}
        leading={handle}
        tag={item.isActive ? undefined : 'Inativa'}
        meta={children ? `${childText(children)} · ${products}` : products}
        facts={[
          { key: 'products', value: products },
          { key: 'state', value: <StatusText state={state} /> },
        ]}
        actions={actions(item)}
        busy={saving === item.id}
      />
    );
  }

  const onMove = canEdit
    ? (id: string, position: number) => void move(id, position)
    : undefined;
  const create = canEdit ? (
    <Button
      type="button"
      leadingIcon={<Icon name="category" />}
      onClick={() => setEditing('new')}
    >
      Nova categoria
    </Button>
  ) : undefined;

  return (
    <>
      <CategoriesHeading action={create} />
      {categories.length === 0 ? (
        <EmptyState description="Categorias organizam o menu da loja." />
      ) : (
        <>
          <div className={styles.list} ref={listRef}>
            <ListFrame
              heading="Categoria"
              columns={COLUMNS}
              leading={canEdit}
              actions={canEdit}
            >
              <SortableList
                id="categories"
                label="Categorias principais"
                items={group(null)}
                itemName={(item) => item.name}
                onMove={onMove}
                busy={saving !== null}
                renderItem={(root, handle) => (
                  <>
                    {row(root, handle)}
                    {group(root.id).length ? (
                      <SortableList
                        id={`categories-${root.id}`}
                        label={`Subcategorias de ${root.name}`}
                        items={group(root.id)}
                        itemName={(item) => item.name}
                        onMove={onMove}
                        busy={saving !== null}
                        renderItem={row}
                      />
                    ) : null}
                  </>
                )}
              />
            </ListFrame>
          </div>
        </>
      )}
      {editing ? (
        <CategoryDialog
          category={editing === 'new' ? null : editing}
          roots={categories.filter(
            (item) =>
              item.parentId === null &&
              (editing === 'new' || item.id !== editing.id),
          )}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            notice({
              variant: 'success',
              title: 'Categoria salva',
              description: `A categoria ${saved.name} foi salva.`,
            });
            navigation.refresh();
          }}
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          intent="delete"
          label="Excluir categoria"
          title="Excluir categoria"
          description={`A categoria ${deleting.name} é apagada. Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir categoria"
          fields={{ id: deleting.id }}
          action={async () => {
            const target = deleting;
            setDeleting(null);
            await run(() => deleteCategoryAction(target.id), {
              title: 'Categoria excluída',
              description: `A categoria ${target.name} foi apagada.`,
            });
          }}
        />
      ) : null}
    </>
  );
}
