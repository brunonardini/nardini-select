import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { listCategories } from '@/lib/catalog/io/categories';

import { createProductAction } from '../actions';
import { NewProductForm } from './new-product-form';

export default async function NewProductPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.edit',
  });
  const [categories, brands] = await Promise.all([
    listCategories(ctx),
    listBrands(ctx),
  ]);
  return (
    <FormPage
      backHref="/admin/catalogo"
      backLabel="Produtos"
      title="Novo produto"
      lede="Comece com o nome, a marca, a categoria e o tipo. O restante entra na página do produto."
    >
      <NewProductForm
        action={createProductAction}
        categories={categories.map(({ id: categoryId, name, parentId }) => ({
          id: categoryId,
          name,
          parentId,
        }))}
        brands={brands.map(({ id, name }) => ({ id, name }))}
      />
    </FormPage>
  );
}
