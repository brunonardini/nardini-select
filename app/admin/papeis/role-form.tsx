'use client';

import { useRouter } from 'next/navigation';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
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
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import {
  ROLE_NAME_MAX,
  roleUserCountText,
  type RoleFormResult,
} from '@/lib/roles/logic/rules';

const LISTING = '/admin/papeis';
const NAME_ID = 'role-name';

type Props = {
  action: (
    previous: RoleFormResult | null,
    formData: FormData,
  ) => Promise<RoleFormResult>;
  /** Present when editing an existing role. */
  role?: { id: string; name: string; userCount: number };
  /** Why the name cannot change; null when it can. */
  blocked?: string | null;
};

/** Creates or edits a role. One save returns to the listing. */
export function RoleForm({ action, role, blocked = null }: Props) {
  const [state, dispatch, pending] = useActionState(action, null);
  const router = useRouter();
  const notice = useNotice();
  const summary = useRef<HTMLDivElement>(null);
  const handled = useRef<RoleFormResult | null>(null);
  const editing = Boolean(role);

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
      router.push(LISTING);
      return;
    }
    summary.current?.focus();
  }, [state, editing, notice, router]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const failed = state && !state.ok ? state : null;

  return (
    <form onSubmit={submit} noValidate>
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
