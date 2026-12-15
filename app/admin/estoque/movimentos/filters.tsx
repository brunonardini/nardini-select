'use client';

import { ComboboxField } from '@/components/combobox-field/combobox-field';
import { FormField, FormGrid } from '@/components/form-grid/form-grid';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import { Toolbar } from '@/components/toolbar';
import { FiltersAction } from '@/components/toolbar/FiltersAction';
import {
  KIND_SLUGS,
  kindSlug,
  movementFilterCount,
  movementsHref,
  NO_FILTERS,
  parseMovementQuery,
  type MovementFilters,
} from '@/lib/inventory/logic/movements-query';
import { kindLabel, reasonOptions } from '@/lib/inventory/logic/reasons';

const ANY = 'todos';

function valuesOf(data: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  data.forEach((value, key) => {
    if (typeof value === 'string' && value !== ANY) values[key] = value;
  });
  return values;
}

/** Filters in a dialog. Applying or clearing them reloads the first page. */
export function MovementsToolbar({
  filters,
  choices,
}: {
  filters: MovementFilters;
  choices: { value: string; label: string }[];
}) {
  const navigation = useNavigation();
  const count = movementFilterCount(filters);

  return (
    <Toolbar>
      <Toolbar.Content>
        <p className="sr-only">
          {count === 0
            ? 'Sem filtros'
            : count === 1
              ? '1 filtro aplicado'
              : `${count} filtros aplicados`}
        </p>
      </Toolbar.Content>
      <Toolbar.Actions>
        <FiltersAction
          label={count ? `Filtros (${count})` : 'Filtros'}
          title="Filtrar movimentos"
          submitLabel="Aplicar filtros"
          clearLabel="Limpar filtros"
          onSubmit={(data) =>
            navigation.push(
              movementsHref(parseMovementQuery(valuesOf(data)).filters, null),
            )
          }
          onClear={() => navigation.push(movementsHref(NO_FILTERS, null))}
        >
          <FormGrid>
            <FormField>
              <ComboboxField
                label="Produto"
                name="variante"
                placeholder="Todos os produtos"
                defaultValue={filters.variantId ?? ''}
                options={choices}
              />
            </FormField>
            <FormField span={6}>
              <SelectField
                label="Tipo"
                name="tipo"
                defaultValue={filters.kind ? kindSlug(filters.kind) : ANY}
                options={[
                  { value: ANY, label: 'Todos' },
                  ...Object.entries(KIND_SLUGS).map(([value, kind]) => ({
                    value,
                    label: kindLabel(kind),
                  })),
                ]}
              />
            </FormField>
            <FormField span={6}>
              <SelectField
                label="Motivo"
                name="motivo"
                defaultValue={filters.reason ?? ANY}
                options={[{ value: ANY, label: 'Todos' }, ...reasonOptions()]}
              />
            </FormField>
            <FormField span={6}>
              <TextField
                label="De"
                type="date"
                name="de"
                defaultValue={filters.from ?? ''}
              />
            </FormField>
            <FormField span={6}>
              <TextField
                label="Até"
                type="date"
                name="ate"
                defaultValue={filters.to ?? ''}
              />
            </FormField>
          </FormGrid>
        </FiltersAction>
      </Toolbar.Actions>
    </Toolbar>
  );
}
