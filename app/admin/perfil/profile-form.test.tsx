import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { ProfileFormResult } from '@/lib/users/logic/rules';

import { ProfileForm } from './profile-form';

const push = vi.fn();
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

type Action = (
  previous: ProfileFormResult | null,
  data: FormData,
) => Promise<ProfileFormResult>;

const base = {
  userId: 'a1d10000-0000-4000-8000-000000000010',
  displayName: 'Ana',
  email: 'ana@example.com',
  photoSource: 'none',
  hasGooglePhoto: false,
};

function renderForm(props: Partial<Parameters<typeof ProfileForm>[0]> = {}) {
  render(
    <ToastProvider>
      <ProfileForm action={vi.fn<Action>()} {...base} {...props} />
    </ToastProvider>,
  );
}

describe('ProfileForm', () => {
  beforeEach(() => push.mockReset());

  it('shows read-only identity and explains a missing Google photo', () => {
    renderForm();
    expect(
      screen.getByRole('textbox', { name: 'Nome de exibição' }),
    ).toHaveValue('Ana');
    expect(screen.getByText('ana@example.com')).toBeVisible();
    expect(screen.queryByText('Nome completo')).toBeNull();
    expect(
      screen.getByRole('radio', { name: 'Foto do Google' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('group', { name: 'Foto exibida' }),
    ).toHaveAccessibleDescription('Não há uma foto do Google salva.');
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/admin',
    );
  });

  it('switches the preview between the Google photo and initials', async () => {
    renderForm({ photoSource: 'provider', hasGooglePhoto: true });
    const google = screen.getByRole('radio', { name: 'Foto do Google' });
    expect(google).toBeChecked();
    expect(document.querySelector('img')).not.toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: 'Sem foto' }));
    expect(document.querySelector('img')).toBeNull();
    await userEvent.click(google);
    expect(google).toBeChecked();
  });

  it('saves, announces and returns to the home', async () => {
    const action = vi.fn<Action>(async () => ({ ok: true }));
    renderForm({ action });
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin'));
    // Busy until the listing replaces the form.
    expect(screen.getByRole('button', { name: 'Salvando…' })).toBeDisabled();
    expect(action.mock.calls[0]![1].get('foto')).toBe('none');
    expect(await screen.findByText('Perfil atualizado')).toBeVisible();
  });

  it('marks invalid fields and focuses the summary', async () => {
    renderForm({
      displayName: '',
      action: async () => ({
        ok: false,
        fields: {
          display_name: 'Informe o nome de exibição.',
          foto: 'Escolha a foto do Google ou nenhuma.',
        },
      }),
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Corrija os campos Nome de exibição e Foto.',
    );
    expect(alert.parentElement).toHaveFocus();
    expect(
      screen.getByRole('textbox', { name: 'Nome de exibição' }),
    ).toHaveAccessibleDescription('Informe o nome de exibição.');
    expect(screen.getByRole('group', { name: 'Foto exibida' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(push).not.toHaveBeenCalled();
  });

  it('names one field or shows a form refusal', async () => {
    const action = vi
      .fn<Action>()
      .mockResolvedValueOnce({
        ok: false,
        fields: { display_name: 'Informe o nome de exibição.' },
      })
      .mockResolvedValueOnce({
        ok: false,
        fields: {},
        message: 'Usuário não encontrado.',
      });
    renderForm({ action });
    const save = screen.getByRole('button', { name: 'Salvar alterações' });
    await userEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Corrija o campo Nome de exibição.',
    );
    await userEvent.click(save);
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Usuário não encontrado.',
      ),
    );
  });
});
