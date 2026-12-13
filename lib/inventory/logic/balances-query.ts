import { fold } from '@/lib/catalog/logic/text';
import { statusLabel } from '@/lib/catalog/logic/types';

import { isStockable } from './plan';

const LISTING = '/admin/estoque';
export const BALANCE_PAGE_SIZES = [12, 24, 48] as const;
type PageSize = (typeof BALANCE_PAGE_SIZES)[number];
const SEARCH_MAX = 100;

export const STOCK_STATES = [
  { value: 'com-estoque', label: 'Com estoque' },
  { value: 'sem-estoque', label: 'Sem estoque' },
] as const;
type StockState = (typeof STOCK_STATES)[number]['value'];

export const BALANCE_SORTS = [
  { value: 'nome', label: 'Nome' },
  { value: 'saldo', label: 'Saldo' },
] as const;
type Sort = (typeof BALANCE_SORTS)[number]['value'];

export type BalanceQuery = {
  search: string;
  stock: StockState | null;
  sort: Sort;
  direction: 'asc' | 'desc';
  page: number;
  pageSize: PageSize;
};

const DEFAULTS: BalanceQuery = {
  search: '',
  stock: null,
  sort: 'nome',
  direction: 'asc',
  page: 1,
  pageSize: 12,
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? '';
}

/** A listed page size, or the default one. */
export function balancePageSize(size: number): PageSize {
  return BALANCE_PAGE_SIZES.find((item) => item === size) ?? DEFAULTS.pageSize;
}

/** Invalid values fall back to the defaults. */
export function parseBalanceQuery(params: Params): BalanceQuery {
  const stock = first(params.situacao);
  const sort = first(params.ordem);
  const page = first(params.pagina);
  return {
    search: first(params.busca).slice(0, SEARCH_MAX),
    stock: STOCK_STATES.find((item) => item.value === stock)?.value ?? null,
    sort:
      BALANCE_SORTS.find((item) => item.value === sort)?.value ?? DEFAULTS.sort,
    direction: first(params.direcao) === 'desc' ? 'desc' : 'asc',
    page: /^\d{1,6}$/.test(page) && Number(page) >= 1 ? Number(page) : 1,
    pageSize: balancePageSize(Number(first(params.por_pagina))),
  };
}

/** Listing address for a query; default values stay out of it. */
export function balanceHref(query: BalanceQuery): string {
  const params = new URLSearchParams();
  if (query.search) params.set('busca', query.search);
  if (query.stock) params.set('situacao', query.stock);
  if (query.sort !== DEFAULTS.sort) params.set('ordem', query.sort);
  if (query.direction !== DEFAULTS.direction)
    params.set('direcao', query.direction);
  if (query.page !== 1) params.set('pagina', String(query.page));
  if (query.pageSize !== DEFAULTS.pageSize)
    params.set('por_pagina', String(query.pageSize));
  const search = params.toString();
  return search ? `${LISTING}?${search}` : LISTING;
}

/** The facts about a catalog variant that the stock pages use. */
export type StockVariant = {
  id: string;
  title: string;
  sku: string | null;
  /** Folded title, brand and SKU. */
  searchText: string;
  productType: string;
  productStatus: string;
  isActive: boolean;
};

export type BalanceItem = {
  id: string;
  title: string;
  sku: string | null;
  state: string;
  balance: number;
};

/** “Ativo”, or “Ativo · variante inativa”. */
export function variantState(variant: {
  productStatus: string;
  isActive: boolean;
}): string {
  const status = statusLabel(variant.productStatus);
  return variant.isActive ? status : `${status} · variante inativa`;
}

/** Every stockable variant, for pickers. The state tells drafts apart. */
export function variantChoices(
  variants: readonly StockVariant[],
): { value: string; label: string }[] {
  return variants
    .filter((variant) => isStockable(variant.productType))
    .map((variant) => ({
      value: variant.id,
      label: `${[variant.title, variant.sku].filter(Boolean).join(' · ')} (${variantState(variant)})`,
    }));
}

const byTitle = new Intl.Collator('pt-BR', { numeric: true });

/**
 * One page of the Saldos listing. Archived products and inactive variants
 * appear only while they still have units to count, return or write off.
 */
export function balancePage(
  variants: readonly StockVariant[],
  balances: ReadonlyMap<string, number>,
  query: BalanceQuery,
): { items: BalanceItem[]; total: number; page: number } {
  const words = fold(query.search).split(/\s+/).filter(Boolean);
  const sign = query.direction === 'asc' ? 1 : -1;
  const rows = variants
    .map((variant) => ({ variant, balance: balances.get(variant.id) ?? 0 }))
    .filter(
      ({ variant, balance }) =>
        isStockable(variant.productType) &&
        (balance > 0 ||
          (variant.isActive && variant.productStatus !== 'archived')) &&
        (query.stock === null ||
          (query.stock === 'com-estoque') === balance > 0) &&
        words.every((word) => variant.searchText.includes(word)),
    )
    .sort((a, b) => {
      const title =
        byTitle.compare(a.variant.title, b.variant.title) ||
        (a.variant.id < b.variant.id ? -1 : 1);
      return query.sort === 'saldo'
        ? (a.balance - b.balance) * sign || title
        : title * sign;
    });
  const lastPage = Math.max(1, Math.ceil(rows.length / query.pageSize));
  const page = Math.min(query.page, lastPage);
  return {
    total: rows.length,
    page,
    items: rows
      .slice((page - 1) * query.pageSize, page * query.pageSize)
      .map(({ variant, balance }) => ({
        id: variant.id,
        title: variant.title,
        sku: variant.sku,
        state: variantState(variant),
        balance,
      })),
  };
}

export function balanceCountText(total: number): string {
  if (total === 0) return 'Nenhum resultado';
  return total === 1
    ? '1 variante encontrada'
    : `${total} variantes encontradas`;
}
