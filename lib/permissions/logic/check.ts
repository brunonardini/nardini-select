import {
  permissionCatalog,
  type PermissionDefinition,
  type PermissionKey,
} from '../catalog';

export type Grantee = {
  isAdmin: boolean;
  grants: readonly string[];
};

/** The admin role holds every key; any other role holds its grants. */
export function can(viewer: Grantee, key: PermissionKey): boolean {
  return viewer.isAdmin || viewer.grants.includes(key);
}

export function isPermissionKey(value: string): value is PermissionKey {
  return permissionCatalog.some((permission) => permission.key === value);
}

/** Known keys only, in catalog order. Stale keys from the table are dropped. */
export function knownGrants(keys: readonly string[]): PermissionKey[] {
  return permissionCatalog
    .filter((permission) => keys.includes(permission.key))
    .map((permission) => permission.key);
}

/**
 * Closes a submitted set over `requires`. A key whose requirement was
 * removed since `previous` is removed too; a key whose requirement is
 * missing brings it in. Unknown keys are dropped.
 */
export function normalizeGrants(
  previous: readonly string[],
  submitted: readonly string[],
  catalog: readonly PermissionDefinition[] = permissionCatalog,
): PermissionKey[] {
  const valid = new Set(
    submitted.filter((key) =>
      catalog.some((permission) => permission.key === key),
    ),
  );
  const removed = new Set(previous.filter((key) => !valid.has(key)));

  let changed = true;
  while (changed) {
    changed = false;
    for (const permission of catalog) {
      if (
        valid.has(permission.key) &&
        permission.requires.some((key) => removed.has(key))
      ) {
        valid.delete(permission.key);
        removed.add(permission.key);
        changed = true;
      }
    }
  }

  changed = true;
  while (changed) {
    changed = false;
    for (const permission of catalog) {
      if (!valid.has(permission.key)) continue;
      for (const key of permission.requires) {
        if (!valid.has(key)) {
          valid.add(key);
          changed = true;
        }
      }
    }
  }

  return catalog
    .filter((permission) => valid.has(permission.key))
    .map((permission) => permission.key as PermissionKey);
}

/** Known keys added and removed between two grant sets, in catalog order. */
export function grantChanges(
  previous: readonly string[],
  next: readonly string[],
): { added: PermissionKey[]; removed: PermissionKey[] } {
  return {
    added: knownGrants(next.filter((key) => !previous.includes(key))),
    removed: knownGrants(previous.filter((key) => !next.includes(key))),
  };
}

/** pt-BR label for a key, or the key itself when it is no longer known. */
export function permissionLabel(key: string): string {
  return (
    permissionCatalog.find((permission) => permission.key === key)?.label ?? key
  );
}
