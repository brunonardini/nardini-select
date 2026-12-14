import { z } from 'zod';

import { entityName } from '@/lib/catalog/logic/rules';
import { isCnpj, normalizeCnpj } from '@/lib/documents/logic/cnpj';

export const SUPPLIER_NAME_MAX = 100;

/** Structure only. Messages for staff come from `checkSupplier`. */
export const supplierInputSchema = z.object({
  id: z.uuid().toLowerCase().nullable(),
  name: z.string().max(400),
  cnpj: z.string().max(40),
});

export type SupplierInput = z.infer<typeof supplierInputSchema>;

export function checkSupplier(
  input: Pick<SupplierInput, 'name' | 'cnpj'>,
):
  | { ok: true; name: string; cnpj: string | null }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = entityName(input.name, SUPPLIER_NAME_MAX);
  if (!name) {
    errors.name = `Informe um nome de até ${SUPPLIER_NAME_MAX} caracteres.`;
  }
  const cnpj = normalizeCnpj(input.cnpj);
  if (cnpj && !isCnpj(cnpj)) {
    errors.cnpj = 'Confira o CNPJ: os dígitos verificadores não batem.';
  }
  if (!name || errors.cnpj) return { ok: false, errors };
  return { ok: true, name, cnpj: cnpj || null };
}

export function purchaseCountText(count: number): string {
  if (count === 0) return 'Nenhuma compra';
  return count === 1 ? '1 compra' : `${count} compras`;
}
