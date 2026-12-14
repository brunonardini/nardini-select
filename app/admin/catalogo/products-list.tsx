'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { EmptySearch } from '@/components/empty-search/empty-search';
import { EmptyState } from '@/components/empty-state/empty-state';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { SelectField } from '@/components/select/select';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import { Toolbar } from '@/components/toolbar';
import { FiltersAction } from '@/components/toolbar/FiltersAction';
import { OrderByAction } from '@/components/toolbar/OrderByAction';
import { Search } from '@/components/toolbar/Search';
import type { ProductCard } from '@/lib/catalog/io/products';
import {
  clearedQuery,
  parseProductQuery,
  PRODUCT_PAGE_SIZES,
  PRODUCT_SORTS,
  productFilterCount,
  productListHref,
  productPageSize,
  STATUS_SLUGS,
  type ProductListQuery,
} from '@/lib/catalog/logic/list-query';
import { priceRange, variantCountText } from '@/lib/catalog/logic/numbers';
import {
  PRODUCT_TYPES,
  statusLabel,
  typeLabel,
} from '@/lib/catalog/logic/types';

import { CatalogImage } from './catalog-image';
import { duplicateProductAction } from './actions';

const ANY = 'todos';

type Option = { id: string; name: string };

type Props = {
  query: ProductListQuery;
  result: { items: ProductCard[]; total: number; page: number };
  categories: Option[];
  brands: Option[];
  canEdit: boolean;
};

export function resultText(total: number): string {
  if (total === 0) return 'Nenhum resultado';
  return total === 1 ? '1 produto encontrado' : `${total} produtos encontrados`;
}

function valuesOf(data: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  data.forEach((value, key) => {
    if (typeof value === 'string' && value !== ANY) values[key] = value;
  });
  return values;
}

/** Product cards with search, filters, order and pages in the address bar. */
export function ProductsList({
  query,
  result,
  categories,
  brands,
  canEdit,
}: Props) {
  const navigation = useNavigation();
  const [search, setSearch] = useState(query.search);
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current) return;
    const timer = setTimeout(() => {
      // Once per edit: the results bring a new query, which runs this again.
      typed.current = false;
      navigation.replace(productListHref({ ...query, search, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, query, navigation]);

  const go = (changes: Partial<ProductListQuery>) =>
    navigation.push(productListHref({ ...query, page: 1, ...changes }));
  const filters = productFilterCount(query);
  const empty = result.total === 0;
  const pristine = empty && filters === 0 && !query.search;

  return (
    <>
      <Toolbar>
        <Toolbar.Content>
          <Search
            label="Buscar por nome, marca ou SKU"
            value={search}
            onChange={(value) => {
              typed.current = true;
              setSearch(value);
            }}
          />
        </Toolbar.Content>
        <Toolbar.Actions>
          <FiltersAction
            label={filters ? `Filtros (${filters})` : 'Filtros'}
            title="Filtrar produtos"
            submitLabel="Aplicar filtros"
            clearLabel="Limpar filtros"
            onSubmit={(data) => {
              const parsed = parseProductQuery(valuesOf(data));
              go({
                status: parsed.status,
                categoryId: parsed.categoryId,
                brandId: parsed.brandId,
                type: parsed.type,
              });
            }}
            onClear={() =>
              go({ status: null, categoryId: null, brandId: null, type: null })
            }
          >
            <SelectField
              label="Estado"
              name="estado"
              defaultValue={query.status ?? ANY}
              options={[
                { value: ANY, label: 'Todos os estados' },
                ...Object.entries(STATUS_SLUGS).map(([value, status]) => ({
                  value,
                  label: statusLabel(status),
                })),
              ]}
            />
            <SelectField
              label="Categoria"
              name="categoria"
              defaultValue={query.categoryId ?? ANY}
              options={[
                { value: ANY, label: 'Todas as categorias' },
                ...categories.map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
            <SelectField
              label="Marca"
              name="marca"
              defaultValue={query.brandId ?? ANY}
              options={[
                { value: ANY, label: 'Todas as marcas' },
                ...brands.map((item) => ({ value: item.id, label: item.name })),
              ]}
            />
            <SelectField
              label="Tipo"
              name="tipo"
              defaultValue={query.type ?? ANY}
              options={[
                { value: ANY, label: 'Todos os tipos' },
                ...PRODUCT_TYPES.map((type) => ({
                  value: type.key,
                  label: type.label,
                })),
              ]}
            />
          </FiltersAction>
          <OrderByAction
            label="Ordenar"
            title="Ordenar produtos"
            submitLabel="Aplicar ordem"
            onSubmit={(data) => {
              const parsed = parseProductQuery(valuesOf(data));
              go({ sort: parsed.sort, direction: parsed.direction });
            }}
          >
            <SelectField
              label="Ordenar por"
              name="ordem"
              defaultValue={query.sort}
              options={PRODUCT_SORTS.map((sort) => ({ ...sort }))}
            />
            <SelectField
              label="Direção"
              name="direcao"
              defaultValue={query.direction}
              options={[
                { value: 'asc', label: 'Crescente' },
                { value: 'desc', label: 'Decrescente' },
              ]}
            />
          </OrderByAction>
        </Toolbar.Actions>
      </Toolbar>
      <p className="sr-only" role="status">
        {resultText(result.total)}
      </p>
      <CardGrid
        pagination={{
          page: result.page,
          pageSize: query.pageSize,
          pageSizes: PRODUCT_PAGE_SIZES,
          total: result.total,
          onPage: (page) =>
            navigation.push(productListHref({ ...query, page })),
          onPageSize: (size) => go({ pageSize: productPageSize(size) }),
        }}
      >
        {pristine ? (
          <EmptyState description="Os produtos cadastrados aparecem aqui." />
        ) : empty || result.items.length === 0 ? (
          <EmptySearch
            title={
              result.total > 0 ? 'Nenhum registro nesta página.' : undefined
            }
            description={
              result.total > 0
                ? 'Volte à primeira página para continuar.'
                : undefined
            }
          >
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (result.total > 0) {
                  go({ page: 1 });
                } else {
                  setSearch('');
                  navigation.push(productListHref(clearedQuery(query)));
                }
              }}
            >
              {result.total > 0
                ? 'Voltar à primeira página'
                : 'Limpar busca e filtros'}
            </Button>
          </EmptySearch>
        ) : (
          <CardGridList>
            {result.items.map((product) => (
              <ProductItem
                key={product.id}
                product={product}
                canEdit={canEdit}
              />
            ))}
          </CardGridList>
        )}
      </CardGrid>
    </>
  );
}

function ProductItem({
  product,
  canEdit,
}: {
  product: ProductCard;
  canEdit: boolean;
}) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [confirming, setConfirming] = useState(false);

  async function duplicate() {
    const failure = {
      variant: 'danger' as const,
      title: 'Não foi possível duplicar',
    };
    try {
      const result = await duplicateProductAction(product.id);
      if (!result.ok) {
        notice({
          ...failure,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
        return;
      }
      notice({
        variant: 'success',
        title: 'Produto duplicado',
        description: 'A cópia é um rascunho sem SKU e sem código de barras.',
      });
      navigation.push(`/admin/catalogo/${result.id}`);
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  return (
    <Card
      title={product.name}
      href={`/admin/catalogo/${product.id}`}
      leading={
        product.image ? (
          <CatalogImage
            className="catalog-image-thumb"
            blobKey={product.image.blobKey}
            alt={product.image.altText}
            width={96}
            height={96}
            sizes="56px"
          />
        ) : (
          <span className="catalog-image-thumb catalog-image-empty">
            <Icon name="image" />
          </span>
        )
      }
      description={`${product.brand} · ${product.category}`}
      facts={[
        {
          key: 'status',
          label: 'Estado',
          value: <StatusText state={statusLabel(product.status)} />,
        },
        { key: 'type', label: 'Tipo', value: typeLabel(product.productType) },
        {
          key: 'price',
          label: 'Preço',
          value: priceRange(product.minPrice, product.maxPrice),
        },
        {
          key: 'variants',
          label: 'Variantes',
          value: variantCountText(product.variantCount),
        },
      ]}
      actions={
        canEdit
          ? [
              {
                key: 'duplicate',
                label: 'Duplicar',
                icon: 'copy',
                onClick: () => setConfirming(true),
              },
            ]
          : []
      }
    >
      {confirming ? (
        <ConfirmDialog
          open
          onOpenChange={setConfirming}
          label="Duplicar produto"
          title="Duplicar produto"
          description={`Cria um rascunho “Cópia de ${product.name}” com os mesmos dados e variantes, sem SKU e sem código de barras.`}
          confirmLabel="Duplicar produto"
          fields={{ id: product.id }}
          action={async () => {
            setConfirming(false);
            await duplicate();
          }}
        />
      ) : null}
    </Card>
  );
}
