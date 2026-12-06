'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { useNotice } from '@/components/toast/toast';
import type { CategoryItem } from '@/lib/catalog/io/categories';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { productCountText } from '@/lib/catalog/logic/rules';

import { deleteCategoryAction, moveCategoryAction } from './actions';
import { CategoryDialog } from './category-dialog';

type Editing = CategoryItem | 'new' | null;

/** Category cards in shop order. Editing needs catalog.edit. */
export function CategoriesList({
  categories,
  canEdit,
}: {
  categories: CategoryItem[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const notice = useNotice();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<CategoryItem | null>(null);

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
        router.refresh();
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

  const siblings = (item: CategoryItem) =>
    categories.filter((other) => other.parentId === item.parentId);
  const move = (item: CategoryItem, direction: 'up' | 'down') =>
    void run(() => moveCategoryAction({ id: item.id, direction }), {
      title: 'Ordem alterada',
      description: `${item.name} ${direction === 'up' ? 'subiu' : 'desceu'} uma posição.`,
    });

  return (
    <>
      <PageHeader
        title="Categorias"
        action={
          canEdit ? (
            <Button
              type="button"
              leadingIcon={<Icon name="category" />}
              onClick={() => setEditing('new')}
            >
              Nova categoria
            </Button>
          ) : undefined
        }
      />
      <CardGrid>
        <CardGridList>
          {categories.map((item) => {
            const group = siblings(item);
            const index = group.findIndex((other) => other.id === item.id);
            return (
              <Card
                key={item.id}
                title={item.parentId ? `— ${item.name}` : item.name}
                description={item.isActive ? undefined : 'Inativa'}
                facts={[
                  {
                    key: 'products',
                    label: 'Produtos',
                    value: productCountText(item.productCount),
                  },
                ]}
                actions={
                  canEdit
                    ? [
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
                          disabled: index === 0,
                          onClick: () => move(item, 'up'),
                        },
                        {
                          key: 'down',
                          label: 'Mover para baixo',
                          icon: 'down',
                          disabled: index === group.length - 1,
                          onClick: () => move(item, 'down'),
                        },
                        {
                          key: 'delete',
                          label: 'Excluir',
                          icon: 'trash',
                          disabled:
                            item.productCount > 0 || item.childCount > 0,
                          onClick: () => setDeleting(item),
                        },
                      ]
                    : []
                }
              />
            );
          })}
        </CardGridList>
      </CardGrid>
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
            router.refresh();
          }}
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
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
