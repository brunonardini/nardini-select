import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';

/** A saved draft for component tests. */
export const draft: PurchaseDetail = {
  id: 'p1',
  version: 2,
  status: 'draft',
  supplierId: 's1',
  supplier: 'Campo Manso',
  purchasedOn: '2026-12-01',
  documentNumber: 'NF 10',
  note: null,
  freightCents: 500,
  discountCents: 0,
  items: [
    {
      variantId: 'v1',
      title: 'Bola M',
      sku: 'BOLA-M',
      quantity: 3,
      unitCostCents: 1000,
    },
    {
      variantId: 'v2',
      title: 'Shampoo',
      sku: null,
      quantity: 1,
      unitCostCents: 0,
    },
  ],
  created: { at: '2026-12-01T12:00:00.000Z', by: 'Admin' },
  received: null,
  cancelled: null,
};
