import type { Transaction } from 'kysely';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DB } from '@/db/schema';
import { hasMovements } from '@/lib/inventory/io/movements';
import { hasPurchaseItems } from '@/lib/purchasing/io/purchases';

import { variantsInUse } from './variants-in-use';

vi.mock('@/lib/inventory/io/movements', () => ({ hasMovements: vi.fn() }));
vi.mock('@/lib/purchasing/io/purchases', () => ({ hasPurchaseItems: vi.fn() }));

const trx = {} as Transaction<DB>;

describe('variantsInUse', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    { movements: false, purchases: false, inUse: false },
    { movements: true, purchases: false, inUse: true },
    { movements: false, purchases: true, inUse: true },
  ])(
    'is $inUse with movements $movements and purchases $purchases',
    async ({ movements, purchases, inUse }) => {
      vi.mocked(hasMovements).mockResolvedValue(movements);
      vi.mocked(hasPurchaseItems).mockResolvedValue(purchases);
      expect(await variantsInUse(trx, ['v1'])).toBe(inUse);
      // Both checks belong to the caller's transaction, under its lock.
      expect(hasMovements).toHaveBeenCalledWith(trx, ['v1']);
      if (!movements) {
        expect(hasPurchaseItems).toHaveBeenCalledWith(trx, ['v1']);
      }
    },
  );
});
