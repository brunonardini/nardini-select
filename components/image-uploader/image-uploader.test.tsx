import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ImageUploader } from './image-uploader';

const photo = () => new File(['x'], 'bola.jpg', { type: 'image/jpeg' });

describe('ImageUploader', () => {
  it('hands the picked file to the caller', async () => {
    const onFileChange = vi.fn();
    render(
      <ImageUploader
        label="Foto"
        accept="image/jpeg"
        file={null}
        onFileChange={onFileChange}
        description="JPEG, PNG, WebP ou AVIF."
      />,
    );
    const input = screen.getByLabelText('Foto');
    expect(input).toHaveAttribute('type', 'file');
    expect(input).toHaveAttribute('accept', 'image/jpeg');
    const file = photo();
    await userEvent.upload(input, file);
    expect(onFileChange).toHaveBeenCalledWith(file);
    expect(screen.getByText('JPEG, PNG, WebP ou AVIF.')).toBeVisible();
  });

  it('reports no file when the picker is cleared', () => {
    const onFileChange = vi.fn();
    render(
      <ImageUploader
        label="Foto"
        accept="image/*"
        file={null}
        onFileChange={onFileChange}
      />,
    );
    fireEvent.change(screen.getByLabelText('Foto'), {
      target: { files: [] },
    });
    expect(onFileChange).toHaveBeenCalledWith(null);
  });

  it('shows progress and locks the input while sending', () => {
    const { rerender } = render(
      <ImageUploader
        label="Foto"
        accept="image/*"
        file={photo()}
        onFileChange={vi.fn()}
        status="preparing"
      />,
    );
    expect(screen.getByText('Preparando a foto…')).toBeVisible();
    expect(screen.getByRole('progressbar')).not.toHaveAttribute(
      'aria-valuenow',
    );
    expect(screen.getByLabelText('Foto')).toBeDisabled();

    rerender(
      <ImageUploader
        label="Foto"
        accept="image/*"
        file={photo()}
        onFileChange={vi.fn()}
        status="uploading"
        progress={40}
      />,
    );
    expect(screen.getByText('Enviando a foto…')).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '40',
    );
  });

  it('shows the error and retries the same file', async () => {
    const onRetry = vi.fn();
    render(
      <ImageUploader
        label="Foto"
        accept="image/*"
        file={photo()}
        onFileChange={vi.fn()}
        status="error"
        error="Não foi possível enviar."
        onRetry={onRetry}
      />,
    );
    expect(screen.getByLabelText('Foto')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    );
    expect(onRetry).toHaveBeenCalled();
  });

  it('offers no retry without a file, and explains a disabled field', () => {
    render(
      <ImageUploader
        label="Foto"
        accept="image/*"
        file={null}
        onFileChange={vi.fn()}
        status="error"
        error="Escolha uma foto."
        onRetry={vi.fn()}
        disabled
        disabledReason="Seu papel só pode ver o catálogo."
      />,
    );
    expect(
      screen.queryByRole('button', { name: 'Tentar novamente' }),
    ).toBeNull();
    expect(screen.getByLabelText('Foto')).toBeDisabled();
  });

  it('previews the stored photo until a new file is picked', () => {
    const { container } = render(
      <ImageUploader
        label="Substituir foto"
        accept="image/*"
        file={null}
        onFileChange={vi.fn()}
        current={<img src="/atual.webp" alt="" data-testid="current" />}
      />,
    );
    expect(container.querySelector('[data-testid="current"]')).not.toBeNull();
  });
});
