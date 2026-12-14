'use client';

import {
  useActionState,
  useEffect,
  useRef,
  startTransition,
  type FormEvent,
  type ReactNode,
} from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { SelectField } from '@/components/select/select';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import {
  NO_ROLE,
  type UserFormField,
  type UserFormResult,
} from '@/lib/users/logic/rules';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

const LISTING = '/admin/usuarios';

const fieldIds: Record<UserFormField, string> = {
  full_name: 'user-full-name',
  role_id: 'user-role',
};

const fieldLabels: Record<UserFormField, string> = {
  full_name: 'Nome completo',
  role_id: 'Papel',
};

function summaryText(fields: UserFormField[]): string {
  const names = fields.map((field) => fieldLabels[field]);
  return names.length === 1
    ? `Corrija o campo ${names[0]}.`
    : `Corrija os campos ${names.join(' e ')}.`;
}

export function UserForm({
  action,
  user,
  roles,
  blocked,
  status,
  dates,
}: {
  action: (
    previous: UserFormResult | null,
    formData: FormData,
  ) => Promise<UserFormResult>;
  user: {
    id: string;
    name: string;
    fullName: string | null;
    displayName: string | null;
    email: string;
    roleId: string | null;
  };
  roles: { id: string; name: string }[];
  /** Why each editable field is blocked for this viewer; null when allowed. */
  blocked: { fullName: string | null; role: string | null };
  status: ReactNode;
  dates: {
    invitedAt: ReactNode;
    registeredAt: ReactNode;
    lastLoginAt: ReactNode;
  };
}) {
  const [state, dispatch, running] = useActionState(action, null);
  // A saved form stays busy until the next page replaces it.
  const pending = running || state?.ok === true;
  const navigation = useNavigation();
  const notice = useNotice();
  const summary = useRef<HTMLDivElement>(null);
  const fields = state && !state.ok ? state.fields : {};
  const invalid = Object.keys(fields) as UserFormField[];
  const editable = !blocked.fullName || !blocked.role;

  const handled = useRef<UserFormResult | null>(null);

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (state.ok) {
      notice({
        variant: 'success',
        title: 'Alterações salvas',
        description: `Os dados de ${user.name} foram atualizados.`,
      });
      navigation.push(LISTING);
      return;
    }
    summary.current?.focus();
  }, [state, notice, navigation, user.name]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const options = [
    { value: NO_ROLE, label: 'Sem papel' },
    ...roles.map((role) => ({ value: role.id, label: role.name })),
  ];

  return (
    <form onSubmit={submit} noValidate onKeyDown={enterToNextField}>
      {state && !state.ok ? (
        <div ref={summary} tabIndex={-1}>
          <Alert
            variant="danger"
            icon="error"
            title="Revise os campos antes de salvar."
          >
            {state.message ?? summaryText(invalid)}
          </Alert>
          {invalid.length > 0 ? (
            <ul className="form-error-links">
              {invalid.map((field) => (
                <li key={field}>
                  <a href={`#${fieldIds[field]}`}>{fieldLabels[field]}</a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <input type="hidden" name="id" value={user.id} />
      <fieldset disabled={pending} className="form-fieldset">
        <FormSection title="Identificação">
          <FormGrid>
            <FormField>
              <TextField
                id={fieldIds.full_name}
                label="Nome completo"
                name="full_name"
                defaultValue={user.fullName ?? ''}
                required
                autoComplete="off"
                disabled={Boolean(blocked.fullName)}
                disabledReason={blocked.fullName ?? undefined}
                error={fields.full_name}
              />
            </FormField>
            <FormField span={6}>
              <ReadOnlyField label="Nome de exibição">
                {user.displayName}
              </ReadOnlyField>
            </FormField>
            <FormField span={6}>
              <ReadOnlyField label="E-mail">{user.email}</ReadOnlyField>
            </FormField>
          </FormGrid>
        </FormSection>
        <FormSection title="Acesso">
          <FormGrid>
            <FormField span={6}>
              <SelectField
                id={fieldIds.role_id}
                label="Papel"
                name="role_id"
                defaultValue={user.roleId ?? NO_ROLE}
                options={options}
                disabled={Boolean(blocked.role)}
                disabledReason={blocked.role ?? undefined}
                error={fields.role_id}
              />
            </FormField>
            <FormField span={6}>
              <ReadOnlyField label="Estado">{status}</ReadOnlyField>
            </FormField>
          </FormGrid>
        </FormSection>
        <FormSection title="Histórico">
          <FormGrid>
            <FormField span={4}>
              <ReadOnlyField label="Convidado em">
                {dates.invitedAt}
              </ReadOnlyField>
            </FormField>
            <FormField span={4}>
              <ReadOnlyField label="Cadastro">
                {dates.registeredAt}
              </ReadOnlyField>
            </FormField>
            <FormField span={4}>
              <ReadOnlyField label="Último acesso">
                {dates.lastLoginAt}
              </ReadOnlyField>
            </FormField>
          </FormGrid>
        </FormSection>
      </fieldset>
      <FormActions>
        <Button href={LISTING} variant="secondary">
          {editable ? 'Cancelar' : 'Voltar à listagem'}
        </Button>
        {editable ? (
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar alterações
          </Button>
        ) : null}
      </FormActions>
    </form>
  );
}
