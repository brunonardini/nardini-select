import { describe, expect, it } from 'vitest';

import {
  balanceText,
  canReverse,
  isManualReason,
  isMovementReason,
  kindLabel,
  manualReasonOptions,
  MOVEMENT_REASON_KEYS,
  movementKind,
  reasonLabel,
  reasonOptions,
  shortUnitsText,
  signedUnitsText,
  unitsText,
} from './reasons';

describe('movement reasons', () => {
  it('offers the manual reasons of each kind', () => {
    expect(manualReasonOptions('entry').map((option) => option.label)).toEqual([
      'Saldo inicial',
      'Ajuste de contagem',
      'Devolução de cliente',
      'Bonificação',
      'Outro',
    ]);
    expect(manualReasonOptions('exit').map((option) => option.label)).toEqual([
      'Venda avulsa',
      'Ajuste de contagem',
      'Perda ou avaria',
      'Produto vencido',
      'Uso interno',
      'Brinde ou doação',
      'Devolução ao fornecedor',
      'Outro',
    ]);
  });

  it('lists every reason, the system one included, for filters', () => {
    expect(reasonOptions().map((option) => option.value)).toEqual(
      MOVEMENT_REASON_KEYS,
    );
    expect(MOVEMENT_REASON_KEYS).toContain('estorno');
    expect(MOVEMENT_REASON_KEYS).toContain('compra');
  });

  it('knows which reasons exist and which staff can use', () => {
    expect(isMovementReason('perda')).toBe(true);
    expect(isMovementReason('nope')).toBe(false);
    expect(isManualReason('perda', 'exit')).toBe(true);
    expect(isManualReason('perda', 'entry')).toBe(false);
    expect(isManualReason('estorno', 'entry')).toBe(false);
    expect(isManualReason('compra', 'entry')).toBe(false);
    expect(isManualReason('nope', 'entry')).toBe(false);
  });

  it('labels reasons and kinds', () => {
    expect(reasonLabel('brinde')).toBe('Brinde ou doação');
    expect(reasonLabel('antigo')).toBe('antigo');
    expect(kindLabel(movementKind(1))).toBe('Entrada');
    expect(kindLabel(movementKind(-1))).toBe('Saída');
  });
});

describe('quantities as text', () => {
  it('uses pt-BR numbers and the singular', () => {
    expect(unitsText(1)).toBe('1 unidade');
    expect(unitsText(1250)).toBe('1.250 unidades');
    expect(shortUnitsText(1250)).toBe('1.250 UN');
    expect(balanceText(0)).toBe('Sem estoque');
    expect(balanceText(3)).toBe('3 unidades');
    expect(signedUnitsText(5)).toBe('+5 unidades');
    expect(signedUnitsText(-1)).toBe('−1 unidade');
  });
});

describe('canReverse', () => {
  it('allows a manual movement once', () => {
    const entry = { reason: 'saldo_inicial', quantity: 5, reversed: false };
    expect(canReverse(entry)).toBe(true);
    expect(canReverse({ ...entry, reversed: true })).toBe(false);
    expect(canReverse({ ...entry, reason: 'estorno' })).toBe(false);
  });
});
