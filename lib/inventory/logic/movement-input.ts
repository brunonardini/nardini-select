import { z } from 'zod';

import { parseDecimal } from '@/lib/catalog/logic/numbers';

import { isManualReason, type MovementReason } from './reasons';

const QUANTITY_MAX = 9_999;
const NOTE_MAX = 300;

/** Structure only. Messages for staff come from `checkMovementInput`. */
export const movementInputSchema = z.object({
  /** Made when the dialog opens, so a repeated submit is recognized. */
  id: z.uuid().toLowerCase(),
  /** Empty until staff pick one in the dialog. */
  variantId: z.union([z.uuid().toLowerCase(), z.literal('')]),
  kind: z.enum(['entry', 'exit']),
  quantity: z.string().max(20),
  reason: z.string().max(40),
  note: z.string().max(2_000),
});

export type MovementInput = z.infer<typeof movementInputSchema>;

/** What the form sends becomes one signed ledger line, or field errors. */
export function checkMovementInput(
  input: MovementInput,
):
  | { ok: true; quantity: number; reason: MovementReason; note: string | null }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.variantId) errors.variantId = 'Escolha um produto da lista.';

  const quantity = parseDecimal(input.quantity, 0);
  if (quantity == null || quantity < 1 || quantity > QUANTITY_MAX) {
    errors.quantity = 'Informe um número inteiro de 1 a 9.999.';
  }

  if (!isManualReason(input.reason, input.kind)) {
    errors.reason = 'Escolha um motivo da lista.';
  }

  const note = input.note.trim();
  if (note.length > NOTE_MAX) {
    errors.note = `A observação tem no máximo ${NOTE_MAX} caracteres.`;
  } else if (input.reason === 'outro' && !note) {
    errors.note = 'Explique o motivo do movimento.';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    quantity: input.kind === 'entry' ? Number(quantity) : -Number(quantity),
    reason: input.reason as MovementReason,
    note: note || null,
  };
}
