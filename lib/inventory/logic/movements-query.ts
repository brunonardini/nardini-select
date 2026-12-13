import { dayStart, nextDay, parseDay } from '@/lib/dates/logic/sao-paulo';
import {
  decodeCursor,
  encodeCursor,
  type TimeCursor,
} from '@/lib/pagination/logic/cursor';
import { isUuid } from '@/lib/users/logic/rules';

import {
  isMovementReason,
  type MovementKind,
  type MovementReason,
} from './reasons';

const LISTING = '/admin/estoque/movimentos';

export const MOVEMENT_PAGE_SIZE = 20;

/** Address-bar slug for each kind. */
export const KIND_SLUGS = {
  entrada: 'entry',
  saida: 'exit',
} as const satisfies Record<string, MovementKind>;

export type MovementFilters = {
  variantId: string | null;
  kind: MovementKind | null;
  reason: MovementReason | null;
  /** Whole days in America/Sao_Paulo, both included. */
  from: string | null;
  to: string | null;
};

export type MovementQuery = {
  filters: MovementFilters;
  /** Instants that limit the period, or null when it is inverted. */
  range: { from: string | null; to: string | null } | null;
  cursor: TimeCursor | null;
};

export const NO_FILTERS: MovementFilters = {
  variantId: null,
  kind: null,
  reason: null,
  from: null,
  to: null,
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? '';
}

/** The cursor alone, for the movements of one variant. */
export function parseMovementCursor(params: Params): TimeCursor | null {
  return decodeCursor(first(params.cursor));
}

/** Invalid values are dropped. */
export function parseMovementQuery(params: Params): MovementQuery {
  const variant = first(params.variante);
  const kind = first(params.tipo);
  const reason = first(params.motivo);
  const from = parseDay(first(params.de));
  const to = parseDay(first(params.ate));
  return {
    filters: {
      variantId: isUuid(variant) ? variant.toLowerCase() : null,
      kind: Object.hasOwn(KIND_SLUGS, kind)
        ? KIND_SLUGS[kind as keyof typeof KIND_SLUGS]
        : null,
      reason: isMovementReason(reason) ? reason : null,
      from,
      to,
    },
    range:
      from && to && from > to
        ? null
        : {
            from: from ? dayStart(from) : null,
            to: to ? dayStart(nextDay(to)) : null,
          },
    cursor: parseMovementCursor(params),
  };
}

export function kindSlug(kind: MovementKind): keyof typeof KIND_SLUGS {
  return kind === 'entry' ? 'entrada' : 'saida';
}

export function movementsHref(
  filters: MovementFilters,
  cursor: TimeCursor | null,
): string {
  const params = new URLSearchParams();
  if (filters.variantId) params.set('variante', filters.variantId);
  if (filters.kind) params.set('tipo', kindSlug(filters.kind));
  if (filters.reason) params.set('motivo', filters.reason);
  if (filters.from) params.set('de', filters.from);
  if (filters.to) params.set('ate', filters.to);
  if (cursor) params.set('cursor', encodeCursor(cursor));
  const query = params.toString();
  return query ? `${LISTING}?${query}` : LISTING;
}

/** The page of one variant, at a point of its history. */
export function variantStockHref(
  variantId: string,
  cursor: TimeCursor | null = null,
): string {
  const page = `/admin/estoque/${variantId}`;
  return cursor ? `${page}?cursor=${encodeCursor(cursor)}` : page;
}

/** How many filters narrow the list. */
export function movementFilterCount(filters: MovementFilters): number {
  return Object.values(filters).filter((value) => value !== null).length;
}
