'use client';

import { useState } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '@/components/empty-state/empty-state';
import { Icon } from '@/components/icon/icon';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { PageHeader } from '@/components/page-header/page-header';
import { useNotice } from '@/components/toast/toast';
import type { BrandItem } from '@/lib/catalog/io/brands';
import { productCountText } from '@/lib/catalog/logic/rules';

import { deleteBrandAction } from './actions';
import { BrandDialog } from './brand-dialog';

type Editing = BrandItem | 'new' | null;

/** Brand cards. Renaming refreshes the product search; edits need catalog.edit. */
export function BrandsList({
  brands,
  canEdit,
}: {
  brands: BrandItem[];
  canEdit: boolean;
}) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<BrandItem | null>(null);

  async function remove(brand: BrandItem) {
    const failure = {
      variant: 'danger' as const,
      title: 'Não foi possível excluir',
    };
    try {
      const result = await deleteBrandAction(brand.id);
      if (!result.ok) {
        notice({
          ...failure,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
        return;
      }
      notice({
        variant: 'success',
        title: 'Marca excluída',
        description: `A marca ${brand.name} foi apagada.`,
      });
      navigation.refresh();
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  return (
    <>
      <PageHeader
        title="Marcas"
        action={
          canEdit ? (
            <Button
              type="button"
              leadingIcon={<Icon name="brand" />}
              onClick={() => setEditing('new')}
            >
              Nova marca
            </Button>
          ) : undefined
        }
      />
      {brands.length === 0 ? (
        <EmptyState description="As marcas cadastradas vão aparecer aqui." />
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
          onSaved={(saved) => {
            setEditing(null);
            notice({
              variant: 'success',
              title: 'Marca salva',
              description: `A marca ${saved.name} foi salva.`,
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
          label="Excluir marca"
          title="Excluir marca"
          description={`A marca ${deleting.name} é apagada. Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir marca"
          fields={{ id: deleting.id }}
          action={async () => {
            const target = deleting;
            setDeleting(null);
            await remove(target);
          }}
        />
      ) : null}
    </>
  );
}
