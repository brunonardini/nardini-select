import { describe, expect, it } from 'vitest';

import {
  checkMovementInput,
  movementInputSchema,
  type MovementInput,
} from './movement-input';

const input: MovementInput = {
  id: 'a1d40000-0000-4000-8000-000000000001',
  variantId: 'a1d40000-0000-4000-8000-000000000002',
  kind: 'entry',
  quantity: '5',
  reason: 'saldo_inicial',
  note: '',
};

const errors = (changes: Partial<MovementInput>) => {
  const checked = checkMovementInput({ ...input, ...changes });
  return checked.ok ? {} : checked.errors;
};

describe('movementInputSchema', () => {
  it('lowercases ids, so a repeated submit compares equal', () => {
    const parsed = movementInputSchema.parse({
      ...input,
      id: input.id.toUpperCase(),
      variantId: input.variantId.toUpperCase(),
    });
    expect(parsed.id).toBe(input.id);
    expect(parsed.variantId).toBe(input.variantId);
    expect(movementInputSchema.parse({ ...input, variantId: '' })).toEqual({
      ...input,
      variantId: '',
    });
  });
});

describe('checkMovementInput', () => {
  it('derives the sign from the kind', () => {
    expect(checkMovementInput(input)).toEqual({
      ok: true,
      quantity: 5,
      reason: 'saldo_inicial',
      note: null,
    });
    expect(
      checkMovementInput({
        ...input,
        kind: 'exit',
        quantity: ' 9999 ',
        reason: 'perda',
        note: '  Caixa molhada.  ',
      }),
    ).toEqual({
      ok: true,
      quantity: -9999,
      reason: 'perda',
      note: 'Caixa molhada.',
    });
  });

  it('refuses a quantity that is not a whole number from 1 to 9,999', () => {
    for (const quantity of ['', '0', '-1', '1,5', '10000', '1.000', 'dez']) {
      expect(errors({ quantity })).toEqual({
        quantity: 'Informe um número inteiro de 1 a 9.999.',
      });
    }
  });

  it('refuses a missing variant and a reason of the other kind', () => {
    expect(errors({ variantId: '', reason: 'venda_avulsa' })).toEqual({
      variantId: 'Escolha um produto da lista.',
      reason: 'Escolha um motivo da lista.',
    });
    expect(errors({ reason: 'estorno' })).toHaveProperty('reason');
  });

  it('asks for a note with “Outro” and limits its length', () => {
    expect(errors({ reason: 'outro', note: ' ' })).toEqual({
      note: 'Explique o motivo do movimento.',
    });
    expect(errors({ reason: 'outro', note: 'Amostra' })).toEqual({});
    expect(errors({ note: 'a'.repeat(300) })).toEqual({});
    expect(errors({ note: 'a'.repeat(301) })).toEqual({
      note: 'A observação tem no máximo 300 caracteres.',
    });
  });
});
