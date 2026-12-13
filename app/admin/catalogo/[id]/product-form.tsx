'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { ChecklistPanel } from '@/components/checklist-panel/checklist-panel';
import { Checkbox } from '@/components/checkbox/checkbox';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';
import { MultiCheckboxField } from '@/components/multi-checkbox-field/multi-checkbox-field';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { SelectField } from '@/components/select/select';
import { TextAreaField } from '@/components/text-area-field/text-area-field';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import type { ComponentChoice } from '@/lib/catalog/io/kits';
import type { ProductDetail } from '@/lib/catalog/io/products';
import { formLosses } from '@/lib/catalog/logic/changes';
import { facetsFor } from '@/lib/catalog/logic/facets';
import {
  NUTRIENTS,
  nutrientFieldLabel,
  type NutrientKey,
} from '@/lib/catalog/logic/nutrients';
import { maxOptions } from '@/lib/catalog/logic/options';
import {
  SECTION_ANCHORS,
  type ChecklistItem,
} from '@/lib/catalog/logic/status';
import {
  AMOUNT_UNITS,
  DOSAGE_MAX,
  NAME_MAX,
  PERSONALIZATION_MAX,
  type ProductInput,
} from '@/lib/catalog/logic/product-input';
import {
  classificationsFor,
  hasComponents,
  hasLabel,
  isProductType,
  PRODUCT_TYPES,
  statusLabel,
  TYPE_HINT,
  typeLabel,
  type ProductType,
} from '@/lib/catalog/logic/types';

import { saveProductAction } from '../actions';
import {
  BrandChoice,
  CategoryChoice,
  type BrandOption,
  type CategoryOption,
} from '../catalog-choice';
import { ComponentsSection } from './components-section';
import { ImagesSection } from './images-section';
import { PublicationPanel } from './publication-panel';
import { VariantsSection } from './variants-section';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

type Form = Omit<ProductInput, 'confirmTypeChange'>;
const LISTING = '/admin/catalogo';

const READ_ONLY = 'Seu papel pode ver o catálogo, sem alterar.';
const NONE = 'nenhum';

/** Field id for an error key: `label.composition` → `product-label-composition`. */
export function fieldId(key: string): string {
  return `product-${key.replace(/\./g, '-')}`;
}

const SECTION_LABELS: [RegExp, string][] = [
  [/^name$/, 'Nome'],
  [/^slug$/, 'Endereço'],
  [/^productType$/, 'Tipo'],
  [/^categoryId$/, 'Categoria'],
  [/^brandId$/, 'Marca'],
  [/^description$/, 'Descrição'],
  [/^curatorNote$/, 'Por que escolhemos'],
  [/^(material|countryOfOrigin|care|mapaRegistration)$/, 'Material e cuidados'],
  [/^options/, 'Opções'],
  [/^facets/, 'Indicação para o cão'],
  [/^(label|nutrients|dosage)/, 'Rótulo e dosagem'],
  [/^leadTimeDays$/, 'Encomenda e devolução'],
  [/^personalization/, 'Personalização'],
];

/** Where an error is, in words, for the summary above the form. */
export function errorLabel(key: string): string {
  return (
    SECTION_LABELS.find(([pattern]) => pattern.test(key))?.[1] ?? 'Formulário'
  );
}

export function ProductForm({
  product,
  categories,
  brands,
  componentChoices = [],
  canEdit,
  canPublish = false,
  inUse = false,
}: {
  product: ProductDetail;
  categories: CategoryOption[];
  brands: BrandOption[];
  /** Variants a kit can take; only a saved kit needs them. */
  componentChoices?: ComponentChoice[];
  canEdit: boolean;
  canPublish?: boolean;
  /** Whether stock points at a variant of this never-active draft. */
  inUse?: boolean;
}) {
  const router = useRouter();
  const notice = useNotice();
  const summary = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<Form>(product.form);
  const [version, setVersion] = useState(product.version);
  const [confirmTypeChange, setConfirmTypeChange] = useState(false);
  const [pendingType, setPendingType] = useState<{
    type: ProductType;
    losses: string[];
  } | null>(null);
  const [typeKey, setTypeKey] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [refused, setRefused] = useState<ChecklistItem[]>([]);
  const [pending, setPending] = useState(false);

  const type = (
    isProductType(form.productType) ? form.productType : 'outro'
  ) as ProductType;
  const frozen = Boolean(product.activatedAt);
  const disabled = !canEdit;
  const reason = disabled ? READ_ONLY : undefined;
  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setLabel = (key: keyof Form['label'], value: string) =>
    setForm((current) => ({
      ...current,
      label: { ...current.label, [key]: value },
    }));
  const field = (key: string) => ({ id: fieldId(key), error: errors[key] });

  function chooseType(next: string) {
    if (!isProductType(next) || next === form.productType) return;
    const losses = formLosses(
      type,
      next,
      { ...form, facets: form.facets },
      {
        fit: product.variants.some((variant) =>
          Object.values(variant.form.fit).some((value) => value !== ''),
        ),
        components: product.components.length > 0,
      },
    );
    if (losses.length === 0) {
      set('productType', next);
      setConfirmTypeChange(true);
    } else {
      setPendingType({ type: next, losses });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await saveProductAction({
        ...form,
        version,
        confirmTypeChange,
      });
      if (result.ok) {
        notice({
          variant: 'success',
          title: 'Alterações salvas',
          description: `O produto ${form.name.trim()} foi atualizado.`,
        });
        router.push(LISTING);
      } else {
        setErrors(result.errors);
        setRefused(result.pending ?? []);
        requestAnimationFrame(() => summary.current?.focus());
      }
    } catch {
      notice({
        variant: 'danger',
        title: 'Não foi possível salvar',
        description: 'Tente novamente.',
      });
    } finally {
      setPending(false);
    }
  }

  const errorKeys = Object.keys(errors).filter((key) => key !== 'form');
  const facets = facetsFor(type);
  const limit = maxOptions(type);

  return (
    <>
      <PublicationPanel
        productId={product.id}
        name={product.form.name}
        version={version}
        status={product.status}
        activatedAt={product.activatedAt}
        checklist={product.checklist}
        canPublish={canPublish}
        inUse={inUse}
        onChanged={(next) => {
          setVersion(next);
          router.refresh();
        }}
      />
      <form
        onSubmit={submit}
        noValidate
        aria-label="Dados do produto"
        onKeyDown={enterToNextField}
      >
        {Object.keys(errors).length > 0 ? (
          <div ref={summary} tabIndex={-1}>
            <Alert
              variant="danger"
              icon="error"
              title="Revise os campos antes de salvar."
            >
              {errors.form ?? 'Corrija os campos indicados.'}
            </Alert>
            {refused.length > 0 ? (
              <ChecklistPanel
                title="O que ficaria faltando"
                items={refused}
                doneText=""
              />
            ) : null}
            {errorKeys.length > 0 ? (
              <ul className="form-error-links">
                {errorKeys.map((key) => (
                  <li key={key}>
                    <a href={`#${fieldId(key)}`}>{errorLabel(key)}</a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <fieldset disabled={pending || disabled} className="form-fieldset">
          <FormSection title="Identificação">
            <FormGrid>
              <FormField>
                <TextField
                  {...field('name')}
                  label="Nome"
                  value={form.name}
                  onChange={(event) => set('name', event.target.value)}
                  maxLength={NAME_MAX}
                  autoComplete="off"
                  disabled={disabled}
                  disabledReason={reason}
                />
              </FormField>
              <FormField span={6}>
                <TextField
                  {...field('slug')}
                  label="Endereço"
                  value={form.slug}
                  onChange={(event) => set('slug', event.target.value)}
                  maxLength={80}
                  autoComplete="off"
                  description="Letras minúsculas, números e hífens. Fixo depois da primeira ativação."
                  disabled={disabled || frozen}
                  disabledReason={
                    frozen
                      ? 'O endereço não muda depois que o produto foi ativado.'
                      : reason
                  }
                />
              </FormField>
              <FormField span={6}>
                <ReadOnlyField label="Estado">
                  {statusLabel(product.status)}
                </ReadOnlyField>
              </FormField>
              <FormField span={6}>
                <SelectField
                  key={typeKey}
                  {...field('productType')}
                  label="Tipo"
                  name="productType"
                  defaultValue={form.productType}
                  options={PRODUCT_TYPES.map((item) => ({
                    value: item.key,
                    label: item.label,
                  }))}
                  description={TYPE_HINT}
                  onValueChange={chooseType}
                  disabled={disabled || frozen}
                  disabledReason={
                    frozen
                      ? 'O tipo só muda enquanto o produto é rascunho.'
                      : reason
                  }
                />
              </FormField>
              <FormField span={6}>
                <CategoryChoice
                  {...field('categoryId')}
                  name="categoryId"
                  defaultValue={form.categoryId}
                  categories={categories}
                  onValueChange={(value) => set('categoryId', value)}
                  disabled={disabled}
                  disabledReason={reason}
                  canCreate={canEdit}
                />
              </FormField>
              <FormField span={6}>
                <BrandChoice
                  {...field('brandId')}
                  name="brandId"
                  defaultValue={form.brandId}
                  brands={brands}
                  onValueChange={(value) => set('brandId', value)}
                  disabled={disabled}
                  disabledReason={reason}
                  canCreate={canEdit}
                />
              </FormField>
              <FormField>
                <TextAreaField
                  {...field('description')}
                  label="Descrição"
                  value={form.description}
                  onChange={(event) => set('description', event.target.value)}
                  description="Como o produto é feito e usado, inclusive o processo (desidratado, assado)."
                  disabled={disabled}
                  disabledReason={reason}
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormSection title="Indicação para o cão">
            <FormGrid>
              {facets.map((facet) => {
                const values = form.facets[facet.key] ?? [];
                const options = facet.values.map((value) => ({
                  value: value.key,
                  label: value.label,
                }));
                const update = (next: string[]) =>
                  set('facets', { ...form.facets, [facet.key]: next });
                return (
                  <FormField key={facet.key} span={facet.multi ? 12 : 6}>
                    <div id={fieldId(`facets.${facet.key}`)}>
                      {facet.multi ? (
                        <MultiCheckboxField
                          legend={facet.label}
                          name={`facet-${facet.key}`}
                          options={options}
                          value={values}
                          onValueChange={update}
                          description={
                            'description' in facet
                              ? facet.description
                              : undefined
                          }
                          error={errors[`facets.${facet.key}`]}
                          disabled={disabled}
                          disabledReason={reason}
                        />
                      ) : (
                        <SelectField
                          label={facet.label}
                          name={`facet-${facet.key}`}
                          defaultValue={values[0] ?? NONE}
                          options={[
                            { value: NONE, label: 'Não informado' },
                            ...options,
                          ]}
                          onValueChange={(value) =>
                            update(value === NONE ? [] : [value])
                          }
                          error={errors[`facets.${facet.key}`]}
                          disabled={disabled}
                          disabledReason={reason}
                        />
                      )}
                    </div>
                  </FormField>
                );
              })}
            </FormGrid>
          </FormSection>

          <FormSection title="Por que escolhemos">
            <FormGrid>
              <FormField>
                <TextAreaField
                  {...field('curatorNote')}
                  label="Por que escolhemos"
                  value={form.curatorNote}
                  onChange={(event) => set('curatorNote', event.target.value)}
                  description="Conte por que o produto entrou na loja. Não escreva promessas de saúde nem nomes de pessoas."
                  disabled={disabled}
                  disabledReason={reason}
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Material e cuidados"
            description="Do que o produto é feito, de onde vem e como cuidar dele com segurança. O registro no MAPA vale para alimentos e suplementos que têm um."
          >
            <FormGrid>
              <FormField span={6}>
                <TextField
                  {...field('material')}
                  label="Material"
                  value={form.material}
                  onChange={(event) => set('material', event.target.value)}
                  maxLength={120}
                  disabled={disabled}
                  disabledReason={reason}
                />
              </FormField>
              <FormField span={6}>
                <TextField
                  {...field('countryOfOrigin')}
                  label="País de origem"
                  value={form.countryOfOrigin}
                  onChange={(event) =>
                    set('countryOfOrigin', event.target.value)
                  }
                  maxLength={60}
                  disabled={disabled}
                  disabledReason={reason}
                />
              </FormField>
              <FormField>
                <TextAreaField
                  {...field('care')}
                  label="Cuidados e segurança"
                  value={form.care}
                  onChange={(event) => set('care', event.target.value)}
                  description="Lavagem, uso supervisionado, quando substituir."
                  disabled={disabled}
                  disabledReason={reason}
                />
              </FormField>
              <FormField span={6}>
                <TextField
                  {...field('mapaRegistration')}
                  label="Registro no MAPA"
                  value={form.mapaRegistration}
                  onChange={(event) =>
                    set('mapaRegistration', event.target.value)
                  }
                  maxLength={40}
                  disabled={disabled}
                  disabledReason={reason}
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Opções"
            description="O que muda entre as variantes, como Tamanho, Cor ou Embalagem. Cada variante escolhe um valor para cada opção; salve as opções antes de cadastrar as variantes."
          >
            <FormGrid>
              {form.options.map((option, index) => (
                <FormField key={option.id ?? `new-${index}`} span={6}>
                  <TextField
                    {...field(`options.${index}`)}
                    label={`Opção ${index + 1}`}
                    value={option.name}
                    onChange={(event) =>
                      set(
                        'options',
                        form.options.map((item, position) =>
                          position === index
                            ? { ...item, name: event.target.value }
                            : item,
                        ),
                      )
                    }
                    maxLength={40}
                    description={
                      index === 0
                        ? 'Por exemplo Tamanho, Embalagem ou Cor.'
                        : undefined
                    }
                    disabled={disabled}
                    disabledReason={reason}
                    action={
                      canEdit ? (
                        <IconButton
                          aria-label={`Remover opção ${index + 1}`}
                          title={`Remover opção ${index + 1}`}
                          icon={<Icon name="trash" />}
                          onClick={() =>
                            set(
                              'options',
                              form.options.filter(
                                (_, position) => position !== index,
                              ),
                            )
                          }
                        />
                      ) : undefined
                    }
                  />
                </FormField>
              ))}
              <FormField>
                <div id={fieldId('options')}>
                  {errors.options ? (
                    <p className="text-field-error">
                      <Icon name="error" className="text-field-message-icon" />
                      {errors.options}
                    </p>
                  ) : null}
                  {canEdit ? (
                    <Button
                      type="button"
                      variant="outline"
                      leadingIcon={<Icon name="plus" />}
                      disabled={form.options.length >= limit}
                      onClick={() =>
                        set('options', [
                          ...form.options,
                          { id: null, name: '' },
                        ])
                      }
                    >
                      Adicionar opção
                    </Button>
                  ) : null}
                </div>
              </FormField>
            </FormGrid>
          </FormSection>

          {hasLabel(type) ? (
            <LabelSection
              form={form}
              type={type}
              errors={errors}
              disabled={disabled}
              reason={reason}
              setLabel={setLabel}
              set={set}
            />
          ) : null}

          <div id={SECTION_ANCHORS.order}>
            <FormSection title="Encomenda e devolução">
              <FormGrid>
                <FormField span={6} align="control">
                  <Checkbox
                    label="Feito sob encomenda"
                    checked={form.madeToOrder}
                    onCheckedChange={(checked) =>
                      setForm((current) => ({
                        ...current,
                        madeToOrder: checked,
                        returnable: checked ? false : current.returnable,
                      }))
                    }
                    disabled={disabled}
                  />
                </FormField>
                {form.madeToOrder ? (
                  <FormField span={6}>
                    <TextField
                      {...field('leadTimeDays')}
                      label="Prazo de produção (dias)"
                      value={form.leadTimeDays}
                      onChange={(event) =>
                        set('leadTimeDays', event.target.value)
                      }
                      inputMode="numeric"
                      disabled={disabled}
                      disabledReason={reason}
                    />
                  </FormField>
                ) : null}
                <FormField>
                  <Checkbox
                    label="Aceita devolução"
                    checked={form.returnable}
                    onCheckedChange={(checked) => set('returnable', checked)}
                    disabled={disabled}
                  />
                  <p className="text-field-description">
                    Peças personalizadas podem ficar sem direito de
                    arrependimento; os outros produtos aceitam devolução.
                  </p>
                </FormField>
              </FormGrid>
            </FormSection>
          </div>

          <FormSection
            title="Personalização"
            description="Os dados que o cliente informa na compra, como o nome a gravar. Um produto personalizado é feito sob encomenda: preencha também Encomenda e devolução."
          >
            <FormGrid>
              {form.personalization.map((item, index) => {
                const update = (changes: Partial<typeof item>) =>
                  set(
                    'personalization',
                    form.personalization.map((row, position) =>
                      position === index ? { ...row, ...changes } : row,
                    ),
                  );
                return (
                  <FormField key={index}>
                    <fieldset className="catalog-group">
                      <legend>{`Campo ${index + 1}`}</legend>
                      <FormGrid>
                        <FormField span={6}>
                          <TextField
                            {...field(`personalization.${index}.label`)}
                            label="Rótulo do campo"
                            value={item.label}
                            onChange={(event) =>
                              update({ label: event.target.value })
                            }
                            maxLength={60}
                            description="Por exemplo Nome para gravar."
                            disabled={disabled}
                            disabledReason={reason}
                          />
                        </FormField>
                        <FormField span={6}>
                          <TextField
                            {...field(`personalization.${index}.maxLength`)}
                            label="Máximo de caracteres"
                            value={item.maxLength}
                            onChange={(event) =>
                              update({ maxLength: event.target.value })
                            }
                            inputMode="numeric"
                            disabled={disabled}
                            disabledReason={reason}
                          />
                        </FormField>
                        <FormField>
                          <Checkbox
                            label="Obrigatório"
                            checked={item.required}
                            onCheckedChange={(checked) =>
                              update({ required: checked })
                            }
                            disabled={disabled}
                          />
                        </FormField>
                      </FormGrid>
                      {canEdit ? (
                        <div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="compact"
                            leadingIcon={<Icon name="trash" />}
                            onClick={() =>
                              set(
                                'personalization',
                                form.personalization.filter(
                                  (_, position) => position !== index,
                                ),
                              )
                            }
                          >
                            {`Remover campo ${index + 1}`}
                          </Button>
                        </div>
                      ) : null}
                    </fieldset>
                  </FormField>
                );
              })}
              {canEdit ? (
                <FormField>
                  <Button
                    type="button"
                    variant="outline"
                    leadingIcon={<Icon name="plus" />}
                    disabled={
                      form.personalization.length >= PERSONALIZATION_MAX
                    }
                    onClick={() =>
                      set('personalization', [
                        ...form.personalization,
                        { label: '', maxLength: '20', required: true },
                      ])
                    }
                  >
                    Adicionar campo
                  </Button>
                </FormField>
              ) : null}
            </FormGrid>
          </FormSection>
        </fieldset>
        <FormActions>
          <Button href={LISTING} variant="secondary">
            {canEdit ? 'Cancelar' : 'Voltar à listagem'}
          </Button>
          {canEdit ? (
            <Button type="submit" loading={pending} loadingLabel="Salvando…">
              Salvar alterações
            </Button>
          ) : null}
        </FormActions>
      </form>

      {hasComponents(type) ? (
        <div id={SECTION_ANCHORS.components}>
          <ComponentsSection
            productId={product.id}
            version={version}
            unsaved={product.form.productType !== type}
            components={product.components}
            choices={componentChoices}
            canEdit={canEdit}
            onSaved={(next) => {
              setVersion(next);
              router.refresh();
            }}
          />
        </div>
      ) : null}

      <div id={SECTION_ANCHORS.variants}>
        <VariantsSection
          productId={product.id}
          version={version}
          productType={type}
          savedType={product.form.productType}
          options={product.form.options.filter(
            (option): option is { id: string; name: string } =>
              option.id !== null,
          )}
          optionsChanged={
            JSON.stringify(form.options) !==
            JSON.stringify(product.form.options)
          }
          variants={product.variants}
          canRemove={!frozen}
          canEdit={canEdit}
          onSaved={(next) => {
            setVersion(next);
            router.refresh();
          }}
        />
      </div>

      <div id={SECTION_ANCHORS.images}>
        <ImagesSection
          productId={product.id}
          version={version}
          images={product.images}
          variants={product.variants.map((variant) => ({
            id: variant.id,
            title: variant.title,
          }))}
          canEdit={canEdit}
          onSaved={(next) => {
            setVersion(next);
            router.refresh();
          }}
        />
      </div>

      {pendingType ? (
        <ConfirmDialog
          open
          onOpenChange={() => {
            setPendingType(null);
            setTypeKey((key) => key + 1);
          }}
          label="Mudar o tipo"
          title={`Mudar para ${typeLabel(pendingType.type)}?`}
          description={`Ao salvar, estes dados serão apagados: ${pendingType.losses.join('; ')}.`}
          confirmLabel="Mudar o tipo"
          fields={{}}
          action={() => {
            set('productType', pendingType.type);
            setConfirmTypeChange(true);
            setPendingType(null);
          }}
        />
      ) : null}
    </>
  );
}

function LabelSection({
  form,
  type,
  errors,
  disabled,
  reason,
  setLabel,
  set,
}: {
  form: Form;
  type: ProductType;
  errors: Record<string, string>;
  disabled: boolean;
  reason: string | undefined;
  setLabel: (key: keyof Form['label'], value: string) => void;
  set: <K extends keyof Form>(key: K, value: Form[K]) => void;
}) {
  const field = (key: string) => ({ id: fieldId(key), error: errors[key] });
  const text = (
    key: keyof Form['label'],
    label: string,
    extra: { description?: string; numeric?: boolean } = {},
  ) => (
    <TextField
      {...field(`label.${key}`)}
      label={label}
      value={form.label[key]}
      onChange={(event) => setLabel(key, event.target.value)}
      inputMode={extra.numeric ? 'numeric' : undefined}
      description={extra.description}
      disabled={disabled}
      disabledReason={reason}
    />
  );
  const nutrientValue = (key: NutrientKey) =>
    form.nutrients.find((row) => row.key === key)?.value ?? '';
  const setNutrient = (key: NutrientKey, value: string) =>
    set(
      'nutrients',
      [...form.nutrients.filter((row) => row.key !== key), { key, value }].sort(
        (a, b) =>
          NUTRIENTS.findIndex((n) => n.key === a.key) -
          NUTRIENTS.findIndex((n) => n.key === b.key),
      ),
    );
  const updateDosage = (
    index: number,
    changes: Partial<Form['dosage'][number]>,
  ) =>
    set(
      'dosage',
      form.dosage.map((row, position) =>
        position === index ? { ...row, ...changes } : row,
      ),
    );

  return (
    <FormSection title="Rótulo e dosagem">
      <FormGrid>
        <FormField span={6}>
          <SelectField
            {...field('label.classification')}
            label="Classificação"
            name="classification"
            defaultValue={form.label.classification || NONE}
            options={[
              { value: NONE, label: 'Não informada' },
              ...classificationsFor(type).map((item) => ({ ...item })),
            ]}
            onValueChange={(value) =>
              setLabel('classification', value === NONE ? '' : value)
            }
            disabled={disabled}
            disabledReason={reason}
          />
        </FormField>
        <FormField>
          <TextAreaField
            {...field('label.composition')}
            label="Composição"
            value={form.label.composition}
            onChange={(event) => setLabel('composition', event.target.value)}
            description="Copie da embalagem, na mesma ordem."
            disabled={disabled}
            disabledReason={reason}
          />
        </FormField>
        <FormField span={6}>
          {text('manufacturerName', 'Fabricante ou importador')}
        </FormField>
        <FormField span={6}>
          {text('manufacturerCnpj', 'CNPJ do fabricante ou importador')}
        </FormField>
        <FormField>
          <TextAreaField
            {...field('label.usageNotes')}
            label="Modo de uso"
            value={form.label.usageNotes}
            onChange={(event) => setLabel('usageNotes', event.target.value)}
            disabled={disabled}
            disabledReason={reason}
          />
        </FormField>
        <FormField span={6}>
          {text('storageAfterOpening', 'Conservação depois de aberto')}
        </FormField>
        <FormField span={6}>
          {text('storageAfterOpeningHours', 'Consumir em até (horas)', {
            numeric: true,
          })}
        </FormField>
        <FormField span={6}>
          {text('energyKcalPerKg', 'Energia (kcal/kg)', { numeric: true })}
        </FormField>
        <FormField span={6}>
          {text('yieldDays', 'Rendimento (dias)', {
            numeric: true,
            description: 'Por exemplo, rende cerca de 30 dias.',
          })}
        </FormField>
        <FormField>
          <TextAreaField
            {...field('label.warnings')}
            label="Advertências"
            value={form.label.warnings}
            onChange={(event) => setLabel('warnings', event.target.value)}
            description="Por exemplo, não indicado para cães diabéticos."
            disabled={disabled}
            disabledReason={reason}
          />
        </FormField>
      </FormGrid>
      <h3 className="catalog-subtitle">Níveis de garantia e enriquecimento</h3>
      <FormGrid>
        {NUTRIENTS.map((nutrient) => (
          <FormField key={nutrient.key} span={4}>
            <TextField
              {...field(`nutrients.${nutrient.key}`)}
              label={nutrientFieldLabel(nutrient)}
              value={nutrientValue(nutrient.key)}
              onChange={(event) =>
                setNutrient(nutrient.key, event.target.value)
              }
              inputMode="decimal"
              disabled={disabled}
              disabledReason={reason}
            />
          </FormField>
        ))}
      </FormGrid>
      <h3 className="catalog-subtitle">Dosagem diária</h3>
      <FormGrid>
        {form.dosage.map((row, index) => {
          const key = `dosage.${index}`;
          const number = (
            name: 'weightMinKg' | 'weightMaxKg' | 'amountMin' | 'amountMax',
            label: string,
          ) => (
            <TextField
              {...field(`${key}.${name}`)}
              label={label}
              value={row[name]}
              onChange={(event) =>
                updateDosage(index, { [name]: event.target.value })
              }
              inputMode="decimal"
              disabled={disabled}
              disabledReason={reason}
            />
          );
          return (
            <FormField key={index}>
              <fieldset className="catalog-group">
                <legend>{`Faixa ${index + 1}`}</legend>
                <FormGrid>
                  <FormField span={6}>
                    {number('weightMinKg', 'Peso do cão a partir de (kg)')}
                  </FormField>
                  <FormField span={6}>
                    {number('weightMaxKg', 'Peso do cão até (kg)')}
                  </FormField>
                  <FormField span={6}>
                    {number('amountMin', 'Quantidade mínima')}
                  </FormField>
                  <FormField span={6}>
                    {number('amountMax', 'Quantidade máxima')}
                  </FormField>
                  <FormField span={6}>
                    <SelectField
                      {...field(`${key}.amountUnit`)}
                      label="Unidade"
                      name={`dosage-unit-${index}`}
                      defaultValue={row.amountUnit || AMOUNT_UNITS[0].value}
                      options={AMOUNT_UNITS.map((unit) => ({ ...unit }))}
                      onValueChange={(value) =>
                        updateDosage(index, { amountUnit: value })
                      }
                      disabled={disabled}
                      disabledReason={reason}
                    />
                  </FormField>
                  <FormField span={6}>
                    <SelectField
                      {...field(`${key}.lifeStage`)}
                      label="Fase de vida"
                      name={`dosage-stage-${index}`}
                      defaultValue={row.lifeStage || NONE}
                      options={[
                        { value: NONE, label: 'Todas' },
                        { value: 'filhote', label: 'Filhote' },
                        { value: 'adulto', label: 'Adulto' },
                        { value: 'senior', label: 'Sênior' },
                      ]}
                      onValueChange={(value) =>
                        updateDosage(index, {
                          lifeStage: value === NONE ? '' : value,
                        })
                      }
                      disabled={disabled}
                      disabledReason={reason}
                    />
                  </FormField>
                </FormGrid>
                {disabled ? null : (
                  <div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="compact"
                      leadingIcon={<Icon name="trash" />}
                      onClick={() =>
                        set(
                          'dosage',
                          form.dosage.filter(
                            (_, position) => position !== index,
                          ),
                        )
                      }
                    >
                      {`Remover faixa ${index + 1}`}
                    </Button>
                  </div>
                )}
              </fieldset>
            </FormField>
          );
        })}
        {disabled ? null : (
          <FormField>
            <Button
              type="button"
              variant="outline"
              leadingIcon={<Icon name="plus" />}
              disabled={form.dosage.length >= DOSAGE_MAX}
              onClick={() =>
                set('dosage', [
                  ...form.dosage,
                  {
                    weightMinKg: '',
                    weightMaxKg: '',
                    amountMin: '',
                    amountMax: '',
                    amountUnit: 'g',
                    lifeStage: '',
                  },
                ])
              }
            >
              Adicionar faixa de dosagem
            </Button>
          </FormField>
        )}
      </FormGrid>
    </FormSection>
  );
}
