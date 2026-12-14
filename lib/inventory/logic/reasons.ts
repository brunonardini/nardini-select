export type MovementKind = 'entry' | 'exit';

type ReasonDefinition = {
  key: string;
  label: string;
  /** Kinds staff can record by hand. Empty when only the system uses it. */
  manual: readonly MovementKind[];
};

/**
 * Why stock moved, in display order, with pt-BR labels. The ledger stores
 * the key, so a key is never renamed or reused.
 */
const MOVEMENT_REASONS = [
  { key: 'saldo_inicial', label: 'Saldo inicial', manual: ['entry'] },
  { key: 'venda_avulsa', label: 'Venda avulsa', manual: ['exit'] },
  { key: 'ajuste', label: 'Ajuste de contagem', manual: ['entry', 'exit'] },
  {
    key: 'devolucao_cliente',
    label: 'Devolução de cliente',
    manual: ['entry'],
  },
  { key: 'bonificacao', label: 'Bonificação', manual: ['entry'] },
  { key: 'perda', label: 'Perda ou avaria', manual: ['exit'] },
  { key: 'vencido', label: 'Produto vencido', manual: ['exit'] },
  { key: 'uso_interno', label: 'Uso interno', manual: ['exit'] },
  { key: 'brinde', label: 'Brinde ou doação', manual: ['exit'] },
  {
    key: 'devolucao_fornecedor',
    label: 'Devolução ao fornecedor',
    manual: ['exit'],
  },
  { key: 'outro', label: 'Outro', manual: ['entry', 'exit'] },
  { key: 'compra', label: 'Compra', manual: [] },
  { key: 'estorno', label: 'Estorno', manual: [] },
] as const satisfies readonly ReasonDefinition[];

export type MovementReason = (typeof MOVEMENT_REASONS)[number]['key'];

export const MOVEMENT_REASON_KEYS = MOVEMENT_REASONS.map(
  (reason) => reason.key,
) as [MovementReason, ...MovementReason[]];

function find(key: string): ReasonDefinition | undefined {
  return MOVEMENT_REASONS.find((reason) => reason.key === key);
}

export function isMovementReason(value: string): value is MovementReason {
  return find(value) !== undefined;
}

/** Whether staff may record this reason by hand for this kind. */
export function isManualReason(
  value: string,
  kind: MovementKind,
): value is MovementReason {
  return find(value)?.manual.includes(kind) ?? false;
}

/** pt-BR label for a reason, or the key itself when it is not known. */
export function reasonLabel(key: string): string {
  return find(key)?.label ?? key;
}

type Option = { value: string; label: string };

export function reasonOptions(): Option[] {
  return MOVEMENT_REASONS.map(({ key, label }) => ({ value: key, label }));
}

export function manualReasonOptions(kind: MovementKind): Option[] {
  return reasonOptions().filter(({ value }) => isManualReason(value, kind));
}

export function movementKind(quantity: number): MovementKind {
  return quantity > 0 ? 'entry' : 'exit';
}

export function kindLabel(kind: MovementKind): string {
  return kind === 'entry' ? 'Entrada' : 'Saída';
}

const integer = new Intl.NumberFormat('pt-BR');

/** “1 unidade”, “1.250 unidades”. */
export function unitsText(quantity: number): string {
  return `${integer.format(quantity)} ${quantity === 1 ? 'unidade' : 'unidades'}`;
}

/** “13 UN”, for a value beside its label. */
export function shortUnitsText(quantity: number): string {
  return `${integer.format(quantity)} UN`;
}

/** A balance for display: its units, or “Sem estoque” at zero. */
export function balanceText(quantity: number): string {
  return quantity === 0 ? 'Sem estoque' : unitsText(quantity);
}

/** “+5 unidades” or “−5 unidades”, so the sign never depends on colour. */
export function signedUnitsText(quantity: number): string {
  return `${quantity > 0 ? '+' : '−'}${unitsText(Math.abs(quantity))}`;
}

/** Only a manual movement that still stands can be reversed, and once. */
export function canReverse(movement: {
  reason: string;
  quantity: number;
  reversed: boolean;
}): boolean {
  return (
    !movement.reversed &&
    isManualReason(movement.reason, movementKind(movement.quantity))
  );
}
