import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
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

const press = (element: HTMLElement, code: string, key = code) =>
  act(async () => {
    fireEvent.keyDown(element, { code, key });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

const photo = () => new File(['x'], 'bola.jpg', { type: 'image/jpeg' });

describe('ImagesSection', { timeout: 30_000 }, () => {
  beforeEach(() => {
    for (const mock of [update, move, remove, upload, resize, onSaved]) {
      mock.mockReset();
    }
  });

  it('lists photos with the main one first and their variant', () => {
    renderSection();
    const list = screen.getByRole('list', { name: 'Imagens do produto' });
    const [first, second] = within(list).getAllByRole('listitem') as [
      HTMLElement,
      HTMLElement,
    ];
    expect(first).toHaveTextContent('Bola azul de frente');
    expect(within(first).getByText('Principal')).toHaveAttribute(
      'data-tone',
      'strong',
    );
    expect(first).toHaveTextContent('Todas as variantes');
    expect(first.querySelector('img')).not.toBeNull();
    expect(second).toHaveTextContent('Tamanho: M');
    expect(within(second).queryByText('Principal')).toBeNull();
    expect(
      within(first).getByRole('button', {
        name: 'Reordenar Bola azul de frente',
      }),
    ).toBeVisible();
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
    await menu('Bola azul com o cão', 'Editar');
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
    await menu('Bola azul de frente', 'Editar');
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

  it('moves photos by menu and makes one the main photo', async () => {
    move
      .mockResolvedValueOnce({ ok: true, version: 5 })
      .mockResolvedValueOnce({ ok: true, version: 6 });
    renderSection();
    const rows = () =>
      within(screen.getByRole('list', { name: 'Imagens do produto' }))
        .getAllByRole('listitem')
        .map((row) => row.textContent);
    await menu('Embalagem', 'Tornar principal');
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(5));
    expect(move).toHaveBeenLastCalledWith({
      productId: PRODUCT_ID,
      version: 4,
      imageId: 'c',
      position: 0,
    });
    expect(
      await screen.findByText('Embalagem agora é a imagem principal.'),
    ).toBeVisible();
    expect(rows()[0]).toContain('Embalagem');
    expect(rows()[0]).toContain('Principal');

    await menu('Bola azul de frente', 'Mover para baixo');
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(6));
    expect(move).toHaveBeenLastCalledWith(
      expect.objectContaining({ imageId: 'a', position: 2 }),
    );
  });

  it('puts a photo back when its move is refused or fails', async () => {
    move
      .mockResolvedValueOnce({ ok: false, errors: { form: 'Alterado.' } })
      .mockRejectedValueOnce(new Error('network'));
    renderSection();
    const firstRow = () =>
      within(
        screen.getByRole('list', { name: 'Imagens do produto' }),
      ).getAllByRole('listitem')[0];
    await menu('Bola azul com o cão', 'Mover para cima');
    expect(await screen.findByText('Alterado.')).toBeVisible();
    await waitFor(() =>
      expect(firstRow()).toHaveTextContent('Bola azul de frente'),
    );
    await menu('Bola azul com o cão', 'Tornar principal');
    await waitFor(() => expect(move).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(firstRow()).toHaveTextContent('Bola azul de frente'),
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('keeps the main photo from moving up', async () => {
    renderSection();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Bola azul de frente' }),
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Tornar principal' }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('shows the stored photo in the edit dialog', async () => {
    renderSection();
    await menu('Embalagem', 'Editar');
    const dialog = await screen.findByRole('dialog', { name: 'Editar imagem' });
    expect(dialog.querySelector('.image-uploader-preview img')).not.toBeNull();
  });

  it('shows rows without handles or menus to a viewer', () => {
    renderSection({ canEdit: false });
    expect(screen.getAllByText('Bola azul de frente')[0]).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Reordenar / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Ações de / })).toBeNull();
  });

  it('saves a keyboard drag in the new position', async () => {
    move.mockResolvedValueOnce({ ok: true, version: 5 });
    renderSection();
    const handle = screen.getByRole('button', { name: 'Reordenar Embalagem' });
    handle.focus();
    await press(handle, 'Space', ' ');
    await press(handle, 'ArrowUp');
    await press(handle, 'Space', ' ');
    expect(move).toHaveBeenCalledWith({
      productId: PRODUCT_ID,
      version: 4,
      imageId: 'c',
      // Without layout, jsdom sends the dragged row to the top.
      position: 0,
    });
    expect(
      await screen.findByText('Embalagem agora é a imagem principal.'),
    ).toBeVisible();
  });

  it('ignores a drag that lands while another move is still saving', async () => {
    let finish: (value: { ok: true; version: number }) => void = () =>
      undefined;
    move.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    renderSection();
    const handle = screen.getByRole('button', { name: 'Reordenar Embalagem' });
    handle.focus();
    await press(handle, 'Space', ' ');
    await menu('Bola azul de frente', 'Mover para baixo');
    expect(move).toHaveBeenCalledTimes(1);
    await press(handle, 'ArrowUp');
    await press(handle, 'Space', ' ');
    expect(move).toHaveBeenCalledTimes(1);
    await act(async () => finish({ ok: true, version: 5 }));
  });

  it('adds a photo for one variant and closes the dialog on cancel', async () => {
    resize.mockResolvedValueOnce(new Blob(['small'], { type: 'image/jpeg' }));
    upload.mockResolvedValueOnce({ ok: true, version: 5, imageId: 'n' });
    renderSection({ images: [] });
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar imagem' }),
    );
    let dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar imagem' }),
    );
    dialog = await screen.findByRole('dialog');
    await userEvent.upload(within(dialog).getByLabelText('Foto'), photo());
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Texto alternativo' }),
      'Bola no tamanho M',
    );
    await userEvent.click(
      within(dialog).getByRole('combobox', { name: 'Variante' }),
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'Tamanho: M' }),
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Enviar imagem' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(5));
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ variantId: VARIANT }),
    );
  });

  it('keeps a photo when its removal is canceled or refused', async () => {
    remove.mockResolvedValueOnce({ ok: false, errors: {} });
    renderSection();
    await menu('Embalagem', 'Remover');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Remover imagem' }),
      ).toBeNull(),
    );
    expect(remove).not.toHaveBeenCalled();

    await menu('Embalagem', 'Remover');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover imagem' }),
    );
    expect(await screen.findByText('Tente novamente.')).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('removes a photo after confirmation', async () => {
    remove.mockResolvedValueOnce({ ok: true, version: 5 });
    renderSection();
    await menu('Bola azul com o cão', 'Remover');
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
