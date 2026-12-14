import { describe, expect, it } from 'vitest';

import type { StockVariant } from '@/lib/inventory/logic/balances-query';

import {
  checkPurchase,
  draftTotals,
  duplicatePurchase,
  purchaseChoices,
  purchaseInputSchema,
  type PurchaseInput,
} from './purchase-input';

const variant = (
  id: string,
  changes: Partial<StockVariant> = {},
): StockVariant => ({
  id,
  title: `Produto ${id}`,
  sku: null,
  searchText: '',
  productType: 'brinquedo',
  productStatus: 'active',
  isActive: true,
  ...changes,
});
const variants = [
  variant('active'),
  variant('draft', { productStatus: 'draft' }),
  variant('archived', { productStatus: 'archived' }),
  variant('inactive', { isActive: false }),
  variant('kit', { productType: 'kit' }),
];
const item = (
  changes: Partial<PurchaseInput['items'][number]> = {},
): PurchaseInput['items'][number] => ({
  variantId: 'active',
  quantity: '2',
  unitCostCents: 1000,
  ...changes,
});
const input = (changes: Partial<PurchaseInput> = {}): PurchaseInput => ({
  saved: null,
  supplierId: 's1',
  purchasedOn: '2026-12-13',
  documentNumber: '',
  note: '',
  freightCents: null,
  discountCents: null,
  items: [item()],
  ...changes,
});
const check = (
  changes: Partial<PurchaseInput> = {},
  context: Partial<Parameters<typeof checkPurchase>[1]> = {},
) =>
  checkPurchase(input(changes), {
    today: '2026-12-13',
    supplierExists: true,
    variants,
    savedVariantIds: [],
    ...context,
  });
const errors = (...args: Parameters<typeof check>) => {
  const result = check(...args);
  return result.ok ? {} : result.errors;
};

describe('checkPurchase', () => {
  it('returns the values to store, with empty texts and amounts filled in', () => {
    expect(
      check({
        documentNumber: ' NF  10 ',
        note: ' Entregar\ncedo ',
        items: [item(), item({ variantId: 'draft', unitCostCents: 0 })],
      }),
    ).toEqual({
      ok: true,
      values: {
        supplierId: 's1',
        purchasedOn: '2026-12-13',
        documentNumber: 'NF 10',
        note: 'Entregar\ncedo',
        freightCents: 0,
        discountCents: 0,
        items: [
          { variantId: 'active', quantity: 2, unitCostCents: 1000 },
          { variantId: 'draft', quantity: 2, unitCostCents: 0 },
        ],
      },
    });
    expect(check()).toMatchObject({
      values: { documentNumber: null, note: null },
    });
  });

  it('needs a known supplier and a date up to today', () => {
    expect(errors({}, { supplierExists: false })).toEqual({
      supplierId: 'Escolha um fornecedor da lista.',
    });
    expect(errors({ purchasedOn: '2026-12-14' })).toEqual({
      purchasedOn: 'A data da compra não pode ser no futuro.',
    });
    expect(errors({ purchasedOn: '' })).toEqual({
      purchasedOn: 'Informe a data da compra.',
    });
  });

  it('limits the texts', () => {
    expect(
      errors({ documentNumber: 'x'.repeat(61), note: 'x'.repeat(301) }),
    ).toEqual({
      documentNumber: 'O número tem no máximo 60 caracteres.',
      note: 'A observação tem no máximo 300 caracteres.',
    });
  });

  it('takes 1 to 100 items, each variant once', () => {
    expect(errors({ items: [] })).toEqual({
      items: 'Adicione pelo menos um item.',
    });
    const many = Array.from({ length: 101 }, (_, index) =>
      variant(`v${index}`),
    );
    const items = many.map(({ id }) => item({ variantId: id }));
    expect(errors({ items }, { variants: many })).toEqual({
      items: 'Uma compra tem no máximo 100 itens.',
    });
    expect(check({ items: items.slice(1) }, { variants: many }).ok).toBe(true);
    expect(errors({ items: [item(), item()] })).toEqual({
      'items.1.variantId':
        'Este produto já está em outro item. Some as quantidades.',
    });
  });

  it('adds only active variants of draft or active products', () => {
    for (const id of ['archived', 'inactive', 'kit', 'missing', '']) {
      expect(errors({ items: [item({ variantId: id })] }), id).toEqual({
        'items.0.variantId': 'Escolha um produto da lista.',
      });
    }
    for (const id of ['archived', 'inactive']) {
      expect(
        check({ items: [item({ variantId: id })] }, { savedVariantIds: [id] })
          .ok,
        id,
      ).toBe(true);
    }
  });

  it('limits quantity, unit cost, freight and discount', () => {
    for (const quantity of ['', '0', '10000', '1,5', '-1']) {
      expect(errors({ items: [item({ quantity })] }), quantity).toHaveProperty([
        'items.0.quantity',
      ]);
    }
    for (const unitCostCents of [null, -1, 10_000_001]) {
      expect(errors({ items: [item({ unitCostCents })] })).toHaveProperty([
        'items.0.unitCost',
      ]);
    }
    expect(
      check({
        freightCents: 10_000_000,
        items: [item({ quantity: '9999', unitCostCents: 10_000_000 })],
      }).ok,
    ).toBe(true);
    expect(errors({ freightCents: 10_000_001 })).toHaveProperty('freight');
    expect(errors({ freightCents: -1 })).toHaveProperty('freight');
    expect(check({ discountCents: 2000 }).ok).toBe(true);
    expect(errors({ discountCents: 2001 }).discount).toMatch(
      /^O desconto é no máximo o total dos itens: R\$\s20,00\.$/,
    );
    expect(errors({ discountCents: -1 })).toEqual({
      discount: 'Informe um valor positivo.',
    });
  });
});

describe('purchaseInputSchema', () => {
  it('accepts an unfinished form and lowercases ids', () => {
    const id = 'A1D10000-0000-4000-8000-000000000010';
    const parsed = purchaseInputSchema.parse(
      input({
        saved: { id, version: 1 },
        supplierId: '',
        items: [item({ variantId: '', unitCostCents: null })],
      }),
    );
    expect(parsed.saved?.id).toBe(id.toLowerCase());
    expect(
      purchaseInputSchema.safeParse(
        input({ supplierId: '', items: [item({ unitCostCents: 1.5 })] }),
      ).success,
    ).toBe(false);
  });
});

describe('purchaseChoices', () => {
  it('offers what can be bought now and what the purchase already has', () => {
    const values = (saved: string[]) =>
      purchaseChoices(variants, saved).map((choice) => choice.value);
    expect(values([])).toEqual(['active', 'draft']);
    expect(values(['inactive'])).toEqual(['active', 'draft', 'inactive']);
  });
});

describe('draftTotals', () => {
  it('counts an item only once it is complete', () => {
    expect(
      draftTotals({
        items: [
          item(),
          item({ quantity: 'x' }),
          item({ unitCostCents: null, quantity: '3' }),
        ],
        freightCents: 100,
        discountCents: null,
      }),
    ).toEqual({ units: 5, itemsCents: 2000, totalCents: 2100 });
    expect(
      draftTotals({ items: [], freightCents: null, discountCents: 5 }),
    ).toEqual({ units: 0, itemsCents: 0, totalCents: -5 });
  });
});

describe('duplicatePurchase', () => {
  it('copies all but the date, the document number and the note', () => {
    const source = {
      supplierId: 's1',
      purchasedOn: '2026-06-01',
      documentNumber: 'NF 10',
      note: 'Atrasou.',
      freightCents: 100,
      discountCents: 50,
      items: [{ variantId: 'v1', quantity: 2, unitCostCents: 10 }],
    };
    expect(duplicatePurchase(source, '2026-12-13')).toEqual({
      ...source,
      purchasedOn: '2026-12-13',
      documentNumber: null,
      note: null,
    });
  });
});
