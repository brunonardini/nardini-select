'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { FormField, FormGrid } from '@/components/form-grid/form-grid';
import { MeasureField } from '@/components/measure-field/measure-field';
import { PriceField } from '@/components/price-field/price-field';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import type { VariantForm } from '@/lib/catalog/io/variants';
import { isSizeOption } from '@/lib/catalog/logic/options';
import { hasFit, type ProductType } from '@/lib/catalog/logic/types';
import { NET_CONTENT_UNITS } from '@/lib/catalog/logic/variant-input';

import { saveVariantAction } from '../actions';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

const NONE = 'nenhuma';

export function emptyVariant(options: { id: string }[]): VariantForm {
  return {
    optionValues: Object.fromEntries(options.map((option) => [option.id, ''])),
    sku: '',
    gtin: '',
    priceCents: null,
    unitsPerPack: '1',
    netContent: '',
    netContentUnit: '',
    dogWeightMinKg: '',
    dogWeightMaxKg: '',
    lengthCm: '',
    widthCm: '',
    heightCm: '',
    capacityMl: '',
    shippingWeightG: '',
    boxLengthMm: '',
    boxWidthMm: '',
    boxHeightMm: '',
    isActive: true,
    fit: {
      neckMinCm: '',
      neckMaxCm: '',
      chestMinCm: '',
      chestMaxCm: '',
      backMinCm: '',
      backMaxCm: '',
    },
  };
}

type TextKey = Exclude<
  keyof VariantForm,
  'optionValues' | 'priceCents' | 'isActive' | 'fit' | 'netContentUnit'
>;

/** One variant: option values, codes, price and sizes. */
export function VariantDialog({
  title,
  productId,
  version,
  variantId,
  productType,
  options,
  initial,
  onClose,
  onSaved,
}: {
  title: string;
  productId: string;
  version: number;
  variantId: string | null;
  productType: ProductType;
  options: { id: string; name: string }[];
  initial: VariantForm;
  onClose: () => void;
  onSaved: (version: number) => void;
}) {
  const [form, setForm] = useState<VariantForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const sized = options.some((option) => isSizeOption(option.name));

  const set = <K extends keyof VariantForm>(key: K, value: VariantForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const text = (
    key: TextKey,
    label: string,
    extra: { numeric?: boolean } = {},
  ) => (
    <TextField
      id={`variant-${key}`}
      label={label}
      value={form[key]}
      onChange={(event) => set(key, event.target.value)}
      inputMode={extra.numeric ? 'decimal' : undefined}
      error={errors[key]}
      autoComplete="off"
    />
  );
  const measure = (
    key: TextKey,
    label: string,
    extra: { unit?: string; decimals?: number; description?: string },
  ) => (
    <MeasureField
      id={`variant-${key}`}
      label={label}
      value={form[key]}
      onValueChange={(value) => set(key, value)}
      error={errors[key]}
      {...extra}
    />
  );
  const fit = (key: keyof VariantForm['fit'], label: string) => (
    <MeasureField
      id={`variant-fit-${key}`}
      label={label}
      value={form.fit[key]}
      unit="cm"
      decimals={1}
      onValueChange={(value) => set('fit', { ...form.fit, [key]: value })}
      error={errors[`fit.${key}`]}
    />
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await saveVariantAction({
        ...form,
        productId,
        version,
        variantId,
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

  const formError = errors.form || errors.optionValues;

  return (
    <Dialog open onOpenChange={() => onClose()} label={title} title={title}>
      <form
        className="dialog-form variant-form"
        onSubmit={submit}
        noValidate
        onKeyDown={enterToNextField}
      >
        {formError ? (
          <Alert variant="danger" icon="error" title="Revise a variante.">
            {formError}
          </Alert>
        ) : null}
        <fieldset disabled={pending} className="form-fieldset">
          <FormGrid>
            {options.map((option) => (
              <FormField key={option.id} span={6}>
                <TextField
                  id={`variant-option-${option.id}`}
                  label={option.name}
                  value={form.optionValues[option.id] ?? ''}
                  onChange={(event) =>
                    set('optionValues', {
                      ...form.optionValues,
                      [option.id]: event.target.value,
                    })
                  }
                  maxLength={60}
                  error={errors[`optionValues.${option.id}`]}
                  autoComplete="off"
                />
              </FormField>
            ))}
            <FormField span={6}>{text('sku', 'SKU')}</FormField>
            <FormField span={6}>
              {text('gtin', 'Código de barras (GTIN/EAN)', { numeric: true })}
            </FormField>
            <FormField span={6}>
              <PriceField
                id="variant-priceCents"
                label="Preço"
                name="priceCents"
                value={form.priceCents}
                onValueChange={(cents) => set('priceCents', cents)}
                error={errors.priceCents}
              />
            </FormField>
            <FormField span={6}>
              {measure('unitsPerPack', 'Unidades por embalagem', {})}
            </FormField>
            <FormField span={6}>
              {measure('netContent', 'Conteúdo líquido por unidade', {
                unit: form.netContentUnit || undefined,
              })}
            </FormField>
            <FormField span={6}>
              <SelectField
                id="variant-netContentUnit"
                label="Unidade do conteúdo"
                name="netContentUnit"
                defaultValue={form.netContentUnit || NONE}
                options={[
                  { value: NONE, label: 'Não informada' },
                  ...NET_CONTENT_UNITS.map((unit) => ({ ...unit })),
                ]}
                onValueChange={(value) =>
                  set('netContentUnit', value === NONE ? '' : value)
                }
                error={errors.netContentUnit}
              />
            </FormField>
            <FormField span={6}>
              {measure('dogWeightMinKg', 'Peso do cão a partir de', {
                unit: 'kg',
                decimals: 1,
                description: sized
                  ? 'Obrigatório com a opção Tamanho.'
                  : undefined,
              })}
            </FormField>
            <FormField span={6}>
              {measure('dogWeightMaxKg', 'Peso do cão até', {
                unit: 'kg',
                decimals: 1,
              })}
            </FormField>
            <FormField span={4}>
              {measure('lengthCm', 'Comprimento', { unit: 'cm', decimals: 1 })}
            </FormField>
            <FormField span={4}>
              {measure('widthCm', 'Largura', { unit: 'cm', decimals: 1 })}
            </FormField>
            <FormField span={4}>
              {measure('heightCm', 'Altura', { unit: 'cm', decimals: 1 })}
            </FormField>
            <FormField span={6}>
              {measure('capacityMl', 'Capacidade', { unit: 'ml' })}
            </FormField>
            <FormField span={6}>
              {measure('shippingWeightG', 'Peso para envio', { unit: 'g' })}
            </FormField>
            <FormField span={4}>
              {measure('boxLengthMm', 'Caixa: comprimento', { unit: 'mm' })}
            </FormField>
            <FormField span={4}>
              {measure('boxWidthMm', 'Caixa: largura', { unit: 'mm' })}
            </FormField>
            <FormField span={4}>
              {measure('boxHeightMm', 'Caixa: altura', { unit: 'mm' })}
            </FormField>
            {hasFit(productType) ? (
              <>
                <FormField span={6}>
                  {fit('neckMinCm', 'Pescoço a partir de')}
                </FormField>
                <FormField span={6}>
                  {fit('neckMaxCm', 'Pescoço até')}
                </FormField>
                <FormField span={6}>
                  {fit('chestMinCm', 'Tórax a partir de')}
                </FormField>
                <FormField span={6}>{fit('chestMaxCm', 'Tórax até')}</FormField>
                <FormField span={6}>
                  {fit('backMinCm', 'Dorso a partir de')}
                </FormField>
                <FormField span={6}>{fit('backMaxCm', 'Dorso até')}</FormField>
              </>
            ) : null}
            <FormField>
              <Checkbox
                label="Variante ativa"
                checked={form.isActive}
                onCheckedChange={(checked) => set('isActive', checked)}
              />
            </FormField>
          </FormGrid>
        </fieldset>
        <div className="dialog-actions">
          <DialogClose>Cancelar</DialogClose>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar variante
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
