import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { ImageRow } from '@/lib/catalog/io/images';
import { resizeImage } from '@/lib/catalog/io/resize-image';

import {
  moveImageAction,
  removeImageAction,
  updateImageAction,
} from '../actions';
import { PRODUCT_ID } from './fixtures';
import { ImagesSection } from './images-section';
import { uploadImage } from './upload-image';

vi.mock('../actions', () => ({
  updateImageAction: vi.fn(),
  moveImageAction: vi.fn(),
  removeImageAction: vi.fn(),
}));
vi.mock('./upload-image', () => ({ uploadImage: vi.fn() }));
vi.mock('@/lib/catalog/io/resize-image', () => ({ resizeImage: vi.fn() }));

const update = vi.mocked(updateImageAction);
const move = vi.mocked(moveImageAction);
const remove = vi.mocked(removeImageAction);
const upload = vi.mocked(uploadImage);
const resize = vi.mocked(resizeImage);
const onSaved = vi.fn();

const VARIANT = 'a1d50000-0000-4000-8000-000000000001';

function image(id: string, altText: string, variantId: string | null = null) {
  return {
    id,
    blobKey: id.repeat(64).slice(0, 64),
    width: 1600,
    height: 1200,
    altText,
    variantId,
  } satisfies ImageRow;
}

const IMAGES = [
  image('a', 'Bola azul de frente'),
  image('b', 'Bola azul com o cão', VARIANT),
  image('c', 'Embalagem'),
];

function renderSection(
  props: Partial<Parameters<typeof ImagesSection>[0]> = {},
) {
  render(
    <ToastProvider>
      <main>
        <ImagesSection
          productId={PRODUCT_ID}
          version={4}
          images={IMAGES}
          variants={[{ id: VARIANT, title: 'Tamanho: M' }]}
          canEdit
          onSaved={onSaved}
          {...props}
        />
      </main>
    </ToastProvider>,
  );
}

async function menu(title: string, item: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `Ações de ${title}` }),
  );
  await userEvent.click(
    await screen.findByRole('menuitem', { name: item }, { timeout: 5000 }),
  );
}

const photo = () => new File(['x'], 'bola.jpg', { type: 'image/jpeg' });

describe('ImagesSection', { timeout: 30_000 }, () => {
  beforeEach(() => {
    for (const mock of [update, move, remove, upload, resize, onSaved]) {
      mock.mockReset();
    }
  });

  it('lists photos with the main one first and their variant', () => {
    renderSection();
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('Imagem 1 (principal)');
    expect(first).toHaveTextContent('Todas as variantes');
    expect(within(first).getByRole('img')).toHaveAttribute(
      'alt',
      'Bola azul de frente',
    );
    expect(second).toHaveTextContent('Tamanho: M');
  });

  it('shows no controls to a viewer and an empty state', () => {
    renderSection({ canEdit: false, images: [] });
    expect(screen.getByText('Nenhuma imagem cadastrada.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Adicionar imagem' }),
    ).toBeNull();
  });

  it('disables the add button at the limit', () => {
    renderSection({
      images: Array.from({ length: 12 }, (_, index) =>
        image(String.fromCharCode(97 + index), `Foto ${index}`),
      ),
    });
    expect(
      screen.getByRole('button', { name: 'Adicionar imagem' }),
    ).toBeDisabled();
  });

  it('uploads a resized photo with its alt text', async () => {
    resize.mockResolvedValueOnce(new Blob(['small'], { type: 'image/jpeg' }));
    upload.mockImplementationOnce(async (input) => {
      input.onProgress(50);
      return { ok: true, version: 5, imageId: 'n' };
    });
    renderSection({ images: [] });
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar imagem' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Adicionar imagem',
    });
    await userEvent.upload(within(dialog).getByLabelText('Foto'), photo());
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Texto alternativo' }),
      'Bola azul',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar imagem' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(5));
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: PRODUCT_ID,
        imageId: null,
        version: 4,
        altText: 'Bola azul',
        variantId: '',
      }),
    );
    expect(await screen.findByText('Imagem adicionada')).toBeVisible();
  });

  it('asks for a photo, and refuses a file of another type', async () => {
    renderSection({ images: [] });
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar imagem' }),
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar imagem' }),
    );
    expect(await within(dialog).findByText('Escolha uma foto.')).toBeVisible();

    await userEvent.upload(
      within(dialog).getByLabelText('Foto'),
      new File(['<html>'], 'foto.jpg', { type: 'text/html' }),
      { applyAccept: false },
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar imagem' }),
    );
    expect(
      await within(dialog).findByText(
        'Envie uma foto em JPEG, PNG, WebP ou AVIF.',
      ),
    ).toBeVisible();
    expect(resize).not.toHaveBeenCalled();
  });

  it('reports an unreadable photo and one that stays too large', async () => {
    resize.mockRejectedValueOnce(new Error('decode'));
    resize.mockResolvedValueOnce(
      new Blob([new Uint8Array(5 * 1024 * 1024)], { type: 'image/jpeg' }),
    );
    renderSection({ images: [] });
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar imagem' }),
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.upload(within(dialog).getByLabelText('Foto'), photo());
    const submit = within(dialog).getByRole('button', {
      name: 'Enviar imagem',
    });
    await userEvent.click(submit);
    expect(
      await within(dialog).findByText(
        'Não foi possível ler a foto. Escolha outro arquivo.',
      ),
    ).toBeVisible();
    await userEvent.click(submit);
    expect(await within(dialog).findByText(/passa de 4,5 MB/)).toBeVisible();
    expect(upload).not.toHaveBeenCalled();
  });

  it('shows server errors and retries after a network failure', async () => {
    resize.mockResolvedValue(new Blob(['small'], { type: 'image/jpeg' }));
    upload
      .mockResolvedValueOnce({
        ok: false,
        errors: { altText: 'Descreva a foto.' },
      })
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ ok: true, version: 6, imageId: 'n' });
    renderSection({ images: [] });
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar imagem' }),
    );
    const dialog = await screen.findByRole('dialog');
    await userEvent.upload(within(dialog).getByLabelText('Foto'), photo());
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar imagem' }),
    );
    expect(await within(dialog).findByText('Descreva a foto.')).toBeVisible();

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar imagem' }),
    );
    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Tentar novamente' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(6));
  });

  it('edits alt text and variant without a new file', async () => {
    update
      .mockResolvedValueOnce({ ok: false, errors: { form: 'Recarregue.' } })
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ ok: true, version: 7 });
    renderSection();
    await menu('Imagem 2', 'Editar');
    const dialog = await screen.findByRole('dialog', { name: 'Editar imagem' });
    const alt = within(dialog).getByRole('textbox', {
      name: 'Texto alternativo',
    });
    expect(alt).toHaveValue('Bola azul com o cão');
    await userEvent.clear(alt);
    await userEvent.type(alt, 'Cão brincando');
    await userEvent.click(
      within(dialog).getByRole('combobox', { name: 'Variante' }),
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'Todas as variantes' }),
    );
    const save = within(dialog).getByRole('button', { name: 'Salvar imagem' });
    await userEvent.click(save);
    expect(await within(dialog).findByText('Recarregue.')).toBeVisible();
    await userEvent.click(save);
    expect(
      await within(dialog).findByText(
        'Não foi possível salvar. Tente novamente.',
      ),
    ).toBeVisible();
    await userEvent.click(save);
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(7));
    expect(update).toHaveBeenLastCalledWith({
      productId: PRODUCT_ID,
      version: 4,
      imageId: 'b',
      altText: 'Cão brincando',
      variantId: '',
    });
    expect(await screen.findByText('Imagem salva')).toBeVisible();
  });

  it('replaces the file of a photo through the route', async () => {
    resize.mockResolvedValueOnce(new Blob(['small'], { type: 'image/jpeg' }));
    upload.mockResolvedValueOnce({ ok: true, version: 8, imageId: 'a' });
    renderSection();
    await menu('Imagem 1 (principal)', 'Editar');
    const dialog = await screen.findByRole('dialog');
    await userEvent.upload(
      within(dialog).getByLabelText('Substituir foto'),
      photo(),
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar imagem' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(8));
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ imageId: 'a', altText: 'Bola azul de frente' }),
    );
  });

  it('moves photos and makes one the main photo', async () => {
    move
      .mockResolvedValueOnce({ ok: true, version: 5 })
      .mockResolvedValueOnce({ ok: true, version: 6 })
      .mockResolvedValueOnce({ ok: false, errors: { form: 'Alterado.' } })
      .mockRejectedValueOnce(new Error('network'));
    renderSection();
    await menu('Imagem 3', 'Tornar principal');
    expect(
      await screen.findByText('Imagem 3 agora é a imagem principal.'),
    ).toBeVisible();
    await menu('Imagem 1 (principal)', 'Mover para baixo');
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(6));
    await menu('Imagem 2', 'Mover para cima');
    expect(await screen.findByText('Alterado.')).toBeVisible();
    await menu('Imagem 2', 'Mover para cima');
    await waitFor(() => expect(move).toHaveBeenCalledTimes(4));
    expect(move.mock.calls[0][0]).toEqual({
      productId: PRODUCT_ID,
      version: 4,
      imageId: 'c',
      move: 'first',
    });
    expect(onSaved).toHaveBeenCalledTimes(2);
  });

  it('removes a photo after confirmation', async () => {
    remove.mockResolvedValueOnce({ ok: true, version: 5 });
    renderSection();
    await menu('Imagem 2', 'Remover');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover imagem' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(5));
    expect(remove).toHaveBeenCalledWith({
      productId: PRODUCT_ID,
      version: 4,
      imageId: 'b',
    });
  });
});
