import { nextDay, parseDay } from '@/lib/dates/logic/sao-paulo';
import {
  decodeCursor,
  encodeCursor,
  type TimeCursor,
} from '@/lib/pagination/logic/cursor';

import { auditCatalog, type AuditAction } from './actions';

export const AUDIT_PAGE_SIZE = 20;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const AUDIT_ENTITY_TYPES = [
  'user',
  'invitation',
  'role',
  'product',
  'variant',
  'category',
  'brand',
  'purchase',
  'supplier',
] as const;

export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

export type AuditFilters = {
  actorId: string | null;
  action: AuditAction | null;
  entityType: AuditEntityType | null;
  entityId: string | null;
  from: string | null;
  to: string | null;
};

export type AuditCursor = TimeCursor;

export type AuditQuery = {
  filters: AuditFilters;
  range: { from: string | null; to: string | null } | null;
  cursor: AuditCursor | null;
};

function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? '';
}

function uuid(value: string): string | null {
  return UUID.test(value) ? value : null;
}

export function parseAuditQuery(
  params: Record<string, string | string[] | undefined>,
): AuditQuery {
  const actionValue = first(params.acao);
  const action = (actionValue in auditCatalog ? actionValue : '') as
    AuditAction | '';
  const entityValue = first(params.entidade);
  const entityType = AUDIT_ENTITY_TYPES.find((type) => type === entityValue);
  const from = parseDay(first(params.de));
  const to = parseDay(first(params.ate));
  const filters: AuditFilters = {
    actorId: uuid(first(params.ator)),
    action: action || null,
    entityType: entityType ?? null,
    entityId: uuid(first(params.entidade_id)),
    from,
    to,
  };
  const range =
    from && to && from > to
      ? null
      : {
          from: from ? `${from}T00:00:00.000Z` : null,
          to: to ? `${nextDay(to)}T00:00:00.000Z` : null,
        };
  return { filters, range, cursor: decodeCursor(first(params.cursor)) };
}

export function auditHref(
  filters: AuditFilters,
  cursor: AuditCursor | null,
): string {
  const params = new URLSearchParams();
  if (filters.actorId) params.set('ator', filters.actorId);
  if (filters.action) params.set('acao', filters.action);
  if (filters.entityType) params.set('entidade', filters.entityType);
  if (filters.entityId) params.set('entidade_id', filters.entityId);
  if (filters.from) params.set('de', filters.from);
  if (filters.to) params.set('ate', filters.to);
  if (cursor) params.set('cursor', encodeCursor(cursor));
  const query = params.toString();
  return query ? `/admin/auditoria?${query}` : '/admin/auditoria';
}

/** How many filters narrow the list. */
export function auditFilterCount(filters: AuditFilters): number {
  return Object.values(filters).filter((value) => value !== null).length;
}
