'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { enterToNextField } from '@/components/form-actions/enter-to-next';
import { TextField } from '@/components/text-field/text-field';
import { formatCnpj } from '@/lib/documents/logic/cnpj';
import { SUPPLIER_NAME_MAX } from '@/lib/purchasing/logic/supplier-input';

import { saveSupplierAction } from './actions';

/**
 * Creates or changes a supplier. Used by the supplier list and, for a new
 * one, by the purchase form.
 */
export function SupplierDialog({
  supplier,
  onClose,
  onSaved,
}: {
  supplier: { id: string; name: string; cnpj: string | null } | null;
  onClose: () => void;
  onSaved: (supplier: { id: string; name: string }) => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const title = supplier ? 'Editar fornecedor' : 'Novo fornecedor';

  async function submit(event: FormEvent<HTMLFormElement>) {
    // The dialog renders through a portal; keep the submit out of a parent form.
    event.preventDefault();
    event.stopPropagation();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name'));
    setPending(true);
    try {
      const result = await saveSupplierAction({
        id: supplier?.id ?? null,
        name,
        cnpj: String(data.get('cnpj')),
      });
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
    <Dialog open onOpenChange={() => onClose()} label={title} title={title}>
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
            defaultValue={supplier?.name ?? ''}
            maxLength={SUPPLIER_NAME_MAX}
            autoComplete="off"
            required
            error={errors.name}
          />
          <TextField
            label="CNPJ (opcional)"
            name="cnpj"
            defaultValue={supplier?.cnpj ? formatCnpj(supplier.cnpj) : ''}
            maxLength={20}
            autoComplete="off"
            description="Com ou sem pontuação. Não cadastre o CPF de uma pessoa."
            error={errors.cnpj}
          />
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar fornecedor
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
