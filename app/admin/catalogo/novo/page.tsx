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
      backLabel="Catálogo"
      title="Novo produto"
      lede="Comece com o nome, o tipo, a categoria e a marca. O restante entra na página do produto."
    >
      <NewProductForm
        action={createProductAction}
        categories={categories.map((item) => ({
          id: item.id,
          name: item.parentId ? `— ${item.name}` : item.name,
        }))}
        brands={brands.map(({ id, name }) => ({ id, name }))}
      />
    </FormPage>
  );
}
