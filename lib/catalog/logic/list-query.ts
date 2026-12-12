import { isProductType, type ProductStatus, type ProductType } from './types';

export const PRODUCT_PAGE_SIZES = [12, 24, 48] as const;
type PageSize = (typeof PRODUCT_PAGE_SIZES)[number];
const SEARCH_MAX = 100;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Address-bar slug for each status. */
export const STATUS_SLUGS = {
  rascunho: 'draft',
  ativo: 'active',
  arquivado: 'archived',
} as const satisfies Record<string, ProductStatus>;
type StatusSlug = keyof typeof STATUS_SLUGS;

export const PRODUCT_SORTS = [
  { value: 'alteracao', label: 'Última alteração' },
  { value: 'nome', label: 'Nome' },
  { value: 'estado', label: 'Estado' },
] as const;
type Sort = (typeof PRODUCT_SORTS)[number]['value'];

export type ProductListQuery = {
  search: string;
  status: StatusSlug | null;
  categoryId: string | null;
  brandId: string | null;
  type: ProductType | null;
  sort: Sort;
  direction: 'asc' | 'desc';
  page: number;
  pageSize: PageSize;
};

const DEFAULTS: ProductListQuery = {
  search: '',
  status: null,
  categoryId: null,
  brandId: null,
  type: null,
  sort: 'alteracao',
  direction: 'desc',
  page: 1,
  pageSize: 12,
};

function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? '';
}

function isStatusSlug(value: string): value is StatusSlug {
  return Object.hasOwn(STATUS_SLUGS, value);
}

/** Invalid values fall back to the defaults. */
export function parseProductQuery(
  params: Record<string, string | string[] | undefined>,
): ProductListQuery {
  const status = first(params.estado);
  const category = first(params.categoria);
  const brand = first(params.marca);
  const type = first(params.tipo);
  const sort = first(params.ordem);
  const direction = first(params.direcao);
  const page = first(params.pagina);
  const size = Number(first(params.por_pagina));
  return {
    search: first(params.busca).slice(0, SEARCH_MAX),
    status: isStatusSlug(status) ? status : null,
    categoryId: UUID.test(category) ? category.toLowerCase() : null,
    brandId: UUID.test(brand) ? brand.toLowerCase() : null,
    type: isProductType(type) ? type : null,
    sort:
      PRODUCT_SORTS.find((item) => item.value === sort)?.value ?? DEFAULTS.sort,
    direction:
      direction === 'asc' || direction === 'desc'
        ? direction
        : sort === 'nome'
          ? 'asc'
          : DEFAULTS.direction,
    page: /^\d{1,6}$/.test(page) && Number(page) >= 1 ? Number(page) : 1,
    pageSize: productPageSize(size),
  };
}

/** A listed page size, or the default one. */
export function productPageSize(size: number): PageSize {
  return PRODUCT_PAGE_SIZES.find((item) => item === size) ?? DEFAULTS.pageSize;
}

/** Listing address for a query; default values stay out of it. */
export function productListHref(query: ProductListQuery): string {
  const params = new URLSearchParams();
  if (query.search) params.set('busca', query.search);
  if (query.status) params.set('estado', query.status);
  if (query.categoryId) params.set('categoria', query.categoryId);
  if (query.brandId) params.set('marca', query.brandId);
  if (query.type) params.set('tipo', query.type);
  if (query.sort !== DEFAULTS.sort) params.set('ordem', query.sort);
  if (query.direction !== DEFAULTS.direction)
    params.set('direcao', query.direction);
  if (query.page !== 1) params.set('pagina', String(query.page));
  if (query.pageSize !== DEFAULTS.pageSize)
    params.set('por_pagina', String(query.pageSize));
  const search = params.toString();
  return search ? `/admin/catalogo?${search}` : '/admin/catalogo';
}

export function productFilterCount(query: ProductListQuery): number {
  return [query.status, query.categoryId, query.brandId, query.type].filter(
    (value) => value !== null,
  ).length;
}

/** A query with the filters and the search cleared. */
export function clearedQuery(query: ProductListQuery): ProductListQuery {
  return {
    ...DEFAULTS,
    sort: query.sort,
    direction: query.direction,
    pageSize: query.pageSize,
  };
}
