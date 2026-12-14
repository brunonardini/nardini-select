import { describe, expect, it } from 'vitest';

import {
  cancellationLines,
  cancellationMessage,
  cancelWarning,
  receiptLines,
  receiptMessage,
  receiveWarning,
} from './stock';

const titles = new Map([
  ['v1', 'Bola M'],
  ['v2', 'Shampoo'],
]);

describe('movements of a purchase', () => {
  it('receives one entry per item', () => {
    expect(
      receiptLines('p1', [{ movementId: 'm1', variantId: 'v1', quantity: 4 }]),
    ).toEqual([
      {
        id: 'm1',
        variantId: 'v1',
        quantity: 4,
        reason: 'compra',
        note: null,
        reversedMovementId: null,
        purchaseId: 'p1',
      },
    ]);
  });

  it('cancels each entry with its opposite', () => {
    expect(
      cancellationLines('p1', [
        { movementId: 'm2', entryId: 'm1', variantId: 'v1', quantity: 4 },
      ]),
    ).toEqual([
      {
        id: 'm2',
        variantId: 'v1',
        quantity: -4,
        reason: 'estorno',
        note: null,
        reversedMovementId: 'm1',
        purchaseId: 'p1',
      },
    ]);
  });

  it('names every variant that keeps a purchase from being cancelled', () => {
    expect(
      cancellationMessage(
        {
          kind: 'below_zero',
          variants: [
            { variantId: 'v1', balance: 1 },
            { variantId: 'v2', balance: 0 },
            { variantId: 'v3', balance: 2 },
          ],
        },
        titles,
      ),
    ).toBe(
      'O cancelamento deixaria o saldo negativo: Bola M (1 unidade em estoque); Shampoo (sem estoque); Produto (2 unidades em estoque).',
    );
    expect(cancellationMessage({ kind: 'already_reversed' }, titles)).toBe(
      'Não foi possível cancelar a compra. Recarregue a página.',
    );
  });

  it('names the variants whose balance would pass the limit', () => {
    expect(
      receiptMessage(
        {
          kind: 'above_max',
          variants: [{ variantId: 'v1', balance: 999_999 }],
        },
        titles,
      ),
    ).toBe(
      'O saldo passaria de 1.000.000 de unidades: Bola M (999.999 unidades em estoque).',
    );
    expect(receiptMessage({ kind: 'variant' }, titles)).toBe(
      'Não foi possível receber a compra. Recarregue a página.',
    );
  });

  it('says how many units a confirmation moves', () => {
    expect(receiveWarning(12, 2)).toContain('12 unidades (2 itens)');
    expect(cancelWarning(1, 1)).toContain('1 unidade (1 item)');
  });
});
