import type { ProductDetail } from '@/lib/catalog/io/products';
import type { VariantRow } from '@/lib/catalog/io/variants';

export const PRODUCT_ID = 'a1d60000-0000-4000-8000-000000000001';
export const SIZE_ID = 'a1d40000-0000-4000-8000-000000000001';

const emptyFit = {
  neckMinCm: '',
  neckMaxCm: '',
  chestMinCm: '',
  chestMaxCm: '',
  backMinCm: '',
  backMaxCm: '',
};

export function variant(
  changes: Partial<VariantRow['form']> = {},
  id = 'v1',
): VariantRow {
  return {
    id,
    title: 'Tamanho: M',
    form: {
      optionValues: { [SIZE_ID]: 'M' },
      sku: 'BOLA-M',
      gtin: '',
      priceCents: 5990,
      unitsPerPack: '1',
      netContent: '',
      netContentUnit: '',
      dogWeightMinKg: '10',
      dogWeightMaxKg: '25',
      lengthCm: '',
      widthCm: '',
      heightCm: '',
      capacityMl: '',
      shippingWeightG: '300',
      boxLengthMm: '',
      boxWidthMm: '',
      boxHeightMm: '',
      isActive: true,
      fit: emptyFit,
      ...changes,
    },
  };
}

export function product(
  changes: Partial<ProductDetail['form']> = {},
  extra: Partial<ProductDetail> = {},
): ProductDetail {
  return {
    id: PRODUCT_ID,
    version: 4,
    status: 'draft',
    activatedAt: null,
    updatedAt: '2026-12-01T12:00:00.000Z',
    variants: [variant()],
    components: [],
    images: [],
    checklist: [],
    ...extra,
    form: {
      id: PRODUCT_ID,
      version: 4,
      name: 'Bifinho de frango',
      slug: 'bifinho-de-frango',
      brandId: 'b1',
      categoryId: 'c1',
      productType: 'alimento',
      description: '',
      curatorNote: '',
      material: '',
      countryOfOrigin: '',
      care: '',
      mapaRegistration: '',
      madeToOrder: false,
      leadTimeDays: '',
      returnable: true,
      options: [{ id: SIZE_ID, name: 'Tamanho' }],
      facets: { porte: ['mini'] },
      label: {
        classification: '',
        composition: 'Frango.',
        manufacturerName: '',
        manufacturerCnpj: '',
        usageNotes: '',
        storageAfterOpening: '',
        storageAfterOpeningHours: '',
        energyKcalPerKg: '',
        yieldDays: '',
        warnings: '',
      },
      nutrients: [{ key: 'umidade', value: '100' }],
      dosage: [
        {
          weightMinKg: '0',
          weightMaxKg: '10',
          amountMin: '1',
          amountMax: '2',
          amountUnit: 'unidade',
          lifeStage: '',
        },
      ],
      personalization: [],
      ...changes,
    },
  };
}
