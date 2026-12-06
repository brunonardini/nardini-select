'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { TextField } from '@/components/text-field/text-field';
import { BRAND_NAME_MAX } from '@/lib/catalog/logic/rules';

import { saveBrandAction } from './actions';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

export type SavedBrand = { id: string; name: string };

/**
 * Creates or renames a brand. Used by the brand list and, for a new one,
 * by the product forms.
 */
export function BrandDialog({
  brand,
  onClose,
  onSaved,
}: {
  brand: SavedBrand | null;
  onClose: () => void;
  onSaved: (brand: SavedBrand) => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const title = brand ? 'Renomear marca' : 'Nova marca';

  async function submit(event: FormEvent<HTMLFormElement>) {
    // The dialog renders through a portal; keep the submit out of a parent form.
    event.preventDefault();
    event.stopPropagation();
    const name = String(new FormData(event.currentTarget).get('name') ?? '');
    setPending(true);
    try {
      const result = await saveBrandAction({ id: brand?.id ?? null, name });
      if (result.ok) {
        onSaved({ id: result.id, name: name.trim() });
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
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={title}
      title={title}
    >
      <form
        className="dialog-form"
        onSubmit={submit}
        noValidate
        onKeyDown={enterToNextField}
      >
        {errors.form ? (
          <Alert variant="danger" icon="error" title="Não foi possível salvar">
            {errors.form}
          </Alert>
        ) : null}
        <fieldset disabled={pending} className="form-fieldset dialog-fields">
          <TextField
            label="Nome"
            name="name"
            defaultValue={brand?.name ?? ''}
            maxLength={BRAND_NAME_MAX}
            autoComplete="off"
            required
            error={errors.name}
          />
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar marca
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
