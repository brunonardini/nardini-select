import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { requirePage } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { listCategories } from '@/lib/catalog/io/categories';
import { listProducts } from '@/lib/catalog/io/products';
import { parseProductQuery } from '@/lib/catalog/logic/list-query';
import { can } from '@/lib/permissions/logic/check';

import styles from './catalog.module.css';
import { ProductsList } from './products-list';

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
  const [result, categories, brands] = await Promise.all([
    listProducts(ctx, query),
    listCategories(ctx),
    listBrands(ctx),
  ]);
  const canEdit = can(ctx.viewer, 'catalog.edit');

  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageHeader
          title="Catálogo"
          action={
            <div className={styles.headerActions}>
              <Button href="/admin/catalogo/categorias" variant="secondary">
                Categorias
              </Button>
              <Button href="/admin/catalogo/marcas" variant="secondary">
                Marcas
              </Button>
              {canEdit ? (
                <Button
                  href="/admin/catalogo/novo"
                  leadingIcon={<Icon name="catalog" />}
                >
                  Novo produto
                </Button>
              ) : null}
            </div>
          }
        />
        <ProductsList
          query={query}
          result={result}
          categories={categories.map(({ id, name }) => ({ id, name }))}
          brands={brands.map(({ id, name }) => ({ id, name }))}
          canEdit={canEdit}
        />
      </div>
    </div>
  );
}
