'use client';

import { useState } from 'react';

import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { SelectField } from '@/components/select/select';
import { useNotice } from '@/components/toast/toast';

import { CategoryDialog } from './categorias/category-dialog';
import { BrandDialog } from './marcas/brand-dialog';

export type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
};
export type BrandOption = { id: string; name: string };

type Shared = {
  id: string;
  name: string;
  defaultValue: string;
  onValueChange?: (value: string) => void;
  error?: string;
  disabled?: boolean;
  disabledReason?: string;
  /** Shows the button that creates a new record in a dialog. */
  canCreate: boolean;
};

/**
 * A select with a button that creates a record in place. The new record
 * joins the options and becomes the choice.
 */
function Choice<T extends { id: string; name: string }>({
  label,
  createLabel,
  options,
  optionLabel,
  dialog,
  ...props
}: Shared & {
  label: string;
  createLabel: string;
  options: T[];
  optionLabel: (option: T) => string;
  dialog: (close: () => void, saved: (option: T) => void) => React.ReactNode;
}) {
  const [list, setList] = useState(options);
  const [value, setValue] = useState(props.defaultValue);
  const [key, setKey] = useState(0);
  const [creating, setCreating] = useState(false);

  return (
    <div className="catalog-row">
      <SelectField
        key={key}
        id={props.id}
        label={label}
        name={props.name}
        defaultValue={value}
        options={list.map((option) => ({
          value: option.id,
          label: optionLabel(option),
        }))}
        onValueChange={(next) => {
          setValue(next);
          props.onValueChange?.(next);
        }}
        error={props.error}
        disabled={props.disabled}
        disabledReason={props.disabledReason}
      />
      {props.canCreate ? (
        <Button
          type="button"
          variant="outline"
          size="compact"
          leadingIcon={<Icon name="plus" />}
          onClick={() => setCreating(true)}
        >
          {createLabel}
        </Button>
      ) : null}
      {creating
        ? dialog(
            () => setCreating(false),
            (option) => {
              setCreating(false);
              setList((current) => [...current, option]);
              setValue(option.id);
              setKey((current) => current + 1);
              props.onValueChange?.(option.id);
            },
          )
        : null}
    </div>
  );
}

export function CategoryChoice({
  categories,
  ...props
}: Shared & { categories: CategoryOption[] }) {
  const notice = useNotice();
  return (
    <Choice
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
}: Shared & { brands: BrandOption[] }) {
  const notice = useNotice();
  return (
    <Choice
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
