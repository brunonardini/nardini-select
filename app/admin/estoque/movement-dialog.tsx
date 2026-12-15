'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { ComboboxField } from '@/components/combobox-field/combobox-field';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { enterToNextField } from '@/components/form-actions/enter-to-next';
import { FormField, FormGrid } from '@/components/form-grid/form-grid';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { SelectField } from '@/components/select/select';
import { TextAreaField } from '@/components/text-area-field/text-area-field';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import {
  kindLabel,
  manualReasonOptions,
  type MovementKind,
} from '@/lib/inventory/logic/reasons';

import { recordMovementAction } from './actions';

type Props = {
  onClose: () => void;
} & (
  | {
      /** Opened from a variant: the product and the kind are settled. */
      variant: { id: string; title: string };
      kind: MovementKind;
      choices?: never;
    }
  | {
      variant?: never;
      kind?: never;
      /** Every stockable variant, to choose from. */
      choices: { value: string; label: string }[];
    }
);

/**
 * Records one entry or exit. Mount it only while it is open: its id is
 * made on mount, so a repeated submit counts once and the next movement
 * gets a new id.
 */
export function MovementDialog({
  onClose,
  variant,
  kind: fixed,
  choices,
}: Props) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [id] = useState(() => crypto.randomUUID());
  const [variantId, setVariantId] = useState(variant?.id ?? '');
  const [kind, setKind] = useState<MovementKind>(fixed ?? 'entry');
  const [reason, setReason] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const title = fixed
    ? `Registrar ${kindLabel(fixed).toLowerCase()}`
    : 'Novo movimento';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await recordMovementAction({
        id,
        variantId,
        kind,
        quantity,
        reason,
        note,
      });
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      notice({
        variant: 'success',
        title: `${kindLabel(kind)} registrada`,
        description: 'O saldo foi atualizado.',
      });
      onClose();
      navigation.refresh();
    } catch {
      setErrors({ form: 'Não foi possível registrar. Tente novamente.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={() => onClose()} label={title} title={title}>
      <form
        className="dialog-form"
        onSubmit={submit}
        noValidate
        onKeyDown={enterToNextField}
      >
        {errors.form ? (
          <Alert
            variant="danger"
            icon="error"
            title="O movimento não foi registrado."
          >
            {errors.form}
          </Alert>
        ) : null}
        <fieldset disabled={pending} className="form-fieldset">
          <FormGrid>
            <FormField>
              {variant ? (
                <ReadOnlyField label="Produto">{variant.title}</ReadOnlyField>
              ) : (
                <ComboboxField
                  id="movement-variantId"
                  label="Produto"
                  name="variantId"
                  placeholder="Busque por nome ou SKU"
                  options={choices}
                  onValueChange={setVariantId}
                  error={errors.variantId}
                  disabled={pending}
                />
              )}
            </FormField>
            {fixed ? null : (
              <FormField>
                <SelectField
                  id="movement-kind"
                  label="Tipo"
                  name="kind"
                  defaultValue={kind}
                  options={(['entry', 'exit'] as const).map((value) => ({
                    value,
                    label: kindLabel(value),
                  }))}
                  onValueChange={(value) => {
                    setKind(value === 'exit' ? 'exit' : 'entry');
                    setReason('');
                  }}
                  disabled={pending}
                />
              </FormField>
            )}
            <FormField>
              <TextField
                id="movement-quantity"
                label="Quantidade"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                inputMode="numeric"
                maxLength={5}
                description="Em unidades vendidas: um pacote com três conta como uma."
                error={errors.quantity}
                disabled={pending}
                autoComplete="off"
              />
            </FormField>
            <FormField>
              {/* Each kind has its own reasons, so a change starts over. */}
              <SelectField
                key={kind}
                id="movement-reason"
                label="Motivo"
                name="reason"
                defaultValue=""
                placeholder="Escolha um motivo"
                options={manualReasonOptions(kind)}
                onValueChange={setReason}
                error={errors.reason}
                disabled={pending}
              />
            </FormField>
            <FormField>
              <TextAreaField
                id="movement-note"
                label={
                  reason === 'outro' ? 'Observação' : 'Observação (opcional)'
                }
                value={note}
                onChange={(event) => setNote(event.target.value)}
                description="Até 300 caracteres. Não escreva nomes de pessoas."
                error={errors.note}
                disabled={pending}
              />
            </FormField>
          </FormGrid>
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Registrando…">
            {fixed ? title : 'Registrar movimento'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
