import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';
import { listCategories } from '@/lib/catalog/io/categories';
import { can } from '@/lib/permissions/logic/check';

import { CategoriesList } from './categories-list';

export default async function CategoriesPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.view',
  });
  const categories = await listCategories(ctx);
  return (
    <FormPage
      backHref="/admin/catalogo"
      backLabel="Catálogo"
      title="Categorias"
      lede="A ordem aqui é a ordem da vitrine. Uma categoria em uso não pode ser excluída."
    >
      <CategoriesList
        categories={categories}
        canEdit={can(ctx.viewer, 'catalog.edit')}
      />
    </FormPage>
  );
}
