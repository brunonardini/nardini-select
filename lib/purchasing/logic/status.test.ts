import { describe, expect, it } from 'vitest';

import { purchaseRefusal, purchaseStatusLabel } from './status';

describe('purchase status', () => {
  it('labels each state', () => {
    expect(purchaseStatusLabel('draft')).toBe('Rascunho');
    expect(purchaseStatusLabel('received')).toBe('Recebida');
    expect(purchaseStatusLabel('cancelled')).toBe('Cancelada');
  });

  it('allows each action from one state only', () => {
    const allowed = (status: string) =>
      (['save', 'delete', 'receive', 'cancel'] as const).filter(
        (action) => purchaseRefusal(action, { status, version: 2 }, 2) === null,
      );
    expect(allowed('draft')).toEqual(['save', 'delete', 'receive']);
    expect(allowed('received')).toEqual(['cancel']);
    expect(allowed('cancelled')).toEqual([]);
    expect(
      purchaseRefusal('receive', { status: 'received', version: 2 }, 2),
    ).toBe('O estado da compra mudou. Recarregue a página para ver o atual.');
  });

  it('refuses a missing purchase and a stale version', () => {
    expect(purchaseRefusal('save', undefined, 1)).toBe(
      'Compra não encontrada. Recarregue a página.',
    );
    expect(purchaseRefusal('save', { status: 'draft', version: 3 }, 2)).toBe(
      'Esta compra foi alterada por outra pessoa. Recarregue a página.',
    );
  });
});
