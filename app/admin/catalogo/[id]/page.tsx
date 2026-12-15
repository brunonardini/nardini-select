import { notFound } from 'next/navigation';

import { FormPage } from '@/components/form-page/form-page';
import { FormSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { listCategories } from '@/lib/catalog/io/categories';
import { listComponentChoices } from '@/lib/catalog/io/kits';
import { getProduct } from '@/lib/catalog/io/products';
import { statusLabel } from '@/lib/catalog/logic/types';
import { variantsHaveMovements } from '@/lib/inventory/io/movements';
import { variantsHavePurchases } from '@/lib/purchasing/io/purchases';
import { isUuid } from '@/lib/users/logic/rules';
import { can } from '@/lib/permissions/logic/check';

import { PageContent } from '../../page-content';
import { ProductForm } from './product-form';

type Product = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

async function ProductData({
  ctx,
  product,
  canEdit,
}: {
  ctx: AuthorizedContext;
  product: Product;
  canEdit: boolean;
}) {
  const [categories, brands] = await Promise.all([
    listCategories(ctx),
    listBrands(ctx),
  ]);
  const componentChoices =
    canEdit && product.form.productType === 'kit'
      ? await listComponentChoices(ctx)
      : [];
  // Only a draft that was never active can be deleted or, in use, archived.
  const variantIds = product.variants.map((variant) => variant.id);
  const inUse =
    product.status === 'draft' && !product.activatedAt
      ? (await variantsHaveMovements(ctx, variantIds)) ||
        (await variantsHavePurchases(ctx, variantIds))
      : false;

  return (
    <ProductForm
      product={product}
      categories={categories.map(({ id, name, parentId }) => ({
        id,
        name,
        parentId,
      }))}
      brands={brands.map(({ id, name }) => ({ id, name }))}
      componentChoices={componentChoices}
      canEdit={canEdit}
      canPublish={can(ctx.viewer, 'catalog.publish')}
      inUse={inUse}
    />
  );
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.view',
  });
  const { id } = await params;
  const product = isUuid(id) ? await getProduct(ctx, id) : null;
  if (!product) notFound();
  const canEdit = can(ctx.viewer, 'catalog.edit');

  return (
    <FormPage
      backHref="/admin/catalogo"
      backLabel="Produtos"
      title={product.form.name}
      lede={
        canEdit
          ? `${statusLabel(product.status)}. Edite os dados e salve; variantes, componentes e imagens têm o próprio botão de salvar.`
          : `${statusLabel(product.status)}. Seu papel pode ver o catálogo, sem alterar.`
      }
    >
      <PageContent fallback={<FormSkeleton />}>
        <ProductData
          key={product.id}
          ctx={ctx}
          product={product}
          canEdit={canEdit}
        />
      </PageContent>
    </FormPage>
  );
}
