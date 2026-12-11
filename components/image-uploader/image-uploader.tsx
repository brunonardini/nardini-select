'use client';

import { Field } from '@base-ui/react/field';
import { Progress } from '@base-ui/react/progress';
import Image from 'next/image';
import { useEffect, useMemo, type ReactNode } from 'react';

import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { FieldMessages } from '@/components/text-field/field-messages';

export type UploadStatus = 'idle' | 'preparing' | 'uploading' | 'error';

type Props = {
  label: string;
  /** Lets the summary of form errors link to the input. */
  id?: string;
  /** Native `accept` list, such as `image/jpeg,image/png`. */
  accept: string;
  /** The picked file; the caller owns it, so it can prepare and send it. */
  file: File | null;
  onFileChange: (file: File | null) => void;
  /** The stored photo, previewed until a new file is picked. */
  current?: ReactNode;
  status?: UploadStatus;
  /** Percent sent while uploading; `null` shows an indeterminate bar. */
  progress?: number | null;
  description?: string;
  error?: string;
  /** Offered with the error, to send the same file again. */
  onRetry?: () => void;
  disabled?: boolean;
  /** Why the field is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
};

const PROGRESS_LABEL: Record<'preparing' | 'uploading', string> = {
  preparing: 'Preparando a foto…',
  uploading: 'Enviando a foto…',
};

/** A preview URL for the picked file, revoked when the file changes. */
function usePreview(file: File | null): string | null {
  const url = useMemo(
    () =>
      file && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : null,
    [file],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}

/**
 * A native file input for one photo, with a preview, a progress bar while
 * the caller prepares or sends the file, and the error with a retry. The
 * caller does the work; this field shows where it stands.
 */
export function ImageUploader({
  label,
  id,
  accept,
  file,
  onFileChange,
  current,
  status = 'idle',
  progress = null,
  description,
  error,
  onRetry,
  disabled = false,
  disabledReason,
}: Props) {
  const preview = usePreview(file);
  const busy = status === 'preparing' || status === 'uploading';

  return (
    <Field.Root
      className="text-field image-uploader"
      invalid={Boolean(error)}
      disabled={disabled || busy}
    >
      <Field.Label className="text-field-label">{label}</Field.Label>
      <div className="image-uploader-row">
        <div className="image-uploader-preview" aria-hidden="true">
          {preview ? (
            <Image src={preview} alt="" fill unoptimized sizes="96px" />
          ) : (
            (current ?? <Icon name="image" />)
          )}
        </div>
        <Field.Control
          id={id}
          className="image-uploader-input"
          type="file"
          accept={accept}
          aria-invalid={error ? true : undefined}
          onChange={(event) =>
            onFileChange(event.currentTarget.files?.[0] ?? null)
          }
        />
      </div>
      {busy ? (
        <Progress.Root
          className="image-uploader-progress"
          value={status === 'preparing' ? null : progress}
          locale="pt-BR"
        >
          <Progress.Label className="text-field-description">
            {PROGRESS_LABEL[status]}
          </Progress.Label>
          <Progress.Value className="text-field-description" />
          <Progress.Track className="image-uploader-track">
            <Progress.Indicator className="image-uploader-indicator" />
          </Progress.Track>
        </Progress.Root>
      ) : null}
      <FieldMessages
        description={description}
        disabledReason={disabled ? disabledReason : undefined}
        error={error}
      />
      {status === 'error' && onRetry && file ? (
        <div>
          <Button
            type="button"
            variant="secondary"
            size="compact"
            onClick={onRetry}
          >
            Tentar novamente
          </Button>
        </div>
      ) : null}
    </Field.Root>
  );
}
