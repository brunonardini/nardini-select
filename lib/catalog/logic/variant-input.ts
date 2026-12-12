import { z } from 'zod';

import { digitsOnly, isGtin, isSku, normalizeSku } from './codes';
import { parseDecimal } from './numbers';
import { isSizeOption, OPTION_VALUE_MAX } from './options';
import { fold, tidy } from './text';
import { hasComponents, hasFit, type ProductType } from './types';

const VARIANT_LIMIT = 100;
const PRICE_MAX_CENTS = 10_000_000;
export const NET_CONTENT_UNITS = [
  { value: 'g', label: 'gramas' },
  { value: 'ml', label: 'mililitros' },
] as const;

/** A kit is sold as one unit, so it has a single variant. */
export function variantLimit(type: ProductType): number {
  return hasComponents(type) ? 1 : VARIANT_LIMIT;
}

const field = z.string().max(40);

const FIT_KEYS = [
  'neckMinCm',
  'neckMaxCm',
  'chestMinCm',
  'chestMaxCm',
  'backMinCm',
  'backMaxCm',
] as const;

/** Structure only. Messages for staff come from `checkVariantInput`. */
export const variantInputSchema = z.object({
  productId: z.uuid(),
  version: z.number().int().min(1),
  variantId: z.uuid().nullable(),
  optionValues: z.record(z.uuid(), z.string().max(200)),
  sku: field,
  gtin: field,
  priceCents: z.number().int().nullable(),
  unitsPerPack: field,
  netContent: field,
  netContentUnit: field,
  dogWeightMinKg: field,
  dogWeightMaxKg: field,
  lengthCm: field,
  widthCm: field,
  heightCm: field,
  capacityMl: field,
  shippingWeightG: field,
  boxLengthMm: field,
  boxWidthMm: field,
  boxHeightMm: field,
  isActive: z.boolean(),
  fit: z.object(
    Object.fromEntries(FIT_KEYS.map((key) => [key, field])) as Record<
      (typeof FIT_KEYS)[number],
      typeof field
    >,
  ),
});

export type VariantInput = z.infer<typeof variantInputSchema>;

type VariantFit = Record<(typeof FIT_KEYS)[number], number | null>;

export type VariantValues = {
  optionValues: { optionId: string; value: string }[];
  sku: string | null;
  gtin: string | null;
  priceCents: number;
  unitsPerPack: number;
  netContent: number | null;
  netContentUnit: 'g' | 'ml' | null;
  dogWeightMinKg: number | null;
  dogWeightMaxKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  capacityMl: number | null;
  shippingWeightG: number | null;
  boxLengthMm: number | null;
  boxWidthMm: number | null;
  boxHeightMm: number | null;
  isActive: boolean;
  /** Null for types without body measurements. */
  fit: VariantFit | null;
};

export type VariantContext = {
  productType: ProductType;
  options: readonly { id: string; name: string }[];
  /** Option values of the product's other variants, by option id. */
  others: readonly Record<string, string>[];
  /** Variants the product has now. */
  count: number;
  isNew: boolean;
};

/** “Tamanho: M · Cor: Azul”, or “Variante única” without options. */
export function variantTitle(
  options: readonly { id: string; name: string }[],
  values: Record<string, string>,
): string {
  if (options.length === 0) return 'Variante única';
  return options
    .map((option) => `${option.name}: ${values[option.id] ?? '—'}`)
    .join(' · ');
}

/** Checks a variant save and returns normalized values, or an error per field. */
export function checkVariantInput(
  input: VariantInput,
  context: VariantContext,
):
  | { ok: true; values: VariantValues }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const fail = (key: string, message: string) => {
    errors[key] ??= message;
  };
  const number = (
    key: string,
    raw: string,
    range: [number, number],
    places: number,
    message: string,
  ): number | null => {
    const value = parseDecimal(raw, places);
    if (value === null) return null;
    if (value === undefined || value < range[0] || value > range[1]) {
      fail(key, message);
      return null;
    }
    return value;
  };
  const pair = (
    minKey: string,
    maxKey: string,
    min: number | null,
    max: number | null,
  ) => {
    if (min !== null && max !== null && min > max) {
      fail(maxKey, 'O máximo vem depois do mínimo.');
    } else if ((min === null) !== (max === null)) {
      fail(min === null ? minKey : maxKey, 'Informe o mínimo e o máximo.');
    }
  };

  const limit = variantLimit(context.productType);
  if (context.isNew && context.count >= limit) {
    fail(
      'form',
      limit === 1
        ? 'Um kit tem uma variante só, com o preço do kit.'
        : `Um produto tem no máximo ${limit} variantes.`,
    );
  }

  const optionValues = context.options.map((option) => {
    const value = tidy(input.optionValues[option.id] ?? '');
    if (!value || value.length > OPTION_VALUE_MAX) {
      fail(
        `optionValues.${option.id}`,
        `Informe ${option.name} com até ${OPTION_VALUE_MAX} caracteres.`,
      );
    }
    return { optionId: option.id, value };
  });
  const combination = (values: Record<string, string>) =>
    context.options
      .map((option) => fold(tidy(values[option.id] ?? '')))
      .join('\u0000');
  const mine = combination(
    Object.fromEntries(optionValues.map((item) => [item.optionId, item.value])),
  );
  if (context.others.some((other) => combination(other) === mine)) {
    fail(
      'optionValues',
      context.options.length === 0
        ? 'Cadastre uma opção, como Tamanho, para ter mais de uma variante.'
        : 'Já existe uma variante com estas opções.',
    );
  }

  const sku = normalizeSku(input.sku) || null;
  if (sku && !isSku(sku)) {
    fail('sku', 'Use até 40 letras, números, pontos, hífens ou sublinhados.');
  }
  const gtin = digitsOnly(input.gtin) || null;
  if (input.gtin.trim() && (!gtin || !isGtin(gtin))) {
    fail(
      'gtin',
      'Informe um código de barras válido (8, 12, 13 ou 14 dígitos).',
    );
  }

  const priceCents = input.priceCents;
  if (priceCents === null) {
    fail('priceCents', 'Informe o preço.');
  } else if (priceCents < 1 || priceCents > PRICE_MAX_CENTS) {
    fail('priceCents', 'Informe um preço de R$ 0,01 a R$ 100.000,00.');
  }

  const unitsPerPack =
    number(
      'unitsPerPack',
      input.unitsPerPack,
      [1, 1_000],
      0,
      'Informe de 1 a 1.000 unidades.',
    ) ?? 1;
  const netContent = number(
    'netContent',
    input.netContent,
    [1, 1_000_000],
    0,
    'Informe um número inteiro, até 1.000.000.',
  );
  const unit = NET_CONTENT_UNITS.find(
    (item) => item.value === input.netContentUnit,
  );
  const netContentUnit = netContent !== null && unit ? unit.value : null;
  if (netContent !== null && !unit)
    fail('netContentUnit', 'Escolha gramas ou mililitros.');

  const dogWeightMinKg = number(
    'dogWeightMinKg',
    input.dogWeightMinKg,
    [0, 200],
    1,
    'Informe de 0 a 200 kg, com até 1 casa decimal.',
  );
  const dogWeightMaxKg = number(
    'dogWeightMaxKg',
    input.dogWeightMaxKg,
    [0, 200],
    1,
    'Informe de 0 a 200 kg, com até 1 casa decimal.',
  );
  pair('dogWeightMinKg', 'dogWeightMaxKg', dogWeightMinKg, dogWeightMaxKg);
  if (
    context.options.some((option) => isSizeOption(option.name)) &&
    dogWeightMinKg === null &&
    dogWeightMaxKg === null
  ) {
    fail(
      'dogWeightMinKg',
      'Com a opção Tamanho, informe o peso do cão que a variante atende.',
    );
  }

  const size = (
    key: keyof VariantInput,
    max: number,
    places: number,
    message: string,
  ) =>
    number(key, input[key] as string, [places ? 0.1 : 1, max], places, message);
  const lengthCm = size(
    'lengthCm',
    1_000,
    1,
    'Informe até 1.000 cm, com 1 casa decimal.',
  );
  const widthCm = size(
    'widthCm',
    1_000,
    1,
    'Informe até 1.000 cm, com 1 casa decimal.',
  );
  const heightCm = size(
    'heightCm',
    1_000,
    1,
    'Informe até 1.000 cm, com 1 casa decimal.',
  );
  const capacityMl = size(
    'capacityMl',
    100_000,
    0,
    'Informe mililitros inteiros, até 100.000.',
  );
  const shippingWeightG = size(
    'shippingWeightG',
    100_000,
    0,
    'Informe gramas inteiros, até 100.000.',
  );
  const boxLengthMm = size(
    'boxLengthMm',
    3_000,
    0,
    'Informe milímetros inteiros, até 3.000.',
  );
  const boxWidthMm = size(
    'boxWidthMm',
    3_000,
    0,
    'Informe milímetros inteiros, até 3.000.',
  );
  const boxHeightMm = size(
    'boxHeightMm',
    3_000,
    0,
    'Informe milímetros inteiros, até 3.000.',
  );

  let fit: VariantFit | null = null;
  if (hasFit(context.productType)) {
    const read = (key: (typeof FIT_KEYS)[number]) =>
      number(
        `fit.${key}`,
        input.fit[key],
        [0, 300],
        1,
        'Informe de 0 a 300 cm, com até 1 casa decimal.',
      );
    fit = Object.fromEntries(
      FIT_KEYS.map((key) => [key, read(key)]),
    ) as VariantFit;
    pair('fit.neckMinCm', 'fit.neckMaxCm', fit.neckMinCm, fit.neckMaxCm);
    pair('fit.chestMinCm', 'fit.chestMaxCm', fit.chestMinCm, fit.chestMaxCm);
    pair('fit.backMinCm', 'fit.backMaxCm', fit.backMinCm, fit.backMaxCm);
  }

  if (Object.keys(errors).length > 0 || priceCents === null) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    values: {
      optionValues,
      sku,
      gtin,
      priceCents,
      unitsPerPack,
      netContent,
      netContentUnit,
      dogWeightMinKg,
      dogWeightMaxKg,
      lengthCm,
      widthCm,
      heightCm,
      capacityMl,
      shippingWeightG,
      boxLengthMm,
      boxWidthMm,
      boxHeightMm,
      isActive: input.isActive,
      fit,
    },
  };
}
