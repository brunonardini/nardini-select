'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { EmptyState } from '@/components/empty-state/empty-state';
import { Icon } from '@/components/icon/icon';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import type { BrandItem } from '@/lib/catalog/io/brands';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { BRAND_NAME_MAX, productCountText } from '@/lib/catalog/logic/rules';

import { deleteBrandAction, saveBrandAction } from './actions';

type Editing = BrandItem | 'new' | null;

export function BrandsList({
  brands,
  canEdit,
}: {
  brands: BrandItem[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const notice = useNotice();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<BrandItem | null>(null);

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
        description: 'Tente novamente.',
      });
      return null;
    }
  }

  return (
    <>
      {canEdit ? (
        <div>
          <Button
            type="button"
            leadingIcon={<Icon name="plus" />}
            onClick={() => setEditing('new')}
          >
            Nova marca
          </Button>
        </div>
      ) : null}
      {brands.length === 0 ? (
        <EmptyState title="Nenhuma marca cadastrada" />
      ) : (
        <CardGrid>
          <CardGridList>
            {brands.map((brand) => (
              <Card
                key={brand.id}
                title={brand.name}
                facts={[
                  {
                    key: 'products',
                    label: 'Produtos',
                    value: productCountText(brand.productCount),
                  },
                ]}
                actions={
                  canEdit
                    ? [
                        {
                          key: 'edit',
                          label: 'Renomear',
                          icon: 'edit',
                          onClick: () => setEditing(brand),
                        },
                        {
                          key: 'delete',
                          label: 'Excluir',
                          icon: 'trash',
                          disabled: brand.productCount > 0,
                          onClick: () => setDeleting(brand),
                        },
                      ]
                    : []
                }
              />
            ))}
          </CardGridList>
        </CardGrid>
      )}
      {editing ? (
        <BrandDialog
          brand={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            const result = await run(() => saveBrandAction(input), {
              title: 'Marca salva',
              description: `A marca ${input.name.trim()} foi salva.`,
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
          label="Excluir marca"
          title="Excluir marca"
          description={`A marca ${deleting.name} é apagada. Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir marca"
          fields={{ id: deleting.id }}
          action={async () => {
            await run(() => deleteBrandAction(deleting.id), {
              title: 'Marca excluída',
              description: `A marca ${deleting.name} foi apagada.`,
            });
            setDeleting(null);
          }}
        />
      ) : null}
    </>
  );
}

function BrandDialog({
  brand,
  onClose,
  onSave,
}: {
  brand: BrandItem | null;
  onClose: () => void;
  onSave: (input: {
    id: string | null;
    name: string;
  }) => Promise<CatalogResult | null>;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    const result = await onSave({
      id: brand?.id ?? null,
      name: String(data.get('name') ?? ''),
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
      label={brand ? 'Renomear marca' : 'Nova marca'}
      title={brand ? 'Renomear marca' : 'Nova marca'}
    >
      <form className="dialog-form" onSubmit={submit} noValidate>
        <fieldset disabled={pending} className="form-fieldset dialog-fields">
          <TextField
            label="Nome"
            name="name"
            defaultValue={brand?.name ?? ''}
            maxLength={BRAND_NAME_MAX}
            autoComplete="off"
            required
            error={errors.name}
          />
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar marca
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
