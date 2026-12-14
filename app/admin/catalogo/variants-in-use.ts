import 'server-only';

import type { VariantsInUse } from '@/lib/catalog/io/shared';
import { hasMovements } from '@/lib/inventory/io/movements';
import { hasPurchaseItems } from '@/lib/purchasing/io/purchases';

/** The check the catalog runs before it deletes a product or a variant. */
export const variantsInUse: VariantsInUse = async (trx, variantIds) =>
  (await hasMovements(trx, variantIds)) ||
  (await hasPurchaseItems(trx, variantIds));
