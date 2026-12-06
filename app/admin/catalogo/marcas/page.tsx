import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { can } from '@/lib/permissions/logic/check';

import { BrandsList } from './brands-list';

export default async function BrandsPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.view',
  });
  const brands = await listBrands(ctx);
  return (
    <FormPage
      backHref="/admin/catalogo"
      backLabel="Catálogo"
      title="Marcas"
      lede="Uma marca em uso não pode ser excluída. Renomear atualiza a busca dos produtos."
    >
      <BrandsList brands={brands} canEdit={can(ctx.viewer, 'catalog.edit')} />
    </FormPage>
  );
}
