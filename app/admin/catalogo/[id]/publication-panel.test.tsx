import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import {
  activateProductAction,
  archiveProductAction,
  deleteDraftAction,
  restoreProductAction,
} from '../status-actions';
import { PRODUCT_ID } from './fixtures';
import { PublicationPanel } from './publication-panel';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('../status-actions', () => ({
  activateProductAction: vi.fn(),
  archiveProductAction: vi.fn(),
  restoreProductAction: vi.fn(),
  deleteDraftAction: vi.fn(),
}));

const activate = vi.mocked(activateProductAction);
const archive = vi.mocked(archiveProductAction);
const restore = vi.mocked(restoreProductAction);
const remove = vi.mocked(deleteDraftAction);

const pendingItems = [
  { key: 'images', label: 'Uma imagem com texto alternativo', href: '#p' },
];

function renderPanel(
  props: Partial<Parameters<typeof PublicationPanel>[0]> = {},
) {
  const onChanged = vi.fn();
  render(
    <ToastProvider>
      <main>
        <PublicationPanel
          productId={PRODUCT_ID}
          name="Bifinho de frango"
          version={4}
          status="draft"
          activatedAt={null}
          checklist={[]}
          canPublish
          onChanged={onChanged}
          {...props}
        />
      </main>
    </ToastProvider>,
  );
  return onChanged;
}

const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => vi.clearAllMocks());

describe('PublicationPanel', () => {
  it('keeps Ativar disabled while anything is pending', () => {
    renderPanel({ checklist: pendingItems });
    expect(screen.getByText('Rascunho')).toBeInTheDocument();
    const panel = screen.getByRole('region', {
      name: 'Pendências para publicar',
    });
    expect(
      within(panel).getByRole('link', {
        name: 'Uma imagem com texto alternativo',
      }),
    ).toBeInTheDocument();
    expect(
      within(panel).getByText('Resolva os itens abaixo para ativar o produto.'),
    ).toBeInTheDocument();
    expect(button('Ativar')).toBeDisabled();
    expect(button('Excluir rascunho')).toBeEnabled();
  });

  it('activates a complete draft and reports the new version', async () => {
    activate.mockResolvedValue({ ok: true, version: 5, status: 'active' });
    const onChanged = renderPanel();
    expect(
      screen.getByText('Nada pendente. O produto pode ser ativado.'),
    ).toBeInTheDocument();
    await userEvent.click(button('Ativar'));
    expect(activate).toHaveBeenCalledWith({ id: PRODUCT_ID, version: 4 });
    expect(await screen.findByText('Produto ativado')).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledWith(5);
  });

  it('shows a refusal and reloads the data', async () => {
    activate.mockResolvedValue({
      ok: false,
      errors: { form: 'Resolva as pendências para publicar: Uma imagem.' },
    });
    const onChanged = renderPanel();
    await userEvent.click(button('Ativar'));
    expect(
      await screen.findByText(
        'Resolva as pendências para publicar: Uma imagem.',
      ),
    ).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('falls back to a generic message on a refusal without text', async () => {
    activate.mockResolvedValueOnce({ ok: false, errors: {} });
    renderPanel();
    await userEvent.click(button('Ativar'));
    expect(
      (await screen.findAllByText('Tente novamente.')).length,
    ).toBeGreaterThan(0);
  });

  it('reports a failed request and enables the button again', async () => {
    activate.mockRejectedValueOnce(new Error('offline'));
    const onChanged = renderPanel();
    await userEvent.click(button('Ativar'));
    expect(
      (await screen.findAllByText('Tente novamente.')).length,
    ).toBeGreaterThan(0);
    await waitFor(() => expect(button('Ativar')).toBeEnabled());
    expect(refresh).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('archives an active product after a confirmation', async () => {
    archive.mockResolvedValue({ ok: true, version: 9, status: 'archived' });
    const onChanged = renderPanel({
      status: 'active',
      activatedAt: '2026-12-01',
      version: 8,
      checklist: pendingItems,
    });
    expect(
      screen.getByText(
        'Este produto está ativo, mas os dados salvos não estão completos.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ativar' })).toBeNull();
    await userEvent.click(button('Arquivar'));
    const dialog = await screen.findByRole('dialog', {
      name: 'Arquivar produto',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Arquivar' }),
    );
    await waitFor(() =>
      expect(archive).toHaveBeenCalledWith({ id: PRODUCT_ID, version: 8 }),
    );
    expect(await screen.findByText('Produto arquivado')).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledWith(9);
  });

  it('closes the archive confirmation without archiving', async () => {
    renderPanel({ status: 'active', activatedAt: '2026-12-01' });
    expect(
      screen.getByText('Nada pendente. O produto continua completo.'),
    ).toBeInTheDocument();
    await userEvent.click(button('Arquivar'));
    const dialog = await screen.findByRole('dialog', {
      name: 'Arquivar produto',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Arquivar produto' }),
      ).toBeNull(),
    );
    expect(archive).not.toHaveBeenCalled();
  });

  it('restores an archived product when complete', async () => {
    restore.mockResolvedValue({ ok: true, version: 3, status: 'active' });
    const onChanged = renderPanel({
      status: 'archived',
      activatedAt: '2026-12-01',
    });
    await userEvent.click(button('Restaurar'));
    expect(await screen.findByText('Produto restaurado')).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledWith(3);
  });

  it('deletes a draft and returns to the listing', async () => {
    remove.mockResolvedValue({ ok: true, version: 4, status: null });
    const onChanged = renderPanel();
    await userEvent.click(button('Excluir rascunho'));
    const dialog = await screen.findByRole('dialog', {
      name: 'Excluir rascunho',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Excluir rascunho' }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/catalogo'));
    expect(await screen.findByText('Rascunho excluído')).toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('archives a draft in use instead of deleting it', async () => {
    archive.mockResolvedValue({ ok: true, version: 5, status: 'archived' });
    const onChanged = renderPanel({ inUse: true, checklist: pendingItems });
    expect(
      screen.queryByRole('button', { name: 'Excluir rascunho' }),
    ).toBeNull();
    await userEvent.click(button('Arquivar rascunho'));
    const dialog = await screen.findByRole('dialog', {
      name: 'Arquivar rascunho',
    });
    expect(dialog).toHaveTextContent(/apague-os antes nas variantes deste/);
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Arquivar rascunho' }),
    );
    expect(await screen.findByText('Rascunho arquivado')).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledWith(5);
  });

  it('restores an archived draft with items pending', async () => {
    restore.mockResolvedValue({ ok: true, version: 6, status: 'draft' });
    const onChanged = renderPanel({
      status: 'archived',
      checklist: pendingItems,
    });
    expect(
      screen.getByText('Restaure o rascunho para continuar o cadastro.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/para ativar o produto/)).toBeNull();
    await userEvent.click(button('Restaurar rascunho'));
    expect(await screen.findByText('Rascunho restaurado')).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledWith(6);
  });

  it('does not announce that a complete archived draft can be activated', () => {
    renderPanel({ status: 'archived' });
    expect(
      screen.getByText('Restaure o rascunho para continuar o cadastro.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/pode ser ativado/)).toBeNull();
  });

  it('shows the checklist without buttons to a role that cannot publish', () => {
    renderPanel({ canPublish: false, checklist: pendingItems });
    expect(
      screen.getByText(/Seu papel não ativa nem arquiva produtos/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
