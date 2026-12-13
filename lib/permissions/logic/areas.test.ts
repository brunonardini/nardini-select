import { describe, expect, it } from 'vitest';

import { visibleAreas } from './areas';

describe('visibleAreas', () => {
  it('opens every area to the admin', () => {
    expect(visibleAreas({ isAdmin: true, grants: [] })).toEqual([
      'catalog',
      'inventory',
      'purchasing',
      'admin',
    ]);
  });

  it('opens only the areas a role can view', () => {
    expect(
      visibleAreas({ isAdmin: false, grants: ['inventory.view'] }),
    ).toEqual(['inventory']);
    expect(visibleAreas({ isAdmin: false, grants: ['catalog.view'] })).toEqual([
      'catalog',
    ]);
    expect(
      visibleAreas({ isAdmin: false, grants: ['purchasing.view'] }),
    ).toEqual(['purchasing']);
    expect(visibleAreas({ isAdmin: false, grants: [] })).toEqual([]);
  });
});
