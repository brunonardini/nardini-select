'use client';

import { useRef, useState } from 'react';

import { confirmationMatches } from '@/lib/users/logic/rules';

import { Button } from '../button/button';
import { Icon } from '../icon/icon';
import { TextField } from '../text-field/text-field';

import { Dialog, DialogClose } from '../dialog/dialog';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

type Props = {
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  /** When set, the confirm button stays disabled until the field matches, ignoring case. */
  expectedText?: string;
  fields: Record<string, string>;
  action: (formData: FormData) => void | Promise<void>;
  intent?: 'delete';
  variant?: 'primary' | 'secondary' | 'outline';
  /** Controlled visibility. When set, the dialog renders no trigger button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Confirmation dialog. A typed phrase is required only for irreversible erasure. */
export function ConfirmDialog({
  label,
  title,
  description,
  confirmLabel,
  expectedText,
  fields,
  action,
  intent,
  variant = 'outline',
  open,
  onOpenChange,
}: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const deleting = intent === 'delete';
  const [typed, setTyped] = useState('');
  const ready = !expectedText || confirmationMatches(typed, expectedText);

  return (
    <Dialog
      label={label}
      title={title}
      description={description}
      variant={variant}
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        deleting ? (
          <Button
            variant="danger"
            emphasis="subdued"
            leadingIcon={<Icon name="trash" />}
          >
            {label}
          </Button>
        ) : undefined
      }
      closeLabel="Fechar confirmação"
      initialFocus={deleting ? cancelRef : undefined}
      onClose={deleting ? () => setTyped('') : undefined}
    >
      <form
        className="dialog-form"
        action={action}
        onKeyDown={enterToNextField}
      >
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {expectedText ? (
          <TextField
            label={`Digite “${expectedText}” para confirmar`}
            name="confirmacao"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
          />
        ) : null}
        <div className="dialog-actions">
          <DialogClose compact={deleting} ref={cancelRef}>
            Cancelar
          </DialogClose>
          <Button
            type="submit"
            {...(deleting ? { variant: 'danger' } : { variant: 'primary' })}
            disabled={!ready}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
