'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import { CATEGORY_NAME_MAX } from '@/lib/catalog/logic/rules';

import { saveCategoryAction } from './actions';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

const NONE = 'nenhuma';

export type SavedCategory = {
  id: string;
  name: string;
  parentId: string | null;
  isActive: boolean;
};

/**
 * Creates or edits a category. Used by the category list and, for a new
 * one, by the product forms.
 */
export function CategoryDialog({
  category,
  roots,
  onClose,
  onSaved,
}: {
  category: SavedCategory | null;
  roots: { id: string; name: string }[];
  onClose: () => void;
  onSaved: (category: SavedCategory) => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const title = category ? 'Editar categoria' : 'Nova categoria';

  async function submit(event: FormEvent<HTMLFormElement>) {
    // The dialog renders through a portal; keep the submit out of a parent form.
    event.preventDefault();
    event.stopPropagation();
    const data = new FormData(event.currentTarget);
    const parent = String(data.get('parentId') ?? NONE);
    const input = {
      id: category?.id ?? null,
      name: String(data.get('name') ?? ''),
      parentId: parent === NONE ? null : parent,
      isActive,
    };
    setPending(true);
    try {
      const result = await saveCategoryAction(input);
      if (result.ok) {
        onSaved({ ...input, id: result.id, name: input.name.trim() });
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
            defaultValue={category?.name ?? ''}
            maxLength={CATEGORY_NAME_MAX}
            autoComplete="off"
            required
            error={errors.name}
          />
          <SelectField
            label="Categoria principal"
            name="parentId"
            defaultValue={category?.parentId ?? NONE}
            options={[
              { value: NONE, label: 'Nenhuma (categoria principal)' },
              ...roots.map((item) => ({ value: item.id, label: item.name })),
            ]}
            error={errors.parentId}
          />
          <Checkbox
            label="Ativa"
            checked={isActive}
            onCheckedChange={(checked) => setIsActive(checked)}
          />
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar categoria
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
