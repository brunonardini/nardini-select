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
import { Avatar } from '@/components/avatar/avatar';
import { Button } from '@/components/button/button';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import {
  DISPLAY_NAME_MAX,
  type ProfileFormResult,
} from '@/lib/users/logic/rules';
import { enterToNextField } from '@/components/form-actions/enter-to-next';

type Field = 'display_name' | 'foto';

const fieldIds: Record<Field, string> = {
  display_name: 'profile-display-name',
  foto: 'profile-photo',
};

const fieldLabels: Record<Field, string> = {
  display_name: 'Nome de exibição',
  foto: 'Foto',
};

type Props = {
  action: (
    previous: ProfileFormResult | null,
    formData: FormData,
  ) => Promise<ProfileFormResult>;
  userId: string;
  displayName: string;
  email: string;
  photoSource: string;
  hasGooglePhoto: boolean;
};

function summaryText(fields: Field[]): string {
  const names = fields.map((field) => fieldLabels[field]);
  return names.length === 1
    ? `Corrija o campo ${names[0]}.`
    : `Corrija os campos ${names.join(' e ')}.`;
}

/** The viewer's own profile. One save returns to the Admin home. */
export function ProfileForm({
  action,
  userId,
  displayName,
  email,
  photoSource,
  hasGooglePhoto,
}: Props) {
  const [state, dispatch, running] = useActionState(action, null);
  // A saved form stays busy until the next page replaces it.
  const pending = running || state?.ok === true;
  const [photo, setPhoto] = useState(
    photoSource === 'provider' ? 'provider' : 'none',
  );
  const navigation = useNavigation();
  const notice = useNotice();
  const summary = useRef<HTMLDivElement>(null);
  const handled = useRef<ProfileFormResult | null>(null);
  const fields = state && !state.ok ? state.fields : {};
  const invalid = Object.keys(fields) as Field[];

  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (state.ok) {
      notice({
        variant: 'success',
        title: 'Perfil atualizado',
        description: 'As alterações foram salvas.',
      });
      navigation.push('/admin');
      return;
    }
    summary.current?.focus();
  }, [state, notice, navigation]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const photoDescribedBy =
    [
      hasGooglePhoto ? null : `${fieldIds.foto}-reason`,
      fields.foto ? `${fieldIds.foto}-error` : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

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
      <fieldset disabled={pending} className="form-fieldset">
        <FormSection title="Identificação">
          <FormGrid>
            <FormField span={6}>
              <TextField
                id={fieldIds.display_name}
                label="Nome de exibição"
                name="display_name"
                defaultValue={displayName}
                required
                maxLength={DISPLAY_NAME_MAX}
                autoComplete="nickname"
                error={fields.display_name}
              />
            </FormField>
            <FormField span={6}>
              <ReadOnlyField label="E-mail">{email}</ReadOnlyField>
            </FormField>
          </FormGrid>
        </FormSection>
        <FormSection title="Foto">
          <div className="photo-choice">
            <Avatar
              name={displayName || null}
              src={photo === 'provider' ? `/admin/api/avatar/${userId}` : null}
            />
            <fieldset
              id={fieldIds.foto}
              tabIndex={-1}
              className="choice"
              aria-invalid={fields.foto ? true : undefined}
              aria-describedby={photoDescribedBy}
            >
              <legend className="text-field-label">Foto exibida</legend>
              <label>
                <input
                  type="radio"
                  name="foto"
                  value="provider"
                  checked={photo === 'provider'}
                  onChange={() => setPhoto('provider')}
                  disabled={!hasGooglePhoto}
                />
                Foto do Google
              </label>
              <label>
                <input
                  type="radio"
                  name="foto"
                  value="none"
                  checked={photo === 'none'}
                  onChange={() => setPhoto('none')}
                />
                Sem foto
              </label>
              {hasGooglePhoto ? null : (
                <p
                  id={`${fieldIds.foto}-reason`}
                  className="text-field-description text-field-reason"
                >
                  <Icon name="lock" className="text-field-message-icon" />
                  Não há uma foto do Google salva.
                </p>
              )}
              {fields.foto ? (
                <p id={`${fieldIds.foto}-error`} className="text-field-error">
                  <Icon name="error" className="text-field-message-icon" />
                  {fields.foto}
                </p>
              ) : null}
            </fieldset>
          </div>
        </FormSection>
      </fieldset>
      <FormActions>
        <Button href="/admin" variant="secondary">
          Cancelar
        </Button>
        <Button type="submit" loading={pending} loadingLabel="Salvando…">
          Salvar alterações
        </Button>
      </FormActions>
    </form>
  );
}
