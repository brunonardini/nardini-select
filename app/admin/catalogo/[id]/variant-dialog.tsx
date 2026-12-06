'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import { Dialog, DialogClose } from '@/components/dialog/dialog';
import { FormField, FormGrid } from '@/components/form-grid/form-grid';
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
    extra: { description?: string; numeric?: boolean } = {},
  ) => (
    <TextField
      id={`variant-${key}`}
      label={label}
      value={form[key]}
      onChange={(event) => set(key, event.target.value)}
      inputMode={extra.numeric ? 'decimal' : undefined}
      description={extra.description}
      error={errors[key]}
      autoComplete="off"
    />
  );
  const fit = (key: keyof VariantForm['fit'], label: string) => (
    <TextField
      id={`variant-fit-${key}`}
      label={label}
      value={form.fit[key]}
      onChange={(event) =>
        set('fit', { ...form.fit, [key]: event.target.value })
      }
      inputMode="decimal"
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
        className="dialog-form variant-form"
        onSubmit={submit}
        noValidate
        onKeyDown={enterToNextField}
      >
        {errors.form || errors.optionValues ? (
          <Alert variant="danger" icon="error" title="Revise a variante.">
            {errors.form ?? errors.optionValues}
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
              {text('unitsPerPack', 'Unidades por embalagem', {
                numeric: true,
              })}
            </FormField>
            <FormField span={6}>
              {text('netContent', 'Conteúdo líquido por unidade', {
                numeric: true,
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
              {text('dogWeightMinKg', 'Peso do cão a partir de (kg)', {
                numeric: true,
                description: sized
                  ? 'Obrigatório com a opção Tamanho.'
                  : undefined,
              })}
            </FormField>
            <FormField span={6}>
              {text('dogWeightMaxKg', 'Peso do cão até (kg)', {
                numeric: true,
              })}
            </FormField>
            <FormField span={4}>
              {text('lengthCm', 'Comprimento (cm)', { numeric: true })}
            </FormField>
            <FormField span={4}>
              {text('widthCm', 'Largura (cm)', { numeric: true })}
            </FormField>
            <FormField span={4}>
              {text('heightCm', 'Altura (cm)', { numeric: true })}
            </FormField>
            <FormField span={6}>
              {text('capacityMl', 'Capacidade (ml)', { numeric: true })}
            </FormField>
            <FormField span={6}>
              {text('shippingWeightG', 'Peso para envio (g)', {
                numeric: true,
              })}
            </FormField>
            <FormField span={4}>
              {text('boxLengthMm', 'Caixa: comprimento (mm)', {
                numeric: true,
              })}
            </FormField>
            <FormField span={4}>
              {text('boxWidthMm', 'Caixa: largura (mm)', { numeric: true })}
            </FormField>
            <FormField span={4}>
              {text('boxHeightMm', 'Caixa: altura (mm)', { numeric: true })}
            </FormField>
            {hasFit(productType) ? (
              <>
                <FormField span={6}>
                  {fit('neckMinCm', 'Pescoço a partir de (cm)')}
                </FormField>
                <FormField span={6}>
                  {fit('neckMaxCm', 'Pescoço até (cm)')}
                </FormField>
                <FormField span={6}>
                  {fit('chestMinCm', 'Tórax a partir de (cm)')}
                </FormField>
                <FormField span={6}>
                  {fit('chestMaxCm', 'Tórax até (cm)')}
                </FormField>
                <FormField span={6}>
                  {fit('backMinCm', 'Dorso a partir de (cm)')}
                </FormField>
                <FormField span={6}>
                  {fit('backMaxCm', 'Dorso até (cm)')}
                </FormField>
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
