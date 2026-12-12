'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { enterToNextField } from '@/components/form-actions/enter-to-next';
import { FormField, FormGrid } from '@/components/form-grid/form-grid';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import type { ComponentChoice, ComponentRow } from '@/lib/catalog/io/kits';

import { saveComponentAction } from '../actions';

/** Adds a component to the kit, or changes the quantity of one. */
export function ComponentDialog({
  productId,
  version,
  component,
  choices,
  onClose,
  onSaved,
}: {
  productId: string;
  version: number;
  /** The component being edited; null adds a new one. */
  component: ComponentRow | null;
  /** Active variants that are not in the kit yet. */
  choices: ComponentChoice[];
  onClose: () => void;
  onSaved: (version: number) => void;
}) {
  const [variantId, setVariantId] = useState(component?.variantId ?? '');
  const [quantity, setQuantity] = useState(String(component?.quantity ?? 1));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const title = component ? 'Editar componente' : 'Adicionar componente';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await saveComponentAction({
        productId,
        version,
        variantId,
        quantity,
        isNew: component === null,
      });
      if (result.ok) {
        onSaved(result.version);
        return;
      }
      setErrors(result.errors);
    } catch {
      setErrors({ form: 'Não foi possível salvar. Tente novamente.' });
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
          <Alert variant="danger" icon="error" title="Revise o componente.">
            {errors.form}
          </Alert>
        ) : null}
        <fieldset disabled={pending} className="form-fieldset">
          <FormGrid>
            <FormField>
              {component ? (
                <ReadOnlyField label="Produto">{component.title}</ReadOnlyField>
              ) : (
                <SelectField
                  id="component-variantId"
                  label="Produto"
                  name="variantId"
                  defaultValue=""
                  placeholder="Escolha um produto"
                  options={choices.map((choice) => ({
                    value: choice.id,
                    label: choice.title,
                  }))}
                  onValueChange={setVariantId}
                  description="Só aparecem variantes ativas de produtos ativos."
                  error={errors.variantId}
                  disabled={pending}
                />
              )}
            </FormField>
            <FormField>
              <TextField
                id="component-quantity"
                label="Quantidade no kit"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                inputMode="numeric"
                maxLength={3}
                error={errors.quantity}
                disabled={pending}
                autoComplete="off"
              />
            </FormField>
          </FormGrid>
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar componente
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
