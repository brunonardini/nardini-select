'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { Checkbox } from '@/components/checkbox/checkbox';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { Icon } from '@/components/icon/icon';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import type { CategoryItem } from '@/lib/catalog/io/categories';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { CATEGORY_NAME_MAX, productCountText } from '@/lib/catalog/logic/rules';

import {
  deleteCategoryAction,
  moveCategoryAction,
  saveCategoryAction,
} from './actions';

const NONE = 'nenhuma';
const FAILURE = 'Tente novamente.';

type Editing = CategoryItem | 'new' | null;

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
  ): Promise<CatalogResult | null> {
    try {
      const result = await task();
      if (result.ok) {
        notice({ variant: 'success', ...success });
        router.refresh();
      } else if (result.errors.form) {
        notice({
          variant: 'danger',
          title: 'Não foi possível salvar',
          description: result.errors.form,
        });
      }
      return result;
    } catch {
      notice({
        variant: 'danger',
        title: 'Não foi possível salvar',
        description: FAILURE,
      });
      return null;
    }
  }

  const siblings = (item: CategoryItem) =>
    categories.filter((other) => other.parentId === item.parentId);

  return (
    <>
      {canEdit ? (
        <div>
          <Button
            type="button"
            leadingIcon={<Icon name="plus" />}
            onClick={() => setEditing('new')}
          >
            Nova categoria
          </Button>
        </div>
      ) : null}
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
                          onClick: () =>
                            void run(
                              () =>
                                moveCategoryAction({
                                  id: item.id,
                                  direction: 'up',
                                }),
                              {
                                title: 'Ordem alterada',
                                description: `${item.name} subiu uma posição.`,
                              },
                            ),
                        },
                        {
                          key: 'down',
                          label: 'Mover para baixo',
                          icon: 'down',
                          disabled: index === group.length - 1,
                          onClick: () =>
                            void run(
                              () =>
                                moveCategoryAction({
                                  id: item.id,
                                  direction: 'down',
                                }),
                              {
                                title: 'Ordem alterada',
                                description: `${item.name} desceu uma posição.`,
                              },
                            ),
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
          onSave={async (input) => {
            const result = await run(() => saveCategoryAction(input), {
              title: 'Categoria salva',
              description: `A categoria ${input.name.trim()} foi salva.`,
            });
            if (result?.ok) setEditing(null);
            return result;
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
            await run(() => deleteCategoryAction(deleting.id), {
              title: 'Categoria excluída',
              description: `A categoria ${deleting.name} foi apagada.`,
            });
            setDeleting(null);
          }}
        />
      ) : null}
    </>
  );
}

function CategoryDialog({
  category,
  roots,
  onClose,
  onSave,
}: {
  category: CategoryItem | null;
  roots: CategoryItem[];
  onClose: () => void;
  onSave: (input: {
    id: string | null;
    name: string;
    parentId: string | null;
    isActive: boolean;
  }) => Promise<CatalogResult | null>;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [isActive, setIsActive] = useState(category?.isActive ?? true);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parent = String(data.get('parentId') ?? NONE);
    setPending(true);
    const result = await onSave({
      id: category?.id ?? null,
      name: String(data.get('name') ?? ''),
      parentId: parent === NONE ? null : parent,
      isActive,
    });
    setPending(false);
    if (result && !result.ok) setErrors(result.errors);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={category ? 'Editar categoria' : 'Nova categoria'}
      title={category ? 'Editar categoria' : 'Nova categoria'}
    >
      <form className="dialog-form" onSubmit={submit} noValidate>
        <fieldset disabled={pending} className="form-fieldset dialog-fields">
          <TextField
            label="Nome"
            name="name"
            defaultValue={category?.name ?? ''}
            maxLength={CATEGORY_NAME_MAX}
            autoComplete="off"
            required
            error={errors.name}
          />
          <SelectField
            label="Categoria principal"
            name="parentId"
            defaultValue={category?.parentId ?? NONE}
            options={[
              { value: NONE, label: 'Nenhuma (categoria principal)' },
              ...roots.map((item) => ({ value: item.id, label: item.name })),
            ]}
            error={errors.parentId}
          />
          <Checkbox
            label="Ativa"
            checked={isActive}
            onCheckedChange={(checked) => setIsActive(checked)}
          />
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar categoria
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
