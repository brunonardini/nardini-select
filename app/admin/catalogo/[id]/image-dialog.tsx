'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { enterToNextField } from '@/components/form-actions/enter-to-next';
import { FormField, FormGrid } from '@/components/form-grid/form-grid';
import {
  ImageUploader,
  type UploadStatus,
} from '@/components/image-uploader/image-uploader';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import type { ImageRow } from '@/lib/catalog/io/images';
import { resizeImage } from '@/lib/catalog/io/resize-image';
import {
  ACCEPTED_IMAGE_TYPES,
  ALT_MAX,
  imageTypeAccepted,
  planUpload,
  TYPE_MESSAGE,
} from '@/lib/catalog/logic/images';

import { updateImageAction } from '../actions';
import { CatalogImage } from '../catalog-image';
import { uploadImage } from './upload-image';

const ALL = 'todas';
const ACCEPT = ACCEPTED_IMAGE_TYPES.join(',');
const RETRY = 'Não foi possível enviar a foto. Tente novamente.';

/** Adds a photo, or edits the alt text, variant and file of one. */
export function ImageDialog({
  productId,
  version,
  image,
  variants,
  onClose,
  onSaved,
}: {
  productId: string;
  version: number;
  /** The photo being edited; null adds a new one. */
  image: ImageRow | null;
  variants: { id: string; title: string }[];
  onClose: () => void;
  onSaved: (version: number) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState(image?.altText ?? '');
  const [variantId, setVariantId] = useState(image?.variantId ?? '');
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [progress, setProgress] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pending = status === 'preparing' || status === 'uploading';
  const title = image ? 'Editar imagem' : 'Adicionar imagem';

  async function send(picked: File) {
    if (!imageTypeAccepted(picked.type)) {
      setStatus('idle');
      setErrors({ file: TYPE_MESSAGE });
      return;
    }
    setStatus('preparing');
    setProgress(null);
    let resized: Blob;
    try {
      resized = await resizeImage(picked);
    } catch {
      setStatus('idle');
      setErrors({
        file: 'Não foi possível ler a foto. Escolha outro arquivo.',
      });
      return;
    }
    const plan = planUpload({ type: picked.type, size: resized.size });
    if (!plan.ok) {
      setStatus('idle');
      setErrors({ file: plan.message });
      return;
    }
    setStatus('uploading');
    setProgress(0);
    try {
      const result = await uploadImage({
        productId,
        imageId: image?.id ?? null,
        version,
        file: resized,
        altText,
        variantId,
        onProgress: setProgress,
      });
      if (result.ok) {
        onSaved(result.version);
        return;
      }
      setStatus('idle');
      setErrors(result.errors);
    } catch {
      setStatus('error');
      setErrors({ file: RETRY });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    if (file) {
      await send(file);
      return;
    }
    if (!image) {
      setErrors({ file: 'Escolha uma foto.' });
      return;
    }
    setStatus('uploading');
    setProgress(null);
    try {
      const result = await updateImageAction({
        productId,
        version,
        imageId: image.id,
        altText,
        variantId,
      });
      if (result.ok) {
        onSaved(result.version);
        return;
      }
      setErrors(result.errors);
    } catch {
      setErrors({ form: 'Não foi possível salvar. Tente novamente.' });
    } finally {
      setStatus('idle');
    }
  }

  return (
    <Dialog open onOpenChange={() => onClose()} label={title} title={title}>
      <form
        className="dialog-form image-form"
        onSubmit={submit}
        noValidate
        onKeyDown={enterToNextField}
      >
        {errors.form ? (
          <Alert variant="danger" icon="error" title="Revise a imagem.">
            {errors.form}
          </Alert>
        ) : null}
        <fieldset disabled={pending} className="form-fieldset">
          <FormGrid>
            <FormField>
              <ImageUploader
                id="image-file"
                label={image ? 'Substituir foto' : 'Foto'}
                accept={ACCEPT}
                file={file}
                current={
                  image ? (
                    <CatalogImage
                      blobKey={image.blobKey}
                      alt=""
                      width={image.width}
                      height={image.height}
                      sizes="96px"
                    />
                  ) : undefined
                }
                onFileChange={(next) => {
                  setFile(next);
                  setStatus('idle');
                  setErrors((current) => {
                    const rest = { ...current };
                    delete rest.file;
                    return rest;
                  });
                }}
                status={status === 'uploading' && !file ? 'idle' : status}
                progress={progress}
                description={
                  image
                    ? 'Opcional. A nova foto ocupa o mesmo lugar.'
                    : 'JPEG, PNG, WebP ou AVIF. A foto é reduzida e perde os dados de localização.'
                }
                error={errors.file}
                onRetry={() => file && void send(file)}
              />
            </FormField>
            <FormField>
              <TextField
                id="image-altText"
                label="Texto alternativo"
                value={altText}
                onChange={(event) => setAltText(event.target.value)}
                maxLength={ALT_MAX}
                description="Descreva a foto para quem não pode vê-la, sem nomes de pessoas."
                error={errors.altText}
                disabled={pending}
                autoComplete="off"
              />
            </FormField>
            <FormField>
              <SelectField
                id="image-variantId"
                label="Variante"
                name="variantId"
                defaultValue={variantId || ALL}
                options={[
                  { value: ALL, label: 'Todas as variantes' },
                  ...variants.map((variant) => ({
                    value: variant.id,
                    label: variant.title,
                  })),
                ]}
                onValueChange={(value) =>
                  setVariantId(value === ALL ? '' : value)
                }
                error={errors.variantId}
                disabled={pending}
              />
            </FormField>
          </FormGrid>
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button
            type="submit"
            loading={pending}
            loadingLabel={file ? 'Enviando…' : 'Salvando…'}
          >
            {image ? 'Salvar imagem' : 'Enviar imagem'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
