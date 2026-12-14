'use client';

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
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { NAME_MAX } from '@/lib/catalog/logic/product-input';
import {
  PRODUCT_TYPES,
  TYPE_EXAMPLES,
  TYPE_FIXED,
  TYPE_NOT_SOLD,
  typeLabel,
} from '@/lib/catalog/logic/types';

import {
  BrandChoice,
  CategoryChoice,
  type BrandOption,
  type CategoryOption,
} from '../catalog-choice';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

/** In the order of the form, which the error links follow. */
const LABELS: Record<string, string> = {
  name: 'Nome',
  brandId: 'Marca',
  categoryId: 'Categoria',
  productType: 'Tipo',
};

type Props = {
  action: (
    previous: CatalogResult<{ id: string }> | null,
    formData: FormData,
  ) => Promise<CatalogResult<{ id: string }>>;
  categories: CategoryOption[];
  brands: BrandOption[];
};

/** Name, brand, category and type. Saving opens the new draft. */
export function NewProductForm({ action, categories, brands }: Props) {
  const [state, dispatch, running] = useActionState(action, null);
  // A saved form stays busy until the next page replaces it.
  const pending = running || state?.ok === true;
  const navigation = useNavigation();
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
      navigation.push(`/admin/catalogo/${state.id}`);
      return;
    }
    summary.current?.focus();
  }, [state, notice, navigation]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const errors = state && !state.ok ? state.errors : {};
  const fields = Object.keys(LABELS).filter((key) => key in errors);

  return (
    <form onSubmit={submit} noValidate onKeyDown={enterToNextField}>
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
              <BrandChoice
                id="product-brandId"
                name="brandId"
                defaultValue=""
                brands={brands}
                error={errors.brandId}
                canCreate
              />
            </FormField>
            <FormField span={6}>
              <CategoryChoice
                id="product-categoryId"
                name="categoryId"
                defaultValue=""
                categories={categories}
                error={errors.categoryId}
                canCreate
              />
            </FormField>
            <FormField>
              <SelectField
                id="product-productType"
                label="Tipo"
                name="productType"
                defaultValue=""
                options={PRODUCT_TYPES.map((type) => ({
                  value: type.key,
                  label: type.label,
                }))}
                description={
                  <>
                    <p>{TYPE_FIXED}</p>
                    <ul>
                      {TYPE_EXAMPLES.map(({ type, text }) => (
                        <li key={type}>
                          <strong>{typeLabel(type)}:</strong> {text}
                        </li>
                      ))}
                    </ul>
                    <p>{TYPE_NOT_SOLD}</p>
                  </>
                }
                error={errors.productType}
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
