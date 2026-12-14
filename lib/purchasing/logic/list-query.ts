import { isUuid } from '@/lib/users/logic/rules';

import type { PurchaseStatus } from './status';

export const PURCHASES = '/admin/compras';
export const PURCHASE_PAGE_SIZES = [12, 24, 48] as const;
type PageSize = (typeof PURCHASE_PAGE_SIZES)[number];

/** Address-bar slug for each status. */
export const PURCHASE_STATUS_SLUGS = {
  rascunho: 'draft',
  recebida: 'received',
  cancelada: 'cancelled',
} as const satisfies Record<string, PurchaseStatus>;
type StatusSlug = keyof typeof PURCHASE_STATUS_SLUGS;

export type PurchaseQuery = {
  supplierId: string | null;
  status: StatusSlug | null;
  /** Order by purchase date. */
  direction: 'asc' | 'desc';
  page: number;
  pageSize: PageSize;
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? '';
}

function isStatusSlug(value: string): value is StatusSlug {
  return Object.hasOwn(PURCHASE_STATUS_SLUGS, value);
}

/** A listed page size, or the default one. */
export function purchasePageSize(size: number): PageSize {
  return PURCHASE_PAGE_SIZES.find((item) => item === size) ?? 12;
}

/** Invalid values fall back to the defaults. */
export function parsePurchaseQuery(params: Params): PurchaseQuery {
  const supplier = first(params.fornecedor);
  const status = first(params.estado);
  const page = first(params.pagina);
  return {
    supplierId: isUuid(supplier) ? supplier.toLowerCase() : null,
    status: isStatusSlug(status) ? status : null,
    direction: first(params.direcao) === 'asc' ? 'asc' : 'desc',
    page: /^\d{1,6}$/.test(page) && Number(page) >= 1 ? Number(page) : 1,
    pageSize: purchasePageSize(Number(first(params.por_pagina))),
  };
}

/** Listing address for a query; default values stay out of it. */
export function purchasesHref(query: PurchaseQuery): string {
  const params = new URLSearchParams();
  if (query.supplierId) params.set('fornecedor', query.supplierId);
  if (query.status) params.set('estado', query.status);
  if (query.direction === 'asc') params.set('direcao', 'asc');
  if (query.page !== 1) params.set('pagina', String(query.page));
  if (query.pageSize !== 12) params.set('por_pagina', String(query.pageSize));
  const search = params.toString();
  return search ? `${PURCHASES}?${search}` : PURCHASES;
}

export function purchaseHref(id: string): string {
  return `${PURCHASES}/${id}`;
}

/** The screen where staff check the goods before receiving them. */
export function receivePurchaseHref(id: string): string {
  return `${purchaseHref(id)}/receber`;
}

/** How many filters narrow the list. */
export function purchaseFilterCount(query: PurchaseQuery): number {
  return [query.supplierId, query.status].filter((value) => value !== null)
    .length;
}

export function purchaseResultText(total: number): string {
  if (total === 0) return 'Nenhum resultado';
  return total === 1 ? '1 compra encontrada' : `${total} compras encontradas`;
}
