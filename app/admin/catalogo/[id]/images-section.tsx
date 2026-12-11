'use client';

import { useState } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormSection } from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { useNotice } from '@/components/toast/toast';
import type { ImageRow } from '@/lib/catalog/io/images';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { IMAGE_LIMIT, type ImageMove } from '@/lib/catalog/logic/images';

import { moveImageAction, removeImageAction } from '../actions';
import { CatalogImage } from '../catalog-image';
import { ImageDialog } from './image-dialog';

type Editing = { image: ImageRow | null };

/** Product photos as cards. Each change has its own save and bumps the version. */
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
  const [removing, setRemoving] = useState<{
    image: ImageRow;
    label: string;
  } | null>(null);

  async function run(
    action: () => Promise<CatalogResult<{ version: number }>>,
    success: { title: string; description: string },
    failureTitle: string,
  ) {
    try {
      const result = await action();
      if (!result.ok) {
        notice({
          variant: 'danger',
          title: failureTitle,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
        return;
      }
      notice({ variant: 'success', ...success });
      onSaved(result.version);
    } catch {
      notice({
        variant: 'danger',
        title: failureTitle,
        description: 'Tente novamente.',
      });
    }
  }

  function move(image: ImageRow, label: string, to: ImageMove) {
    void run(
      () =>
        moveImageAction({ productId, version, imageId: image.id, move: to }),
      {
        title: 'Ordem salva',
        description:
          to === 'first'
            ? `${label} agora é a imagem principal.`
            : `${label} mudou de lugar.`,
      },
      'Não foi possível mover',
    );
  }

  const variantTitle = (id: string | null) =>
    variants.find((variant) => variant.id === id)?.title ??
    'Todas as variantes';

  return (
    <div className="catalog-variants">
      <FormSection
        title="Imagens"
        description={`Até ${IMAGE_LIMIT} fotos. A primeira é a imagem principal. Cada foto é salva pelo próprio botão, sem o Salvar alterações do produto.`}
      >
        {images.length === 0 ? (
          <p>Nenhuma imagem cadastrada.</p>
        ) : (
          <CardGrid>
            <CardGridList>
              {images.map((image, index) => {
                const label = `Imagem ${index + 1}`;
                return (
                  <Card
                    key={image.id}
                    title={index === 0 ? `${label} (principal)` : label}
                    leading={
                      <CatalogImage
                        className="catalog-image-thumb"
                        blobKey={image.blobKey}
                        alt={image.altText}
                        width={image.width}
                        height={image.height}
                        sizes="96px"
                      />
                    }
                    description={image.altText}
                    facts={[
                      {
                        key: 'variant',
                        label: 'Variante',
                        value: variantTitle(image.variantId),
                      },
                    ]}
                    actions={
                      canEdit
                        ? [
                            {
                              key: 'edit',
                              label: 'Editar',
                              icon: 'edit',
                              onClick: () => setEditing({ image }),
                            },
                            ...(index > 0
                              ? [
                                  {
                                    key: 'first',
                                    label: 'Tornar principal',
                                    icon: 'image' as const,
                                    onClick: () => move(image, label, 'first'),
                                  },
                                  {
                                    key: 'up',
                                    label: 'Mover para cima',
                                    icon: 'up' as const,
                                    onClick: () => move(image, label, 'up'),
                                  },
                                ]
                              : []),
                            ...(index < images.length - 1
                              ? [
                                  {
                                    key: 'down',
                                    label: 'Mover para baixo',
                                    icon: 'down' as const,
                                    onClick: () => move(image, label, 'down'),
                                  },
                                ]
                              : []),
                            {
                              key: 'remove',
                              label: 'Remover',
                              icon: 'trash',
                              onClick: () => setRemoving({ image, label }),
                            },
                          ]
                        : []
                    }
                  />
                );
              })}
            </CardGridList>
          </CardGrid>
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
          description={`${removing.label} sai do produto. Esta ação não pode ser desfeita.`}
          confirmLabel="Remover imagem"
          fields={{ id: removing.image.id }}
          action={async () => {
            const target = removing;
            setRemoving(null);
            await run(
              () =>
                removeImageAction({
                  productId,
                  version,
                  imageId: target.image.id,
                }),
              {
                title: 'Imagem removida',
                description: `${target.label} saiu do produto.`,
              },
              'Não foi possível remover',
            );
          }}
        />
      ) : null}
    </div>
  );
}
