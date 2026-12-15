'use client';

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { MultiCheckboxField } from '@/components/multi-checkbox-field/multi-checkbox-field';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import {
  permissionCatalog,
  permissionKeys,
  type PermissionKey,
} from '@/lib/permissions/catalog';
import { normalizeGrants } from '@/lib/permissions/logic/check';
import {
  ROLE_NAME_MAX,
  roleUserCountText,
  type RoleFormResult,
} from '@/lib/roles/logic/rules';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

const LISTING = '/admin/papeis';
const NAME_ID = 'role-name';
const ADMIN_PERMISSIONS = 'O papel admin tem todas as permissões.';

/** Catalog keys grouped by area, in catalog order. */
const permissionGroups = permissionCatalog.reduce<
  {
    title: string;
    options: { value: string; label: string; description: string }[];
  }[]
>((groups, permission) => {
  const option = {
    value: permission.key,
    label: permission.label,
    description: permission.description,
  };
  const group = groups.find((item) => item.title === permission.group);
  if (group) group.options.push(option);
  else groups.push({ title: permission.group, options: [option] });
  return groups;
}, []);

type Props = {
  action: (
    previous: RoleFormResult | null,
    formData: FormData,
  ) => Promise<RoleFormResult>;
  /** Present when editing an existing role. */
  role?: {
    id: string;
    name: string;
    userCount: number;
    permissions: readonly PermissionKey[];
  };
  /** Why the role cannot change; null when it can. */
  blocked?: string | null;
};

/** Creates or edits a role. One save returns to the listing. */
export function RoleForm({ action, role, blocked = null }: Props) {
  const [state, dispatch, running] = useActionState(action, null);
  // A saved form stays busy until the next page replaces it.
  const pending = running || state?.ok === true;
  const navigation = useNavigation();
  const notice = useNotice();
  const summary = useRef<HTMLDivElement>(null);
  const handled = useRef<RoleFormResult | null>(null);
  const editing = Boolean(role);
  const [grants, setGrants] = useState<readonly string[]>(
    blocked ? permissionKeys : (role?.permissions ?? []),
  );

  /** Ticking a key adds what it needs; unticking one removes what needs it. */
  function changeGroup(groupKeys: readonly string[], next: string[]) {
    setGrants((current) =>
      normalizeGrants(current, [
        ...current.filter((key) => !groupKeys.includes(key)),
        ...next,
      ]),
    );
  }

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (state.ok) {
      notice(
        editing
          ? {
              variant: 'success',
              title: 'Alterações salvas',
              description: `O papel ${state.name} foi atualizado.`,
            }
          : {
              variant: 'success',
              title: 'Papel criado',
              description: `O papel ${state.name} já pode ser atribuído.`,
            },
      );
      navigation.push(LISTING);
      return;
    }
    summary.current?.focus();
  }, [state, editing, notice, navigation]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const failed = state && !state.ok ? state : null;

  return (
    <form onSubmit={submit} noValidate onKeyDown={enterToNextField}>
      {failed ? (
        <div ref={summary} tabIndex={-1}>
          <Alert
            variant="danger"
            icon="error"
            title="Revise os campos antes de salvar."
          >
            {failed.message ?? 'Corrija o campo Nome.'}
          </Alert>
          {failed.nameError ? (
            <ul className="form-error-links">
              <li>
                <a href={`#${NAME_ID}`}>Nome</a>
              </li>
            </ul>
          ) : null}
        </div>
      ) : null}
      {role ? <input type="hidden" name="id" value={role.id} /> : null}
      <fieldset disabled={pending} className="form-fieldset">
        <FormSection title="Identificação">
          <FormGrid>
            <FormField span={6}>
              <TextField
                id={NAME_ID}
                label="Nome"
                name="name"
                defaultValue={role?.name ?? ''}
                required
                maxLength={ROLE_NAME_MAX}
                autoComplete="off"
                disabled={Boolean(blocked)}
                disabledReason={blocked ?? undefined}
                error={failed?.nameError}
              />
            </FormField>
            {role ? (
              <FormField span={6}>
                <ReadOnlyField label="Usuários">
                  {roleUserCountText(role.userCount)}
                </ReadOnlyField>
              </FormField>
            ) : null}
          </FormGrid>
        </FormSection>
        <FormSection title="Permissões">
          <FormGrid>
            {permissionGroups.map((group) => {
              const groupKeys = group.options.map((option) => option.value);
              return (
                <FormField key={group.title}>
                  <MultiCheckboxField
                    legend={group.title}
                    name="permissions"
                    options={group.options}
                    value={grants.filter((key) => groupKeys.includes(key))}
                    onValueChange={(next) => changeGroup(groupKeys, next)}
                    disabled={Boolean(blocked)}
                    disabledReason={blocked ? ADMIN_PERMISSIONS : undefined}
                  />
                </FormField>
              );
            })}
          </FormGrid>
        </FormSection>
      </fieldset>
      <FormActions>
        <Button href={LISTING} variant="secondary">
          {blocked ? 'Voltar à listagem' : 'Cancelar'}
        </Button>
        {blocked ? null : (
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            {editing ? 'Salvar alterações' : 'Criar papel'}
          </Button>
        )}
      </FormActions>
    </form>
  );
}
