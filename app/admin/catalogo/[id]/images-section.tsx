'use client';

import { useState } from 'react';

import type { ActionMenuItem } from '@/components/action-menu/action-menu';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormSection } from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { ListFrame, ListRow } from '@/components/list-row/list-row';
import { SortableList } from '@/components/sortable-list/sortable-list';
import { useNotice } from '@/components/toast/toast';
import type { ImageRow } from '@/lib/catalog/io/images';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { IMAGE_LIMIT, moveImage } from '@/lib/catalog/logic/images';

import { moveImageAction, removeImageAction } from '../actions';
import { CatalogImage } from '../catalog-image';
import { ImageDialog } from './image-dialog';

type Editing = { image: ImageRow | null };

/**
 * Product photos in order, the main one first. Rows move by drag handle,
 * keyboard or menu; each change has its own save and bumps the version.
 */
export function ImagesSection({
  productId,
  version,
  images,
  variants,
  canEdit,
  onSaved,
}: {
  productId: string;
  version: number;
  images: ImageRow[];
  variants: { id: string; title: string }[];
  canEdit: boolean;
  onSaved: (version: number) => void;
}) {
  const notice = useNotice();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<ImageRow | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  // The order shown while a move saves; dropped when new props arrive.
  const [local, setLocal] = useState<{
    source: ImageRow[];
    list: ImageRow[];
  } | null>(null);
  const shown = local && local.source === images ? local.list : images;

  async function run(
    action: () => Promise<CatalogResult<{ version: number }>>,
    success: { title: string; description: string },
    failureTitle: string,
  ): Promise<boolean> {
    try {
      const result = await action();
      if (!result.ok) {
        notice({
          variant: 'danger',
          title: failureTitle,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
        return false;
      }
      notice({ variant: 'success', ...success });
      onSaved(result.version);
      return true;
    } catch {
      notice({
        variant: 'danger',
        title: failureTitle,
        description: 'Tente novamente.',
      });
      return false;
    }
  }

  async function move(id: string, position: number) {
    const image = shown.find((item) => item.id === id);
    const order = moveImage(
      shown.map((item) => item.id),
      id,
      position,
    );
    if (!image || !order || saving) return;
    setLocal({
      source: images,
      list: order.map((key) => shown.find((item) => item.id === key)!),
    });
    setSaving(id);
    const saved = await run(
      () => moveImageAction({ productId, version, imageId: id, position }),
      {
        title: 'Ordem salva',
        description:
          position === 0
            ? `${image.altText} agora é a imagem principal.`
            : `${image.altText} agora é a ${position + 1}ª de ${shown.length}.`,
      },
      'Não foi possível salvar a ordem',
    );
    if (!saved) setLocal(null);
    setSaving(null);
  }

  const variantTitle = (id: string | null) =>
    variants.find((variant) => variant.id === id)?.title ??
    'Todas as variantes';

  function actions(image: ImageRow, index: number): ActionMenuItem[] {
    if (!canEdit) return [];
    const first = index === 0 || saving !== null;
    const last = index === shown.length - 1 || saving !== null;
    const to = (position: number) => () => void move(image.id, position);
    return [
      {
        key: 'edit',
        label: 'Editar',
        icon: 'edit',
        onClick: () => setEditing({ image }),
      },
      {
        key: 'main',
        label: 'Tornar principal',
        icon: 'image',
        disabled: first,
        onClick: to(0),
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
        key: 'remove',
        label: 'Remover',
        icon: 'trash',
        onClick: () => setRemoving(image),
      },
    ];
  }

  return (
    <div className="catalog-variants">
      <FormSection
        title="Imagens"
        description={`Até ${IMAGE_LIMIT} fotos. A primeira é a imagem principal; arraste pela alça ou use o menu para mudar a ordem. Cada foto é salva pelo próprio botão, sem o Salvar alterações do produto.`}
      >
        {shown.length === 0 ? (
          <p>Nenhuma imagem cadastrada.</p>
        ) : (
          <ListFrame heading="Imagem" leading={canEdit} actions={canEdit}>
            <SortableList
              id="product-images"
              label="Imagens do produto"
              items={shown}
              itemName={(image) => image.altText}
              onMove={
                canEdit ? (id, position) => void move(id, position) : undefined
              }
              busy={saving !== null}
              renderItem={(image, handle) => {
                const index = shown.indexOf(image);
                return (
                  <ListRow
                    title={image.altText}
                    leading={handle}
                    media={
                      <CatalogImage
                        className="catalog-image-thumb"
                        blobKey={image.blobKey}
                        alt=""
                        width={image.width}
                        height={image.height}
                        sizes="56px"
                      />
                    }
                    tag={index === 0 ? 'Principal' : undefined}
                    tagTone="strong"
                    meta={variantTitle(image.variantId)}
                    actions={actions(image, index)}
                    busy={saving === image.id}
                  />
                );
              }}
            />
          </ListFrame>
        )}
        {canEdit ? (
          <div>
            <Button
              type="button"
              variant="outline"
              leadingIcon={<Icon name="plus" />}
              disabled={images.length >= IMAGE_LIMIT}
              onClick={() => setEditing({ image: null })}
            >
              Adicionar imagem
            </Button>
          </div>
        ) : null}
      </FormSection>
      {editing ? (
        <ImageDialog
          productId={productId}
          version={version}
          image={editing.image}
          variants={variants}
          onClose={() => setEditing(null)}
          onSaved={(next) => {
            const added = editing.image === null;
            setEditing(null);
            notice({
              variant: 'success',
              title: added ? 'Imagem adicionada' : 'Imagem salva',
              description: added
                ? 'A foto foi enviada e já aparece no produto.'
                : 'As alterações da imagem foram salvas.',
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
          label="Remover imagem"
          title="Remover imagem"
          description={`“${removing.altText}” sai do produto. Esta ação não pode ser desfeita.`}
          confirmLabel="Remover imagem"
          fields={{ id: removing.id }}
          action={async () => {
            const target = removing;
            setRemoving(null);
            await run(
              () =>
                removeImageAction({
                  productId,
                  version,
                  imageId: target.id,
                }),
              {
                title: 'Imagem removida',
                description: `“${target.altText}” saiu do produto.`,
              },
              'Não foi possível remover',
            );
          }}
        />
      ) : null}
    </div>
  );
}
