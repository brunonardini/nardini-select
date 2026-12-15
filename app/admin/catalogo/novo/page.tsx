import { FormPage } from '@/components/form-page/form-page';
import { FormSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { listCategories } from '@/lib/catalog/io/categories';

import { PageContent } from '../../page-content';
import { createProductAction } from '../actions';
import { NewProductForm } from './new-product-form';

async function NewProduct({ ctx }: { ctx: AuthorizedContext }) {
  const [categories, brands] = await Promise.all([
    listCategories(ctx),
    listBrands(ctx),
  ]);
  return (
    <NewProductForm
      action={createProductAction}
      categories={categories.map(({ id, name, parentId }) => ({
        id,
        name,
        parentId,
      }))}
      brands={brands.map(({ id, name }) => ({ id, name }))}
    />
  );
}

export default async function NewProductPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.edit',
  });
  return (
    <FormPage
      backHref="/admin/catalogo"
      backLabel="Produtos"
      title="Novo produto"
      lede="Comece com o nome, a marca, a categoria e o tipo. O restante entra na página do produto."
    >
      <PageContent fallback={<FormSkeleton />}>
        <NewProduct ctx={ctx} />
      </PageContent>
    </FormPage>
  );
}
