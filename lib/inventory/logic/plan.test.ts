import { describe, expect, it } from 'vitest';

import {
  isStockable,
  movementErrors,
  planMovements,
  planReversal,
  reversalMessage,
  type LedgerLine,
  type StoredMovement,
} from './plan';

const AUTHOR = 'author';
const line = (changes: Partial<LedgerLine> = {}): LedgerLine => ({
  id: 'm1',
  variantId: 'v1',
  quantity: 5,
  reason: 'ajuste',
  note: null,
  reversedMovementId: null,
  purchaseId: null,
  ...changes,
});
const stored = (changes: Partial<StoredMovement> = {}): StoredMovement => ({
  id: 'm1',
  variantId: 'v1',
  quantity: 5,
  reason: 'ajuste',
  authorId: AUTHOR,
  ...changes,
});

function plan(
  lines: LedgerLine[],
  context: Partial<Parameters<typeof planMovements>[0]> = {},
) {
  return planMovements({
    lines,
    authorId: AUTHOR,
    variants: [
      { id: 'v1', productType: 'alimento' },
      { id: 'v2', productType: 'brinquedo' },
      { id: 'kit', productType: 'kit' },
    ],
    balances: new Map([['v1', 3]]),
    stored: [],
    reversedIds: new Set(),
    ...context,
  });
}

describe('planMovements', () => {
  it('adds entries and exits, from zero when there is no balance yet', () => {
    expect(
      plan([
        line(),
        line({ id: 'm2', variantId: 'v2', quantity: 2 }),
        line({ id: 'm3', variantId: 'v1', quantity: -8 }),
      ]),
    ).toEqual({
      kind: 'record',
      movements: [
        { ...line(), balanceAfter: 8 },
        {
          ...line({ id: 'm2', variantId: 'v2', quantity: 2 }),
          balanceAfter: 2,
        },
        { ...line({ id: 'm3', quantity: -8 }), balanceAfter: 0 },
      ],
      balances: [
        { variantId: 'v1', quantity: 0 },
        { variantId: 'v2', quantity: 2 },
      ],
    });
  });

  it('refuses everything when any balance would go below zero', () => {
    expect(
      plan([
        line({ quantity: -4 }),
        line({ id: 'm2', variantId: 'v2', quantity: -1 }),
      ]),
    ).toEqual({
      kind: 'refused',
      refusal: {
        kind: 'below_zero',
        variants: [
          { variantId: 'v1', balance: 3 },
          { variantId: 'v2', balance: 0 },
        ],
      },
    });
  });

  it('accepts a balance of exactly 1,000,000 and nothing above it', () => {
    const balances = new Map([['v1', 999_995]]);
    expect(plan([line()], { balances }).kind).toBe('record');
    expect(plan([line({ quantity: 6 })], { balances })).toEqual({
      kind: 'refused',
      refusal: {
        kind: 'above_max',
        variants: [{ variantId: 'v1', balance: 999_995 }],
      },
    });
  });

  it('writes nothing for a movement that is already stored', () => {
    expect(plan([line()], { stored: [stored()] })).toEqual({ kind: 'repeat' });
  });

  it('refuses an id that belongs to a different movement', () => {
    const conflict = { kind: 'refused', refusal: { kind: 'conflict' } };
    for (const changes of [
      { authorId: 'other' },
      { authorId: null },
      { variantId: 'v2' },
      { quantity: 6 },
      { reason: 'outro' },
    ]) {
      expect(plan([line()], { stored: [stored(changes)] })).toEqual(conflict);
    }
    expect(plan([line(), line({ id: 'm2' })], { stored: [stored()] })).toEqual(
      conflict,
    );
    expect(plan([line(), line()])).toEqual(conflict);
  });

  it('refuses a kit and a variant that does not exist', () => {
    const refusal = { kind: 'refused', refusal: { kind: 'variant' } };
    expect(plan([line({ variantId: 'kit' })])).toEqual(refusal);
    expect(plan([line({ variantId: 'gone' })])).toEqual(refusal);
    expect(isStockable('kit')).toBe(false);
  });

  it('reverses a movement once', () => {
    const reversal = line({
      quantity: -3,
      reason: 'estorno',
      reversedMovementId: 'old',
    });
    expect(plan([reversal]).kind).toBe('record');
    const twice = { kind: 'refused', refusal: { kind: 'already_reversed' } };
    expect(plan([reversal], { reversedIds: new Set(['old']) })).toEqual(twice);
    expect(plan([reversal, { ...reversal, id: 'm2' }])).toEqual(twice);
  });
});

describe('planReversal', () => {
  it('cancels a manual movement with the opposite quantity', () => {
    expect(planReversal('m2', stored())).toEqual({
      ok: true,
      line: line({
        id: 'm2',
        quantity: -5,
        reason: 'estorno',
        reversedMovementId: 'm1',
      }),
    });
  });

  it('refuses a missing movement and one made by the system', () => {
    expect(planReversal('m2', null)).toMatchObject({ ok: false });
    expect(planReversal('m2', stored({ reason: 'compra' })).ok).toBe(false);
    expect(planReversal('m2', stored({ reason: 'estorno' }))).toEqual({
      ok: false,
      message: 'Só um movimento lançado à mão pode ser estornado.',
    });
  });
});

describe('refusal messages', () => {
  const below = (balance: number) => ({
    kind: 'below_zero' as const,
    variants: [{ variantId: 'v1', balance }],
  });
  const above = {
    kind: 'above_max' as const,
    variants: [{ variantId: 'v1', balance: 1_000_000 }],
  };

  it('says how many units exist when an exit is refused', () => {
    expect(movementErrors(below(3))).toEqual({
      quantity:
        'Há 3 unidades em estoque. Registre a entrada que falta ou reduza a quantidade.',
    });
    expect(movementErrors(below(0))).toEqual({
      quantity: 'Não há unidades em estoque. Registre a entrada que falta.',
    });
  });

  it('covers the other refusals of a manual movement', () => {
    expect(movementErrors({ kind: 'variant' })).toHaveProperty('variantId');
    expect(movementErrors(above)).toEqual({
      quantity:
        'O saldo passaria de 1.000.000 de unidades. Confira a quantidade.',
    });
    expect(movementErrors({ kind: 'conflict' })).toEqual({
      form: 'Não foi possível registrar. Feche e tente novamente.',
    });
  });

  it('explains a refused reversal', () => {
    expect(reversalMessage({ kind: 'already_reversed' })).toBe(
      'Este movimento já foi estornado.',
    );
    expect(reversalMessage(below(1))).toBe(
      'Há 1 unidade em estoque. O estorno deixaria o saldo negativo.',
    );
    expect(reversalMessage(above)).toBe(
      'O saldo passaria de 1.000.000 de unidades.',
    );
    expect(reversalMessage({ kind: 'variant' })).toBe(
      'Não foi possível estornar. Recarregue a página.',
    );
  });
});
