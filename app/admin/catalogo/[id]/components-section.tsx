'use client';

import { useState } from 'react';

import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormSection } from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { ListFrame, ListRow } from '@/components/list-row/list-row';
import { useNotice } from '@/components/toast/toast';
import type { ComponentChoice, ComponentRow } from '@/lib/catalog/io/kits';
import { KIT_COMPONENT_LIMIT, unitCountText } from '@/lib/catalog/logic/kits';

import { removeComponentAction } from '../actions';
import { ComponentDialog } from './component-dialog';

/** What a kit is made of. Each save has its own action. */
export function ComponentsSection({
  productId,
  version,
  unsaved,
  components,
  choices,
  canEdit,
  onSaved,
}: {
  productId: string;
  version: number;
  /** The type changed to kit and the product was not saved yet. */
  unsaved: boolean;
  components: ComponentRow[];
  choices: ComponentChoice[];
  canEdit: boolean;
  onSaved: (version: number) => void;
}) {
  const notice = useNotice();
  const [editing, setEditing] = useState<{
    component: ComponentRow | null;
  } | null>(null);
  const [removing, setRemoving] = useState<ComponentRow | null>(null);
  const free = choices.filter(
    (choice) => !components.some((row) => row.variantId === choice.id),
  );
  const editable = canEdit && !unsaved;

  async function remove(component: ComponentRow) {
    const failure = {
      variant: 'danger' as const,
      title: 'Não foi possível remover',
    };
    try {
      const result = await removeComponentAction({
        productId,
        version,
        variantId: component.variantId,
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
        title: 'Componente removido',
        description: `${component.title} saiu do kit.`,
      });
      onSaved(result.version);
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  return (
    <div className="catalog-variants">
      <FormSection
        title="Componentes"
        description={`Os produtos que vão no kit, até ${KIT_COMPONENT_LIMIT}. O preço do kit fica na variante dele, não é a soma dos componentes. Cada componente é salvo pelo próprio botão, sem o Salvar alterações do produto.`}
      >
        {unsaved && canEdit ? (
          <p className="text-field-description">
            Salve a mudança de tipo antes de escolher os componentes.
          </p>
        ) : null}
        {components.length === 0 ? (
          <p>Nenhum componente no kit.</p>
        ) : (
          <ListFrame heading="Componente" actions={editable}>
            <ul className="catalog-components" aria-label="Componentes do kit">
              {components.map((component) => (
                <li key={component.variantId}>
                  <ListRow
                    title={component.title}
                    tag={component.available ? undefined : 'Fora da loja'}
                    meta={`${unitCountText(component.quantity)} · ${component.sku ?? 'Sem SKU'}`}
                    actions={
                      editable
                        ? [
                            {
                              key: 'edit',
                              label: 'Editar',
                              icon: 'edit',
                              onClick: () => setEditing({ component }),
                            },
                            {
                              key: 'remove',
                              label: 'Remover',
                              icon: 'trash',
                              onClick: () => setRemoving(component),
                            },
                          ]
                        : []
                    }
                  />
                </li>
              ))}
            </ul>
          </ListFrame>
        )}
        {editable && free.length === 0 ? (
          <p className="text-field-description">
            {choices.length === 0
              ? 'Nenhum produto ativo para pôr no kit. Ative os produtos antes.'
              : 'Todos os produtos ativos já estão no kit.'}
          </p>
        ) : null}
        {canEdit ? (
          <div>
            <Button
              type="button"
              variant="outline"
              leadingIcon={<Icon name="plus" />}
              disabled={
                unsaved ||
                free.length === 0 ||
                components.length >= KIT_COMPONENT_LIMIT
              }
              onClick={() => setEditing({ component: null })}
            >
              Adicionar componente
            </Button>
          </div>
        ) : null}
      </FormSection>
      {editing ? (
        <ComponentDialog
          productId={productId}
          version={version}
          component={editing.component}
          choices={free}
          onClose={() => setEditing(null)}
          onSaved={(next) => {
            setEditing(null);
            notice({
              variant: 'success',
              title: 'Componente salvo',
              description: 'Os componentes do kit foram atualizados.',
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
          label="Remover componente"
          title="Remover componente"
          description={`${removing.title} sai do kit. O produto continua no catálogo.`}
          confirmLabel="Remover componente"
          fields={{ id: removing.variantId }}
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
