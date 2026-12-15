import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { listCategories } from '@/lib/catalog/io/categories';
import { listProducts } from '@/lib/catalog/io/products';
import {
  parseProductQuery,
  type ProductListQuery,
} from '@/lib/catalog/logic/list-query';
import { can } from '@/lib/permissions/logic/check';

import { PageContent } from '../page-content';
import styles from './catalog.module.css';
import { ProductsList } from './products-list';

async function Products({
  ctx,
  query,
  canEdit,
}: {
  ctx: AuthorizedContext;
  query: ProductListQuery;
  canEdit: boolean;
}) {
  const [result, categories, brands] = await Promise.all([
    listProducts(ctx, query),
    listCategories(ctx),
    listBrands(ctx),
  ]);
  return (
    <ProductsList
      query={query}
      result={result}
      categories={categories.map(({ id, name }) => ({ id, name }))}
      brands={brands.map(({ id, name }) => ({ id, name }))}
      canEdit={canEdit}
    />
  );
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.view',
  });
  const query = parseProductQuery(await searchParams);
  const canEdit = can(ctx.viewer, 'catalog.edit');

  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageHeader
          title="Catálogo de Produtos"
          action={
            canEdit ? (
              <Button
                href="/admin/catalogo/novo"
                leadingIcon={<Icon name="catalog" />}
              >
                Novo produto
              </Button>
            ) : undefined
          }
        />
        <PageContent fallback={<ListingSkeleton toolbar />}>
          <Products ctx={ctx} query={query} canEdit={canEdit} />
        </PageContent>
      </div>
    </div>
  );
}
