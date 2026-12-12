import { describe, expect, it } from 'vitest';

import {
  changedFields,
  duplicateName,
  formLosses,
  PRODUCT_FIELDS,
  typeChangeLosses,
} from './changes';
import type { ProductValues } from './product-input';

const values: ProductValues = {
  name: 'Peitoral H',
  slug: 'peitoral-h',
  brandId: 'b',
  categoryId: 'c',
  productType: 'vestivel',
  description: '',
  curatorNote: '',
  material: null,
  countryOfOrigin: null,
  care: null,
  mapaRegistration: null,
  madeToOrder: false,
  leadTimeDays: null,
  returnable: true,
  options: [],
  facets: {},
  label: null,
  nutrients: [],
  dosage: [],
  personalization: [],
};

const NONE = { fit: false, components: false };

describe('product changes', () => {
  it('lists the fields that changed', () => {
    expect(changedFields(values, values)).toEqual([]);
    expect(
      changedFields(values, {
        ...values,
        name: 'Peitoral X',
        returnable: false,
        facets: { porte: ['mini'] },
      }),
    ).toEqual(['name', 'made_to_order', 'facets']);
    const everything: ProductValues = {
      name: 'x',
      slug: 'x',
      brandId: 'x',
      categoryId: 'x',
      productType: 'alimento',
      description: 'x',
      curatorNote: 'x',
      material: 'x',
      countryOfOrigin: 'x',
      care: 'x',
      mapaRegistration: 'x',
      madeToOrder: true,
      leadTimeDays: 1,
      returnable: false,
      options: [{ id: null, name: 'Tamanho' }],
      facets: { porte: ['mini'] },
      label: {
        classification: null,
        composition: '',
        manufacturerName: null,
        manufacturerCnpj: null,
        usageNotes: null,
        storageAfterOpening: null,
        storageAfterOpeningHours: null,
        energyKcalPerKg: null,
        yieldDays: null,
        warnings: null,
      },
      nutrients: [{ key: 'umidade', value: 1 }],
      dosage: [
        {
          weightMinKg: 0,
          weightMaxKg: 1,
          amountMin: 1,
          amountMax: 1,
          amountUnit: 'g',
          lifeStage: null,
        },
      ],
      personalization: [{ label: 'Nome', maxLength: 10, required: true }],
    };
    expect(changedFields(values, everything)).toEqual([...PRODUCT_FIELDS]);
  });

  it('names what a type change loses', () => {
    expect(
      typeChangeLosses('alimento', 'brinquedo', {
        label: true,
        fit: false,
        components: false,
        facets: { tipo_alimento: ['petisco'], porte: ['mini'], indicacao: [] },
      }),
    ).toEqual(['Rótulo e dosagem', 'Indicação: Tipo de alimento']);
    expect(
      typeChangeLosses('vestivel', 'outro', {
        label: false,
        fit: true,
        components: false,
        facets: {},
      }),
    ).toEqual(['Medidas do corpo das variantes']);
    expect(
      typeChangeLosses('alimento', 'bem-estar', {
        label: true,
        fit: true,
        components: false,
        facets: {},
      }),
    ).toEqual([]);
    expect(
      typeChangeLosses('outro', 'vestivel', {
        label: true,
        fit: true,
        components: false,
        facets: {},
      }),
    ).toEqual([]);
  });

  it('reads losses from the form', () => {
    const empty = {
      label: { composition: ' ' },
      nutrients: [{ value: '' }],
      dosage: [],
      facets: {},
    };
    expect(formLosses('alimento', 'outro', empty, NONE)).toEqual([]);
    expect(
      formLosses(
        'alimento',
        'outro',
        { ...empty, label: { composition: 'x' } },
        NONE,
      ),
    ).toEqual(['Rótulo e dosagem']);
    expect(
      formLosses(
        'alimento',
        'outro',
        { ...empty, nutrients: [{ value: '1' }] },
        NONE,
      ),
    ).toEqual(['Rótulo e dosagem']);
    expect(
      formLosses('alimento', 'outro', { ...empty, dosage: [{}] }, NONE),
    ).toEqual(['Rótulo e dosagem']);
    expect(
      formLosses('vestivel', 'outro', empty, { fit: true, components: false }),
    ).toEqual(['Medidas do corpo das variantes']);
  });

  it('names the components a kit loses', () => {
    const data = { label: false, fit: false, components: true, facets: {} };
    expect(typeChangeLosses('kit', 'outro', data)).toEqual([
      'Componentes do kit',
    ]);
    expect(typeChangeLosses('outro', 'kit', data)).toEqual([]);
    expect(
      typeChangeLosses('kit', 'outro', { ...data, components: false }),
    ).toEqual([]);
  });

  it('names a copy within the limit', () => {
    expect(duplicateName('Peitoral H')).toBe('Cópia de Peitoral H');
    expect(duplicateName('a'.repeat(120))).toHaveLength(120);
    expect(duplicateName('ab cd', 12)).toBe('Cópia de ab');
  });
});
