import { describe, expect, it } from 'vitest';

import { permissionCatalog, permissionKeys } from '../catalog';
import {
  can,
  grantChanges,
  isPermissionKey,
  knownGrants,
  normalizeGrants,
  permissionLabel,
} from './check';

describe('permission catalog', () => {
  it('lists unique keys whose requirements exist', () => {
    expect(new Set(permissionKeys).size).toBe(permissionKeys.length);
    for (const permission of permissionCatalog) {
      for (const key of permission.requires) {
        expect(permissionKeys).toContain(key);
      }
    }
  });
});

describe('can', () => {
  it('allows the admin every key', () => {
    expect(can({ isAdmin: true, grants: [] }, 'catalog.publish')).toBe(true);
  });

  it('allows any other role only its grants', () => {
    const viewer = { isAdmin: false, grants: ['catalog.view'] };
    expect(can(viewer, 'catalog.view')).toBe(true);
    expect(can(viewer, 'catalog.edit')).toBe(false);
    expect(can({ isAdmin: false, grants: [] }, 'catalog.view')).toBe(false);
  });
});

describe('isPermissionKey and knownGrants', () => {
  it('accepts only catalog keys and keeps catalog order', () => {
    expect(isPermissionKey('catalog.edit')).toBe(true);
    expect(isPermissionKey('orders.read')).toBe(false);
    expect(
      knownGrants(['catalog.publish', 'orders.read', 'catalog.view']),
    ).toEqual(['catalog.view', 'catalog.publish']);
  });
});

describe('normalizeGrants', () => {
  it('adds view when edit or publish is granted', () => {
    expect(normalizeGrants([], ['catalog.edit'])).toEqual([
      'catalog.view',
      'catalog.edit',
    ]);
    expect(
      normalizeGrants(['catalog.view'], ['catalog.view', 'catalog.publish']),
    ).toEqual(['catalog.view', 'catalog.publish']);
  });

  it('adds the stock view key when stock editing is granted', () => {
    expect(normalizeGrants([], ['inventory.edit'])).toEqual([
      'inventory.view',
      'inventory.edit',
    ]);
    expect(
      normalizeGrants(['inventory.view', 'inventory.edit'], ['inventory.edit']),
    ).toEqual([]);
  });

  it('treats a missing view as removed when the role had it', () => {
    expect(normalizeGrants(['catalog.view'], ['catalog.publish'])).toEqual([]);
  });

  it('removes edit and publish when view is removed', () => {
    expect(
      normalizeGrants(
        ['catalog.view', 'catalog.edit', 'catalog.publish'],
        ['catalog.edit', 'catalog.publish'],
      ),
    ).toEqual([]);
  });

  it('keeps view when only a dependent key is removed', () => {
    expect(
      normalizeGrants(['catalog.view', 'catalog.edit'], ['catalog.view']),
    ).toEqual(['catalog.view']);
  });

  it('drops unknown keys and returns catalog order', () => {
    expect(
      normalizeGrants(
        [],
        ['catalog.publish', 'orders.read', 'catalog.view', 'catalog.edit'],
      ),
    ).toEqual(['catalog.view', 'catalog.edit', 'catalog.publish']);
  });

  it('follows chains of requirements both ways', () => {
    const chain = [
      { key: 'a', group: 'g', label: 'A', description: '', requires: [] },
      { key: 'b', group: 'g', label: 'B', description: '', requires: ['a'] },
      { key: 'c', group: 'g', label: 'C', description: '', requires: ['b'] },
    ];
    expect(normalizeGrants([], ['c'], chain)).toEqual(['a', 'b', 'c']);
    expect(normalizeGrants(['a', 'b', 'c'], ['b', 'c'], chain)).toEqual([]);
  });
});

describe('grantChanges', () => {
  it('lists known keys added and removed', () => {
    expect(
      grantChanges(
        ['catalog.view', 'catalog.edit', 'old.key'],
        ['catalog.view', 'catalog.publish'],
      ),
    ).toEqual({ added: ['catalog.publish'], removed: ['catalog.edit'] });
    expect(grantChanges(['catalog.view'], ['catalog.view'])).toEqual({
      added: [],
      removed: [],
    });
  });
});

describe('permissionLabel', () => {
  it('shows the pt-BR label, or the key when it is unknown', () => {
    expect(permissionLabel('catalog.view')).toBe('Ver o catálogo');
    expect(permissionLabel('old.key')).toBe('old.key');
  });
});
