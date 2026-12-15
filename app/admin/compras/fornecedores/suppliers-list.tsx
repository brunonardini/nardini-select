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
import { formatCnpj } from '@/lib/documents/logic/cnpj';
import type { SupplierItem } from '@/lib/purchasing/io/suppliers';
import { purchaseCountText } from '@/lib/purchasing/logic/supplier-input';

import { deleteSupplierAction } from './actions';
import { SupplierDialog } from './supplier-dialog';

type Editing = SupplierItem | 'new' | null;

/** Supplier cards. One with purchases cannot be deleted. */
export function SuppliersList({
  suppliers,
  canEdit,
}: {
  suppliers: SupplierItem[];
  canEdit: boolean;
}) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<SupplierItem | null>(null);

  async function remove(supplier: SupplierItem) {
    const failure = {
      variant: 'danger' as const,
      title: 'Não foi possível excluir',
    };
    try {
      const result = await deleteSupplierAction(supplier.id);
      if (!result.ok) {
        notice({
          ...failure,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
        return;
      }
      notice({
        variant: 'success',
        title: 'Fornecedor excluído',
        description: `O fornecedor ${supplier.name} foi apagado.`,
      });
      navigation.refresh();
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  return (
    <>
      <PageHeader
        title="Fornecedores"
        action={
          canEdit ? (
            <Button
              type="button"
              leadingIcon={<Icon name="supplier" />}
              onClick={() => setEditing('new')}
            >
              Novo fornecedor
            </Button>
          ) : undefined
        }
      />
      {suppliers.length === 0 ? (
        <EmptyState description="Os fornecedores cadastrados vão aparecer aqui." />
      ) : (
        <CardGrid>
          <CardGridList>
            {suppliers.map((supplier) => (
              <Card
                key={supplier.id}
                title={supplier.name}
                description={
                  supplier.cnpj
                    ? `CNPJ ${formatCnpj(supplier.cnpj)}`
                    : 'Sem CNPJ'
                }
                facts={[
                  {
                    key: 'purchases',
                    label: 'Compras',
                    value: purchaseCountText(supplier.purchaseCount),
                  },
                ]}
                actions={
                  canEdit
                    ? [
                        {
                          key: 'edit',
                          label: 'Editar',
                          icon: 'edit',
                          onClick: () => setEditing(supplier),
                        },
                        {
                          key: 'delete',
                          label: 'Excluir',
                          icon: 'trash',
                          disabled: supplier.purchaseCount > 0,
                          onClick: () => setDeleting(supplier),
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
        <SupplierDialog
          supplier={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            notice({
              variant: 'success',
              title: 'Fornecedor salvo',
              description: `O fornecedor ${saved.name} foi salvo.`,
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
          label="Excluir fornecedor"
          title="Excluir fornecedor"
          description={`O fornecedor ${deleting.name} é apagado. Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir fornecedor"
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
