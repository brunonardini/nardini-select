import { describe, expect, it } from 'vitest';

import {
  checkVariantInput,
  variantInputSchema,
  variantTitle,
  type VariantContext,
  type VariantInput,
} from './variant-input';

const PRODUCT = 'a1d60000-0000-4000-8000-000000000001';
const SIZE = 'a1d40000-0000-4000-8000-000000000001';
const COLOR = 'a1d40000-0000-4000-8000-000000000002';

const fit = {
  neckMinCm: '',
  neckMaxCm: '',
  chestMinCm: '',
  chestMaxCm: '',
  backMinCm: '',
  backMaxCm: '',
};

function input(changes: Partial<VariantInput> = {}): VariantInput {
  return {
    productId: PRODUCT,
    version: 2,
    variantId: null,
    optionValues: { [SIZE]: ' M ', [COLOR]: 'Azul' },
    sku: ' ph-m-az ',
    gtin: '7891000315507',
    priceCents: 12990,
    unitsPerPack: '',
    netContent: '',
    netContentUnit: '',
    dogWeightMinKg: '10',
    dogWeightMaxKg: '25',
    lengthCm: '',
    widthCm: '',
    heightCm: '',
    capacityMl: '',
    shippingWeightG: '180',
    boxLengthMm: '200',
    boxWidthMm: '150',
    boxHeightMm: '50',
    isActive: true,
    fit,
    ...changes,
  };
}

const context: VariantContext = {
  productType: 'vestivel',
  options: [
    { id: SIZE, name: 'Tamanho' },
    { id: COLOR, name: 'Cor' },
  ],
  others: [{ [SIZE]: 'P', [COLOR]: 'Azul' }],
  count: 1,
  isNew: true,
};

describe('variant input', () => {
  it('names a variant by its option values', () => {
    expect(variantTitle(context.options, { [SIZE]: 'M' })).toBe(
      'Tamanho: M · Cor: —',
    );
    expect(variantTitle([], {})).toBe('Variante única');
    expect(variantInputSchema.safeParse(input()).success).toBe(true);
  });

  it('normalizes a wearable variant with its measurements', () => {
    const result = checkVariantInput(
      input({
        fit: { ...fit, neckMinCm: '30', neckMaxCm: '40,5' },
        netContent: '500',
        netContentUnit: 'g',
        lengthCm: '20,5',
        capacityMl: '300',
        unitsPerPack: '2',
      }),
      context,
    );
    expect(result).toEqual({
      ok: true,
      values: {
        optionValues: [
          { optionId: SIZE, value: 'M' },
          { optionId: COLOR, value: 'Azul' },
        ],
        sku: 'PH-M-AZ',
        gtin: '7891000315507',
        priceCents: 12990,
        unitsPerPack: 2,
        netContent: 500,
        netContentUnit: 'g',
        dogWeightMinKg: 10,
        dogWeightMaxKg: 25,
        lengthCm: 20.5,
        widthCm: null,
        heightCm: null,
        capacityMl: 300,
        shippingWeightG: 180,
        boxLengthMm: 200,
        boxWidthMm: 150,
        boxHeightMm: 50,
        isActive: true,
        fit: {
          neckMinCm: 30,
          neckMaxCm: 40.5,
          chestMinCm: null,
          chestMaxCm: null,
          backMinCm: null,
          backMaxCm: null,
        },
      },
    });
  });

  it('keeps a single variant without options or measurements', () => {
    const result = checkVariantInput(
      input({
        optionValues: {},
        sku: '',
        gtin: '',
        dogWeightMinKg: '',
        dogWeightMaxKg: '',
        netContentUnit: 'ml',
      }),
      { ...context, productType: 'higiene', options: [], others: [] },
    );
    expect(result.ok && result.values).toMatchObject({
      optionValues: [],
      sku: null,
      gtin: null,
      unitsPerPack: 1,
      netContentUnit: null,
      fit: null,
    });
  });

  it('reports every field it refuses', () => {
    const result = checkVariantInput(
      input({
        optionValues: { [COLOR]: 'a'.repeat(61) },
        sku: '-x',
        gtin: '123',
        priceCents: null,
        unitsPerPack: '0',
        netContent: '10',
        dogWeightMinKg: '30',
        dogWeightMaxKg: '20',
        lengthCm: '0',
        capacityMl: '1,5',
        fit: { ...fit, chestMinCm: '50', chestMaxCm: '40', backMaxCm: '30' },
      }),
      { ...context, count: 100, others: [{ [COLOR]: 'x' }] },
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        form: 'Um produto tem no máximo 100 variantes.',
        [`optionValues.${SIZE}`]: 'Informe Tamanho com até 60 caracteres.',
        [`optionValues.${COLOR}`]: 'Informe Cor com até 60 caracteres.',
        sku: 'Use até 40 letras, números, pontos, hífens ou sublinhados.',
        gtin: 'Informe um código de barras válido (8, 12, 13 ou 14 dígitos).',
        priceCents: 'Informe o preço.',
        unitsPerPack: 'Informe de 1 a 1.000 unidades.',
        netContentUnit: 'Escolha gramas ou mililitros.',
        dogWeightMaxKg: 'O máximo vem depois do mínimo.',
        lengthCm: 'Informe até 1.000 cm, com 1 casa decimal.',
        capacityMl: 'Informe mililitros inteiros, até 100.000.',
        'fit.chestMaxCm': 'O máximo vem depois do mínimo.',
        'fit.backMinCm': 'Informe o mínimo e o máximo.',
      },
    });
  });

  it('keeps a kit to a single variant', () => {
    const kit = {
      ...context,
      productType: 'kit' as const,
      options: [],
      others: [],
    };
    const values = input({ optionValues: {} });
    expect(checkVariantInput(values, { ...kit, count: 0 }).ok).toBe(true);
    expect(checkVariantInput(values, { ...kit, isNew: false }).ok).toBe(true);
    expect(checkVariantInput(values, kit)).toEqual({
      ok: false,
      errors: { form: 'Um kit tem uma variante só, com o preço do kit.' },
    });
  });

  it('refuses a repeated combination, a bad price and a size without dog weight', () => {
    expect(
      checkVariantInput(
        input({
          optionValues: { [SIZE]: 'p', [COLOR]: 'azul' },
          gtin: 'abc',
          priceCents: 0,
          dogWeightMinKg: '',
          dogWeightMaxKg: '',
        }),
        { ...context, isNew: false },
      ),
    ).toEqual({
      ok: false,
      errors: {
        optionValues: 'Já existe uma variante com estas opções.',
        gtin: 'Informe um código de barras válido (8, 12, 13 ou 14 dígitos).',
        priceCents: 'Informe um preço de R$ 0,01 a R$ 100.000,00.',
        dogWeightMinKg:
          'Com a opção Tamanho, informe o peso do cão que a variante atende.',
      },
    });
    expect(
      checkVariantInput(input({ optionValues: {}, dogWeightMaxKg: '' }), {
        ...context,
        productType: 'outro',
        options: [],
        others: [{}],
      }),
    ).toEqual({
      ok: false,
      errors: {
        optionValues:
          'Cadastre uma opção, como Tamanho, para ter mais de uma variante.',
        dogWeightMaxKg: 'Informe o mínimo e o máximo.',
      },
    });
  });
});
