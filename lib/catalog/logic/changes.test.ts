import { describe, expect, it } from 'vitest';

import { changedFields, duplicateName, PRODUCT_FIELDS } from './changes';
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

  it('names a copy within the limit', () => {
    expect(duplicateName('Peitoral H')).toBe('Cópia de Peitoral H');
    expect(duplicateName('a'.repeat(120))).toHaveLength(120);
    expect(duplicateName('ab cd', 12)).toBe('Cópia de ab');
  });
});
