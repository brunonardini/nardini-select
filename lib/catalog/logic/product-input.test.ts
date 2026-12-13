import { describe, expect, it } from 'vitest';

import {
  checkProductInput,
  productInputSchema,
  type ProductContext,
  type ProductInput,
} from './product-input';

const ID = 'a1d60000-0000-4000-8000-000000000001';
const BRAND = 'a1d50000-0000-4000-8000-000000000001';
const CATEGORY = 'a1d30000-0000-4000-8000-000000000002';
const SIZE = 'a1d40000-0000-4000-8000-000000000001';

const emptyLabel: ProductInput['label'] = {
  classification: '',
  composition: '',
  manufacturerName: '',
  manufacturerCnpj: '',
  usageNotes: '',
  storageAfterOpening: '',
  storageAfterOpeningHours: '',
  energyKcalPerKg: '',
  yieldDays: '',
  warnings: '',
};

function input(changes: Partial<ProductInput> = {}): ProductInput {
  return {
    id: ID,
    version: 3,
    name: ' Bifinho  de frango ',
    slug: 'bifinho-de-frango',
    brandId: BRAND,
    categoryId: CATEGORY,
    productType: 'alimento',
    confirmTypeChange: false,
    description: ' Desidratado. ',
    curatorNote: 'Um ingrediente só.',
    material: '',
    countryOfOrigin: 'Brasil',
    care: '',
    mapaRegistration: 'SP-12345',
    madeToOrder: false,
    leadTimeDays: '',
    returnable: true,
    options: [{ id: SIZE, name: 'Tamanho' }],
    facets: { porte: ['todos'] },
    label: { ...emptyLabel, composition: 'Frango.' },
    nutrients: [],
    dosage: [],
    personalization: [],
    ...changes,
  };
}

const context: ProductContext = {
  productType: 'alimento',
  activatedAt: null,
  options: [{ id: SIZE, name: 'Tamanho' }],
  optionsInUse: new Set([SIZE]),
  brandIds: new Set([BRAND]),
  categoryIds: new Set([CATEGORY]),
};

describe('productInputSchema', () => {
  it('accepts the form payload and refuses unknown nutrients', () => {
    expect(productInputSchema.safeParse(input()).success).toBe(true);
    expect(
      productInputSchema.safeParse(
        input({ nutrients: [{ key: 'chumbo' as 'umidade', value: '1' }] }),
      ).success,
    ).toBe(false);
  });
});

describe('checkProductInput', () => {
  it('normalizes a food product with label data', () => {
    const result = checkProductInput(
      input({
        label: {
          classification: 'petisco',
          composition: ' Frango. ',
          manufacturerName: 'Fábrica',
          manufacturerCnpj: '11.222.333/0001-81',
          usageNotes: 'Ofereça como petisco.',
          storageAfterOpening: 'Feche bem.',
          storageAfterOpeningHours: '72',
          energyKcalPerKg: '3500',
          yieldDays: '30',
          warnings: 'Não indicado para cães diabéticos.',
        },
        nutrients: [
          { key: 'proteina_bruta', value: '650,5' },
          { key: 'umidade', value: '' },
          { key: 'proteina_bruta', value: '1' },
        ],
        dosage: [
          {
            weightMinKg: '0',
            weightMaxKg: '10',
            amountMin: '1',
            amountMax: '2',
            amountUnit: 'unidade',
            lifeStage: '',
          },
          {
            weightMinKg: '10',
            weightMaxKg: '25,5',
            amountMin: '2',
            amountMax: '4',
            amountUnit: 'g',
            lifeStage: 'adulto',
          },
        ],
        madeToOrder: true,
        leadTimeDays: '7',
        returnable: false,
        personalization: [{ label: ' Nome ', maxLength: '12', required: true }],
      }),
      context,
    );
    expect(result).toEqual({
      ok: true,
      typeChanged: false,
      values: {
        name: 'Bifinho de frango',
        slug: 'bifinho-de-frango',
        brandId: BRAND,
        categoryId: CATEGORY,
        productType: 'alimento',
        description: 'Desidratado.',
        curatorNote: 'Um ingrediente só.',
        material: null,
        countryOfOrigin: 'Brasil',
        care: null,
        mapaRegistration: 'SP-12345',
        madeToOrder: true,
        leadTimeDays: 7,
        returnable: false,
        options: [{ id: SIZE, name: 'Tamanho' }],
        facets: { porte: ['todos'] },
        label: {
          classification: 'petisco',
          composition: 'Frango.',
          manufacturerName: 'Fábrica',
          manufacturerCnpj: '11222333000181',
          usageNotes: 'Ofereça como petisco.',
          storageAfterOpening: 'Feche bem.',
          storageAfterOpeningHours: 72,
          energyKcalPerKg: 3500,
          yieldDays: 30,
          warnings: 'Não indicado para cães diabéticos.',
        },
        nutrients: [{ key: 'proteina_bruta', value: 650.5 }],
        dosage: [
          {
            weightMinKg: 0,
            weightMaxKg: 10,
            amountMin: 1,
            amountMax: 2,
            amountUnit: 'unidade',
            lifeStage: null,
          },
          {
            weightMinKg: 10,
            weightMaxKg: 25.5,
            amountMin: 2,
            amountMax: 4,
            amountUnit: 'g',
            lifeStage: 'adulto',
          },
        ],
        personalization: [{ label: 'Nome', maxLength: 12, required: true }],
      },
    });
  });

  it('ignores label data and lead time for other types', () => {
    const result = checkProductInput(
      input({
        productType: 'brinquedo',
        confirmTypeChange: true,
        options: [],
        facets: {},
        label: { ...emptyLabel, manufacturerCnpj: 'x' },
        nutrients: [{ key: 'umidade', value: 'x' }],
        leadTimeDays: '5',
      }),
      { ...context, optionsInUse: new Set() },
    );
    expect(result.ok && result.typeChanged).toBe(true);
    expect(result.ok && result.values.label).toBeNull();
    expect(result.ok && result.values.nutrients).toEqual([]);
    expect(result.ok && result.values.leadTimeDays).toBeNull();
  });

  it('accepts a manufacturer CNPJ with letters', () => {
    const result = checkProductInput(
      input({
        label: { ...emptyLabel, manufacturerCnpj: '12.abc.345/01de-35' },
      }),
      context,
    );
    expect(result.ok && result.values.label?.manufacturerCnpj).toBe(
      '12ABC34501DE35',
    );
  });

  it('reports every field it refuses', () => {
    const long = (size: number) => 'a'.repeat(size + 1);
    const result = checkProductInput(
      input({
        name: ' ',
        slug: 'Com Espaço',
        brandId: 'x',
        categoryId: 'y',
        description: long(5_000),
        curatorNote: long(1_000),
        material: long(120),
        countryOfOrigin: long(60),
        care: long(1_000),
        mapaRegistration: long(40),
        leadTimeDays: '61',
        options: [{ id: null, name: 'Sabor' }],
        facets: { mastigacao: ['leve'] },
        label: {
          classification: 'floral',
          composition: long(3_000),
          manufacturerName: long(120),
          manufacturerCnpj: '11.222.333/0001-82',
          usageNotes: long(1_000),
          storageAfterOpening: long(300),
          storageAfterOpeningHours: '0',
          energyKcalPerKg: '1,5',
          yieldDays: '366',
          warnings: long(1_000),
        },
        nutrients: [
          { key: 'umidade', value: '1,234' },
          { key: 'umidade', value: 'x' },
          { key: 'fosforo', value: '2000000' },
        ],
        dosage: [
          {
            weightMinKg: '',
            weightMaxKg: 'x',
            amountMin: '',
            amountMax: '',
            amountUnit: 'kg',
            lifeStage: 'idoso',
          },
          {
            weightMinKg: '10',
            weightMaxKg: '5',
            amountMin: '1',
            amountMax: '2',
            amountUnit: 'g',
            lifeStage: '',
          },
          {
            weightMinKg: '1',
            weightMaxKg: '5',
            amountMin: '3',
            amountMax: '2',
            amountUnit: 'g',
            lifeStage: '',
          },
        ],
        personalization: [{ label: '', maxLength: '0', required: false }],
      }),
      { ...context, optionsInUse: new Set() },
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        name: 'Informe um nome de até 120 caracteres.',
        slug: 'Use letras minúsculas, números e hífens, até 80 caracteres.',
        brandId: 'Escolha uma marca.',
        categoryId: 'Escolha uma categoria.',
        description: 'Use até 5.000 caracteres.',
        curatorNote: 'Use até 1.000 caracteres.',
        material: 'Use até 120 caracteres.',
        countryOfOrigin: 'Use até 60 caracteres.',
        care: 'Use até 1.000 caracteres.',
        mapaRegistration: 'Use até 40 caracteres.',
        leadTimeDays: 'Informe de 1 a 60 dias.',
        'options.0':
          'Cada sabor é outro produto, porque o rótulo muda. Use Tamanho ou Embalagem.',
        'facets.mastigacao': 'Esta indicação não vale para o tipo.',
        'label.classification': 'Escolha uma classificação da lista.',
        'label.composition': 'Use até 3.000 caracteres.',
        'label.manufacturerName': 'Use até 120 caracteres.',
        'label.manufacturerCnpj': 'Informe um CNPJ válido.',
        'label.usageNotes': 'Use até 1.000 caracteres.',
        'label.storageAfterOpening': 'Use até 300 caracteres.',
        'label.storageAfterOpeningHours': 'Informe horas inteiras, até 8.760.',
        'label.energyKcalPerKg': 'Informe kcal por kg, até 10.000.',
        'label.yieldDays': 'Informe de 1 a 365 dias.',
        'label.warnings': 'Use até 1.000 caracteres.',
        'nutrients.umidade': 'Informe um número, com até 2 casas decimais.',
        'nutrients.fosforo': 'Informe um número, com até 2 casas decimais.',
        'dosage.0.weightMinKg': 'Informe o peso, em kg.',
        'dosage.0.weightMaxKg': 'Informe o peso, em kg.',
        'dosage.0.amountMin': 'Informe a quantidade.',
        'dosage.0.amountMax': 'Informe a quantidade.',
        'dosage.0.amountUnit': 'Escolha a unidade.',
        'dosage.0.lifeStage': 'Escolha uma fase da lista.',
        'dosage.1.weightMaxKg': 'O peso máximo vem depois do mínimo.',
        'dosage.2.amountMax': 'A quantidade máxima vem depois da mínima.',
        'personalization.0.label': 'Informe um rótulo de até 60 caracteres.',
        'personalization.0.maxLength': 'Informe de 1 a 60 caracteres.',
      },
    });
  });

  it('refuses a reserved slug, a missing type and a made-to-order item without lead time', () => {
    const result = checkProductInput(
      input({
        slug: 'novo',
        productType: 'remedio',
        madeToOrder: true,
        leadTimeDays: '',
      }),
      context,
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        slug: 'Este endereço é reservado. Escolha outro.',
        productType: 'Escolha um tipo.',
        leadTimeDays: 'Informe o prazo de produção, de 1 a 60 dias.',
      },
    });
  });

  it('asks to confirm a type change and freezes it once active', () => {
    const change = input({
      productType: 'bem-estar',
      facets: {},
      label: emptyLabel,
    });
    expect(checkProductInput(change, context)).toEqual({
      ok: false,
      errors: { productType: 'Confirme a mudança de tipo.' },
    });
    expect(
      checkProductInput(
        { ...change, confirmTypeChange: true },
        { ...context, activatedAt: '2026-12-01T00:00:00.000Z' },
      ),
    ).toEqual({
      ok: false,
      errors: { productType: 'O tipo só muda enquanto o produto é rascunho.' },
    });
  });

  it('fails on options or facets alone', () => {
    expect(checkProductInput(input({ options: [] }), context).ok).toBe(false);
    expect(
      checkProductInput(input({ facets: { porte: ['x'] } }), context).ok,
    ).toBe(false);
  });
});
