'use client';

import { useRouter } from 'next/navigation';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
} from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { NAME_MAX } from '@/lib/catalog/logic/product-input';
import { PRODUCT_TYPES, TYPE_HINT } from '@/lib/catalog/logic/types';

const LABELS: Record<string, string> = {
  name: 'Nome',
  productType: 'Tipo',
  categoryId: 'Categoria',
  brandId: 'Marca',
};

type Props = {
  action: (
    previous: CatalogResult<{ id: string }> | null,
    formData: FormData,
  ) => Promise<CatalogResult<{ id: string }>>;
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
};

/** Name, type, category and brand. Saving opens the new draft. */
export function NewProductForm({ action, categories, brands }: Props) {
  const [state, dispatch, pending] = useActionState(action, null);
  const router = useRouter();
  const notice = useNotice();
  const summary = useRef<HTMLDivElement>(null);
  const handled = useRef<CatalogResult<{ id: string }> | null>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (state.ok) {
      notice({
        variant: 'success',
        title: 'Rascunho criado',
        description: 'Complete os dados do produto nesta página.',
      });
      router.push(`/admin/catalogo/${state.id}`);
      return;
    }
    summary.current?.focus();
  }, [state, notice, router]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const errors = state && !state.ok ? state.errors : {};
  const fields = Object.keys(errors).filter((key) => key in LABELS);

  return (
    <form onSubmit={submit} noValidate>
      {state && !state.ok ? (
        <div ref={summary} tabIndex={-1}>
          <Alert
            variant="danger"
            icon="error"
            title="Revise os campos antes de salvar."
          >
            {errors.form ?? 'Corrija os campos indicados.'}
          </Alert>
          {fields.length > 0 ? (
            <ul className="form-error-links">
              {fields.map((key) => (
                <li key={key}>
                  <a href={`#product-${key}`}>{LABELS[key]}</a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <fieldset disabled={pending} className="form-fieldset">
        <FormSection title="Identificação">
          <FormGrid>
            <FormField>
              <TextField
                id="product-name"
                label="Nome"
                name="name"
                required
                maxLength={NAME_MAX}
                autoComplete="off"
                description="Como na embalagem, com o sabor ou a fase quando houver."
                error={errors.name}
              />
            </FormField>
            <FormField span={6}>
              <SelectField
                id="product-productType"
                label="Tipo"
                name="productType"
                defaultValue=""
                options={PRODUCT_TYPES.map((type) => ({
                  value: type.key,
                  label: `${type.label} — ${type.hint}`,
                }))}
                description={TYPE_HINT}
                error={errors.productType}
              />
            </FormField>
            <FormField span={6}>
              <SelectField
                id="product-categoryId"
                label="Categoria"
                name="categoryId"
                defaultValue=""
                options={categories.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
                error={errors.categoryId}
              />
            </FormField>
            <FormField span={6}>
              <SelectField
                id="product-brandId"
                label="Marca"
                name="brandId"
                defaultValue=""
                options={brands.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
                description={
                  brands.length === 0
                    ? 'Cadastre uma marca em Catálogo, Marcas.'
                    : undefined
                }
                error={errors.brandId}
              />
            </FormField>
          </FormGrid>
        </FormSection>
      </fieldset>
      <FormActions>
        <Button href="/admin/catalogo" variant="secondary">
          Cancelar
        </Button>
        <Button type="submit" loading={pending} loadingLabel="Criando…">
          Criar rascunho
        </Button>
      </FormActions>
    </form>
  );
}
