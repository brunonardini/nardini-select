import { can, type Grantee } from './check';

/** Parts of the backoffice whose links the navigation shows or hides. */
export type AdminArea = 'catalog' | 'inventory' | 'purchasing' | 'admin';

/** The areas a person may open, in navigation order. */
export function visibleAreas(viewer: Grantee): AdminArea[] {
  const areas: AdminArea[] = [];
  if (can(viewer, 'catalog.view')) areas.push('catalog');
  if (can(viewer, 'inventory.view')) areas.push('inventory');
  if (can(viewer, 'purchasing.view')) areas.push('purchasing');
  if (viewer.isAdmin) areas.push('admin');
  return areas;
}
