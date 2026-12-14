'use client';

import { FormField, FormGrid } from '@/components/form-grid/form-grid';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import { FiltersAction } from '@/components/toolbar/FiltersAction';
import { Toolbar } from '@/components/toolbar';
import { auditCatalog, type AuditAction } from '@/lib/audit/logic/actions';
import {
  AUDIT_ENTITY_TYPES,
  auditFilterCount,
  auditHref,
  parseAuditQuery,
  type AuditEntityType,
  type AuditFilters,
} from '@/lib/audit/logic/query';

const ACTIONS = Object.keys(auditCatalog) as AuditAction[];
const ANY = 'todos';

export const ENTITY_LABELS: Record<AuditEntityType, string> = {
  user: 'Usuário',
  invitation: 'Convite',
  role: 'Papel',
  product: 'Produto',
  variant: 'Variante',
  category: 'Categoria',
  brand: 'Marca',
  purchase: 'Compra',
  supplier: 'Fornecedor',
};

function valuesOf(data: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  data.forEach((value, key) => {
    if (typeof value === 'string' && value !== ANY) values[key] = value;
  });
  return values;
}

/** Filters in a dialog. Applying or clearing them reloads the first page. */
export function AuditToolbar({ filters }: { filters: AuditFilters }) {
  const navigation = useNavigation();
  const count = auditFilterCount(filters);

  return (
    <Toolbar>
      <Toolbar.Content>
        <p className="sr-only">
          {count ? `${count} filtros aplicados` : 'Sem filtros'}
        </p>
      </Toolbar.Content>
      <Toolbar.Actions>
        <FiltersAction
          label={count ? `Filtros (${count})` : 'Filtros'}
          title="Filtrar eventos"
          submitLabel="Aplicar filtros"
          clearLabel="Limpar filtros"
          onSubmit={(data) =>
            navigation.push(
              auditHref(parseAuditQuery(valuesOf(data)).filters, null),
            )
          }
          onClear={() => navigation.push(auditHref(EMPTY, null))}
        >
          <FormGrid>
            <FormField span={6}>
              <SelectField
                label="Ação"
                name="acao"
                defaultValue={filters.action ?? ANY}
                options={[
                  { value: ANY, label: 'Todas' },
                  ...ACTIONS.map((action) => ({
                    value: action,
                    label: action,
                  })),
                ]}
              />
            </FormField>
            <FormField span={6}>
              <SelectField
                label="Tipo"
                name="entidade"
                defaultValue={filters.entityType ?? ANY}
                options={[
                  { value: ANY, label: 'Todos' },
                  ...AUDIT_ENTITY_TYPES.map((type) => ({
                    value: type,
                    label: ENTITY_LABELS[type],
                  })),
                ]}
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
            <FormField span={6}>
              <TextField
                label="Ator"
                name="ator"
                defaultValue={filters.actorId ?? ''}
                placeholder="ID do ator"
                autoComplete="off"
              />
            </FormField>
            <FormField span={6}>
              <TextField
                label="Entidade"
                name="entidade_id"
                defaultValue={filters.entityId ?? ''}
                placeholder="ID da entidade"
                autoComplete="off"
              />
            </FormField>
          </FormGrid>
        </FiltersAction>
      </Toolbar.Actions>
    </Toolbar>
  );
}

const EMPTY: AuditFilters = {
  actorId: null,
  action: null,
  entityType: null,
  entityId: null,
  from: null,
  to: null,
};
