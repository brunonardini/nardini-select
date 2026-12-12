'use client';

import { useState } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormSection } from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { useNotice } from '@/components/toast/toast';
import type { VariantForm, VariantRow } from '@/lib/catalog/io/variants';
import { formatPrice } from '@/lib/catalog/logic/numbers';
import { hasComponents, type ProductType } from '@/lib/catalog/logic/types';
import { variantLimit } from '@/lib/catalog/logic/variant-input';

import { removeVariantAction } from '../actions';
import { emptyVariant, VariantDialog } from './variant-dialog';

type Editing =
  | { mode: 'new' | 'duplicate'; form: VariantForm; variantId: null }
  | { mode: 'edit'; form: VariantForm; variantId: string };

/** Variants as cards. Each save has its own action and bumps the version. */
export function VariantsSection({
  productId,
  version,
  productType,
  savedType,
  options,
  optionsChanged,
  variants,
  canRemove,
  canEdit,
  onSaved,
}: {
  productId: string;
  version: number;
  productType: ProductType;
  savedType: string;
  options: { id: string; name: string }[];
  optionsChanged: boolean;
  variants: VariantRow[];
  canRemove: boolean;
  canEdit: boolean;
  onSaved: (version: number) => void;
}) {
  const notice = useNotice();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<VariantRow | null>(null);
  const limit = variantLimit(productType);
  const unsaved = optionsChanged || savedType !== productType;

  async function remove(variant: VariantRow) {
    const failure = {
      variant: 'danger' as const,
      title: 'Não foi possível excluir',
    };
    try {
      const result = await removeVariantAction({
        productId,
        version,
        variantId: variant.id,
      });
      if (!result.ok) {
        notice({
          ...failure,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
        return;
      }
      notice({
        variant: 'success',
        title: 'Variante excluída',
        description: `${variant.title} foi apagada.`,
      });
      onSaved(result.version);
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  return (
    <div className="catalog-variants">
      <FormSection
        title="Variantes"
        description={
          hasComponents(productType)
            ? 'Um kit tem uma variante só, com SKU, preço, peso e caixa de envio do conjunto. Ela é salva pelo próprio botão, sem o Salvar alterações do produto.'
            : 'Cada variante é uma unidade vendida, com SKU, código de barras, preço e medidas próprias. Ela é salva pelo próprio botão, sem o Salvar alterações do produto.'
        }
      >
        {unsaved && canEdit ? (
          <p className="text-field-description">
            Salve as alterações de tipo e opções antes de editar as variantes.
          </p>
        ) : null}
        {variants.length === 0 ? (
          <p>Nenhuma variante cadastrada.</p>
        ) : (
          <CardGrid>
            <CardGridList>
              {variants.map((variant) => (
                <Card
                  key={variant.id}
                  title={variant.title}
                  description={variant.form.isActive ? 'Ativa' : 'Inativa'}
                  facts={[
                    {
                      key: 'sku',
                      label: 'SKU',
                      value: variant.form.sku || 'Sem SKU',
                    },
                    {
                      key: 'price',
                      label: 'Preço',
                      value:
                        variant.form.priceCents === null
                          ? 'Sem preço'
                          : formatPrice(variant.form.priceCents),
                    },
                  ]}
                  actions={
                    canEdit && !unsaved
                      ? [
                          {
                            key: 'edit',
                            label: 'Editar',
                            icon: 'edit',
                            onClick: () =>
                              setEditing({
                                mode: 'edit',
                                form: variant.form,
                                variantId: variant.id,
                              }),
                          },
                          {
                            key: 'duplicate',
                            label: 'Duplicar',
                            icon: 'copy',
                            disabled: variants.length >= limit,
                            onClick: () =>
                              setEditing({
                                mode: 'duplicate',
                                form: { ...variant.form, sku: '', gtin: '' },
                                variantId: null,
                              }),
                          },
                          ...(canRemove
                            ? [
                                {
                                  key: 'remove',
                                  label: 'Excluir',
                                  icon: 'trash' as const,
                                  onClick: () => setRemoving(variant),
                                },
                              ]
                            : []),
                        ]
                      : []
                  }
                />
              ))}
            </CardGridList>
          </CardGrid>
        )}
        {canEdit ? (
          <div>
            <Button
              type="button"
              variant="outline"
              leadingIcon={<Icon name="plus" />}
              disabled={unsaved || variants.length >= limit}
              onClick={() =>
                setEditing({
                  mode: 'new',
                  form: emptyVariant(options),
                  variantId: null,
                })
              }
            >
              Nova variante
            </Button>
          </div>
        ) : null}
      </FormSection>
      {editing ? (
        <VariantDialog
          title={
            editing.mode === 'edit'
              ? 'Editar variante'
              : editing.mode === 'duplicate'
                ? 'Duplicar variante'
                : 'Nova variante'
          }
          productId={productId}
          version={version}
          variantId={editing.variantId}
          productType={productType}
          options={options}
          initial={editing.form}
          onClose={() => setEditing(null)}
          onSaved={(next) => {
            setEditing(null);
            notice({
              variant: 'success',
              title: 'Variante salva',
              description: 'As alterações da variante foram salvas.',
            });
            onSaved(next);
          }}
        />
      ) : null}
      {removing ? (
        <ConfirmDialog
          open
          onOpenChange={() => setRemoving(null)}
          intent="delete"
          label="Excluir variante"
          title="Excluir variante"
          description={`${removing.title} é apagada. Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir variante"
          fields={{ id: removing.id }}
          action={async () => {
            const target = removing;
            setRemoving(null);
            await remove(target);
          }}
        />
      ) : null}
    </div>
  );
}
