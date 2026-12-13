import { z } from 'zod';

import { isCnpj, normalizeCnpj } from '@/lib/documents/logic/cnpj';

import { checkFacets, type FacetSelection } from './facets';
import { parseDecimal } from './numbers';
import { NUTRIENT_KEYS, type NutrientKey } from './nutrients';
import { checkOptions, type OptionInput } from './options';
import { isSlug, RESERVED_SLUGS, tidy } from './text';
import {
  classificationsFor,
  hasLabel,
  isProductType,
  type ProductType,
} from './types';

export const NAME_MAX = 120;
const LIFE_STAGES = ['filhote', 'adulto', 'senior'] as const;
export const AMOUNT_UNITS = [
  { value: 'g', label: 'gramas por dia' },
  { value: 'unidade', label: 'unidades por dia' },
] as const;
export const DOSAGE_MAX = 20;
export const PERSONALIZATION_MAX = 5;

const uuid = z.uuid();
const field = (max: number) => z.string().max(max);

/** Structure only. Messages for staff come from `checkProductInput`. */
export const productInputSchema = z.object({
  id: uuid,
  version: z.number().int().min(1),
  name: field(400),
  slug: field(200),
  brandId: field(64),
  categoryId: field(64),
  productType: field(40),
  confirmTypeChange: z.boolean(),
  description: field(20_000),
  curatorNote: field(4_000),
  material: field(400),
  countryOfOrigin: field(400),
  care: field(4_000),
  mapaRegistration: field(200),
  madeToOrder: z.boolean(),
  leadTimeDays: field(20),
  returnable: z.boolean(),
  options: z.array(z.object({ id: uuid.nullable(), name: field(200) })).max(3),
  facets: z.record(z.string().max(40), z.array(z.string().max(40)).max(20)),
  label: z.object({
    classification: field(40),
    composition: field(8_000),
    manufacturerName: field(400),
    manufacturerCnpj: field(40),
    usageNotes: field(4_000),
    storageAfterOpening: field(1_000),
    storageAfterOpeningHours: field(20),
    energyKcalPerKg: field(20),
    yieldDays: field(20),
    warnings: field(4_000),
  }),
  nutrients: z
    .array(z.object({ key: z.enum(NUTRIENT_KEYS), value: field(20) }))
    .max(NUTRIENT_KEYS.length),
  dosage: z
    .array(
      z.object({
        weightMinKg: field(20),
        weightMaxKg: field(20),
        amountMin: field(20),
        amountMax: field(20),
        amountUnit: field(20),
        lifeStage: field(20),
      }),
    )
    .max(DOSAGE_MAX),
  personalization: z
    .array(
      z.object({
        label: field(200),
        maxLength: field(20),
        required: z.boolean(),
      }),
    )
    .max(PERSONALIZATION_MAX),
});

export type ProductInput = z.infer<typeof productInputSchema>;

export type LabelValues = {
  classification: string | null;
  composition: string;
  manufacturerName: string | null;
  manufacturerCnpj: string | null;
  usageNotes: string | null;
  storageAfterOpening: string | null;
  storageAfterOpeningHours: number | null;
  energyKcalPerKg: number | null;
  yieldDays: number | null;
  warnings: string | null;
};

export type DosageRow = {
  weightMinKg: number;
  weightMaxKg: number;
  amountMin: number;
  amountMax: number;
  amountUnit: 'g' | 'unidade';
  lifeStage: (typeof LIFE_STAGES)[number] | null;
};

type PersonalizationField = {
  label: string;
  maxLength: number;
  required: boolean;
};

export type ProductValues = {
  name: string;
  slug: string;
  brandId: string;
  categoryId: string;
  productType: ProductType;
  description: string;
  curatorNote: string;
  material: string | null;
  countryOfOrigin: string | null;
  care: string | null;
  mapaRegistration: string | null;
  madeToOrder: boolean;
  leadTimeDays: number | null;
  returnable: boolean;
  options: OptionInput[];
  facets: FacetSelection;
  /** Null for types without label data. */
  label: LabelValues | null;
  nutrients: { key: NutrientKey; value: number }[];
  dosage: DosageRow[];
  personalization: PersonalizationField[];
};

/** What the save needs to know about the stored product. */
export type ProductContext = {
  productType: ProductType;
  /** Set once the product was ever active: slug and type freeze. */
  activatedAt: string | null;
  options: readonly { id: string; name: string }[];
  optionsInUse: ReadonlySet<string>;
  brandIds: ReadonlySet<string>;
  categoryIds: ReadonlySet<string>;
};

function optional(value: string, max: number): string | null | undefined {
  const text = value.trim();
  if (!text) return null;
  return text.length > max ? undefined : text;
}

function whole(
  raw: string,
  min: number,
  max: number,
): number | null | undefined {
  const value = parseDecimal(raw, 0);
  if (value == null) return value;
  return value < min || value > max ? undefined : value;
}

function decimal(
  raw: string,
  min: number,
  max: number,
  places: number,
): number | null | undefined {
  const value = parseDecimal(raw, places);
  if (value == null) return value;
  return value < min || value > max ? undefined : value;
}

/**
 * Checks a product save and returns normalized values, or an error per
 * field. Field keys match the form ids: `name`, `label.composition`,
 * `dosage.0.weightMinKg`…
 */
export function checkProductInput(
  input: ProductInput,
  context: ProductContext,
):
  | { ok: true; values: ProductValues; typeChanged: boolean }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const fail = (key: string, message: string) => {
    errors[key] ??= message;
  };

  const name = tidy(input.name);
  if (!name || name.length > NAME_MAX) {
    fail('name', `Informe um nome de até ${NAME_MAX} caracteres.`);
  }

  const slug = input.slug.trim();
  if (!isSlug(slug)) {
    fail('slug', 'Use letras minúsculas, números e hífens, até 80 caracteres.');
  } else if (RESERVED_SLUGS.includes(slug)) {
    fail('slug', 'Este endereço é reservado. Escolha outro.');
  }

  if (!context.brandIds.has(input.brandId))
    fail('brandId', 'Escolha uma marca.');
  if (!context.categoryIds.has(input.categoryId)) {
    fail('categoryId', 'Escolha uma categoria.');
  }

  const productType = isProductType(input.productType)
    ? input.productType
    : null;
  if (!productType) fail('productType', 'Escolha um tipo.');
  const typeChanged =
    productType !== null && productType !== context.productType;
  if (typeChanged && context.activatedAt) {
    fail('productType', 'O tipo só muda enquanto o produto é rascunho.');
  } else if (typeChanged && !input.confirmTypeChange) {
    fail('productType', 'Confirme a mudança de tipo.');
  }
  const type = productType ?? context.productType;

  const description = input.description.trim();
  if (description.length > 5_000)
    fail('description', 'Use até 5.000 caracteres.');
  const curatorNote = input.curatorNote.trim();
  if (curatorNote.length > 1_000)
    fail('curatorNote', 'Use até 1.000 caracteres.');

  const material = optional(input.material, 120);
  if (material === undefined) fail('material', 'Use até 120 caracteres.');
  const countryOfOrigin = optional(input.countryOfOrigin, 60);
  if (countryOfOrigin === undefined)
    fail('countryOfOrigin', 'Use até 60 caracteres.');
  const care = optional(input.care, 1_000);
  if (care === undefined) fail('care', 'Use até 1.000 caracteres.');
  const mapaRegistration = optional(input.mapaRegistration, 40);
  if (mapaRegistration === undefined)
    fail('mapaRegistration', 'Use até 40 caracteres.');

  const leadTimeDays = whole(input.leadTimeDays, 1, 60);
  if (leadTimeDays === undefined) {
    fail('leadTimeDays', 'Informe de 1 a 60 dias.');
  } else if (input.madeToOrder && leadTimeDays === null) {
    fail('leadTimeDays', 'Informe o prazo de produção, de 1 a 60 dias.');
  }

  const options = checkOptions(
    type,
    context.options,
    input.options,
    context.optionsInUse,
  );
  if (!options.ok) Object.assign(errors, options.errors);

  const facets = checkFacets(type, input.facets);
  if (!facets.ok) Object.assign(errors, facets.errors);

  let label: LabelValues | null = null;
  const nutrients: ProductValues['nutrients'] = [];
  const dosage: DosageRow[] = [];
  if (hasLabel(type)) {
    const raw = input.label;
    const classification = raw.classification || null;
    if (
      classification &&
      !classificationsFor(type).some((item) => item.value === classification)
    ) {
      fail('label.classification', 'Escolha uma classificação da lista.');
    }
    const composition = raw.composition.trim();
    if (composition.length > 3_000)
      fail('label.composition', 'Use até 3.000 caracteres.');
    const manufacturerName = optional(raw.manufacturerName, 120);
    if (manufacturerName === undefined) {
      fail('label.manufacturerName', 'Use até 120 caracteres.');
    }
    const manufacturerCnpj = normalizeCnpj(raw.manufacturerCnpj);
    if (manufacturerCnpj && !isCnpj(manufacturerCnpj)) {
      fail('label.manufacturerCnpj', 'Informe um CNPJ válido.');
    }
    const usageNotes = optional(raw.usageNotes, 1_000);
    if (usageNotes === undefined)
      fail('label.usageNotes', 'Use até 1.000 caracteres.');
    const storageAfterOpening = optional(raw.storageAfterOpening, 300);
    if (storageAfterOpening === undefined) {
      fail('label.storageAfterOpening', 'Use até 300 caracteres.');
    }
    const storageAfterOpeningHours = whole(
      raw.storageAfterOpeningHours,
      1,
      8_760,
    );
    if (storageAfterOpeningHours === undefined) {
      fail(
        'label.storageAfterOpeningHours',
        'Informe horas inteiras, até 8.760.',
      );
    }
    const energyKcalPerKg = whole(raw.energyKcalPerKg, 1, 10_000);
    if (energyKcalPerKg === undefined) {
      fail('label.energyKcalPerKg', 'Informe kcal por kg, até 10.000.');
    }
    const yieldDays = whole(raw.yieldDays, 1, 365);
    if (yieldDays === undefined)
      fail('label.yieldDays', 'Informe de 1 a 365 dias.');
    const warnings = optional(raw.warnings, 1_000);
    if (warnings === undefined)
      fail('label.warnings', 'Use até 1.000 caracteres.');
    label = {
      classification,
      composition,
      manufacturerName: manufacturerName ?? null,
      manufacturerCnpj: manufacturerCnpj || null,
      usageNotes: usageNotes ?? null,
      storageAfterOpening: storageAfterOpening ?? null,
      storageAfterOpeningHours: storageAfterOpeningHours ?? null,
      energyKcalPerKg: energyKcalPerKg ?? null,
      yieldDays: yieldDays ?? null,
      warnings: warnings ?? null,
    };

    const seenNutrients = new Set<string>();
    for (const nutrient of input.nutrients) {
      const value = decimal(nutrient.value, 0, 1_000_000, 2);
      if (value === undefined) {
        fail(
          `nutrients.${nutrient.key}`,
          'Informe um número, com até 2 casas decimais.',
        );
      } else if (value !== null && !seenNutrients.has(nutrient.key)) {
        nutrients.push({ key: nutrient.key, value });
      }
      seenNutrients.add(nutrient.key);
    }

    input.dosage.forEach((row, index) => {
      const key = `dosage.${index}`;
      let bad = false;
      const need = <T>(
        value: T | null | undefined,
        name: string,
        message: string,
      ) => {
        if (value === null || value === undefined) {
          fail(`${key}.${name}`, message);
          bad = true;
        }
        return value as T;
      };
      const weightMinKg = need(
        decimal(row.weightMinKg, 0, 200, 1),
        'weightMinKg',
        'Informe o peso, em kg.',
      );
      const weightMaxKg = need(
        decimal(row.weightMaxKg, 0, 200, 1),
        'weightMaxKg',
        'Informe o peso, em kg.',
      );
      const amountMin = need(
        decimal(row.amountMin, 0, 100_000, 1),
        'amountMin',
        'Informe a quantidade.',
      );
      const amountMax = need(
        decimal(row.amountMax, 0, 100_000, 1),
        'amountMax',
        'Informe a quantidade.',
      );
      const unit = need(
        AMOUNT_UNITS.find((item) => item.value === row.amountUnit),
        'amountUnit',
        'Escolha a unidade.',
      );
      const lifeStage = row.lifeStage
        ? need(
            LIFE_STAGES.find((stage) => stage === row.lifeStage),
            'lifeStage',
            'Escolha uma fase da lista.',
          )
        : null;
      if (bad) return;
      if (weightMinKg > weightMaxKg) {
        fail(`${key}.weightMaxKg`, 'O peso máximo vem depois do mínimo.');
      } else if (amountMin > amountMax) {
        fail(`${key}.amountMax`, 'A quantidade máxima vem depois da mínima.');
      } else {
        dosage.push({
          weightMinKg,
          weightMaxKg,
          amountMin,
          amountMax,
          amountUnit: unit.value,
          lifeStage,
        });
      }
    });
  }

  const personalization: PersonalizationField[] = [];
  input.personalization.forEach((item, index) => {
    const key = `personalization.${index}`;
    const fieldLabel = tidy(item.label);
    const maxLength = whole(item.maxLength, 1, 60);
    if (!fieldLabel || fieldLabel.length > 60) {
      fail(`${key}.label`, 'Informe um rótulo de até 60 caracteres.');
    }
    if (maxLength == null)
      fail(`${key}.maxLength`, 'Informe de 1 a 60 caracteres.');
    if (fieldLabel && fieldLabel.length <= 60 && maxLength != null) {
      personalization.push({
        label: fieldLabel,
        maxLength,
        required: item.required,
      });
    }
  });

  if (
    !productType ||
    !options.ok ||
    !facets.ok ||
    Object.keys(errors).length > 0
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    typeChanged,
    values: {
      name,
      slug,
      brandId: input.brandId,
      categoryId: input.categoryId,
      productType,
      description,
      curatorNote,
      material: material as string | null,
      countryOfOrigin: countryOfOrigin as string | null,
      care: care as string | null,
      mapaRegistration: mapaRegistration as string | null,
      madeToOrder: input.madeToOrder,
      leadTimeDays: input.madeToOrder ? (leadTimeDays as number | null) : null,
      returnable: input.returnable,
      options: options.options,
      facets: facets.facets,
      label,
      nutrients,
      dosage,
      personalization,
    },
  };
}
