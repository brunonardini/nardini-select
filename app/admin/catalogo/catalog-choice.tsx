'use client';

import { useNotice } from '@/components/toast/toast';

import { RecordChoice, type RecordChoiceProps } from '../record-choice';
import { CategoryDialog } from './categorias/category-dialog';
import { BrandDialog } from './marcas/brand-dialog';

export type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
};
export type BrandOption = { id: string; name: string };

export function CategoryChoice({
  categories,
  ...props
}: RecordChoiceProps & { categories: CategoryOption[] }) {
  const notice = useNotice();
  return (
    <RecordChoice
      {...props}
      label="Categoria"
      createLabel="Nova categoria"
      options={categories}
      optionLabel={(item) => (item.parentId ? `— ${item.name}` : item.name)}
      dialog={(close, saved) => (
        <CategoryDialog
          category={null}
          roots={categories.filter((item) => item.parentId === null)}
          onClose={close}
          onSaved={(category) => {
            notice({
              variant: 'success',
              title: 'Categoria criada',
              description: `A categoria ${category.name} já está escolhida.`,
            });
            saved(category);
          }}
        />
      )}
    />
  );
}

export function BrandChoice({
  brands,
  ...props
}: RecordChoiceProps & { brands: BrandOption[] }) {
  const notice = useNotice();
  return (
    <RecordChoice
      {...props}
      label="Marca"
      createLabel="Nova marca"
      options={brands}
      optionLabel={(item) => item.name}
      dialog={(close, saved) => (
        <BrandDialog
          brand={null}
          onClose={close}
          onSaved={(brand) => {
            notice({
              variant: 'success',
              title: 'Marca criada',
              description: `A marca ${brand.name} já está escolhida.`,
            });
            saved(brand);
          }}
        />
      )}
    />
  );
}
