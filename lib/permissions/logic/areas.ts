import { can, type Grantee } from './check';

/** Parts of the backoffice the navigation shows or hides as a whole. */
export type AdminArea = 'catalog' | 'inventory' | 'admin';

/** The areas a person may open, in navigation order. */
export function visibleAreas(viewer: Grantee): AdminArea[] {
  const areas: AdminArea[] = [];
  if (can(viewer, 'catalog.view')) areas.push('catalog');
  if (can(viewer, 'inventory.view')) areas.push('inventory');
  if (viewer.isAdmin) areas.push('admin');
  return areas;
}
