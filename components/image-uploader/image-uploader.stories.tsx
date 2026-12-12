import preview from '../../.storybook/preview';
import { expect, fn } from 'storybook/test';

import { ImageUploader } from './image-uploader';

const meta = preview.meta({
  title: 'Forms/ImageUploader',
  component: ImageUploader,
  args: {
    label: 'Foto',
    accept: 'image/jpeg,image/png,image/webp,image/avif',
    file: null,
    onFileChange: fn(),
    description:
      'JPEG, PNG, WebP ou AVIF. A foto é reduzida antes do envio e perde os dados de localização.',
  },
  parameters: {
    docs: {
      description: {
        component:
          'Base UI Field and Progress around a native file input for one photo. The caller prepares and sends the file and passes the status back: preparing (indeterminate), uploading (percent) or error with a retry. Used by the product image dialog; storefront banners are the expected second consumer. Interface text stays in pt-BR.',
      },
    },
  },
});

const photo = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'bola.jpg', {
  type: 'image/jpeg',
});

export const Empty = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByLabelText('Foto');
    await userEvent.upload(input, photo);
    await expect(args.onFileChange).toHaveBeenCalledWith(photo);
  },
});

export const Preparing = meta.story({
  args: { file: photo, status: 'preparing' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Preparando a foto…')).toBeVisible();
    await expect(canvas.getByLabelText('Foto')).toBeDisabled();
  },
});

export const Uploading = meta.story({
  args: { file: photo, status: 'uploading', progress: 64 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '64',
    );
  },
});

export const ErrorState = meta.story({
  name: 'Error',
  args: {
    file: photo,
    status: 'error',
    error: 'Não foi possível enviar a foto. Tente novamente.',
    onRetry: fn(),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Tentar novamente' }),
    );
    await expect(args.onRetry).toHaveBeenCalled();
  },
});

export const Disabled = meta.story({
  args: {
    disabled: true,
    disabledReason: 'Seu papel só pode ver o catálogo.',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Foto')).toBeDisabled();
    await expect(
      canvas.getByText('Seu papel só pode ver o catálogo.'),
    ).toBeVisible();
  },
});

export const WithCurrentPhoto = meta.story({
  name: 'With current photo',
  args: {
    label: 'Substituir foto',
    description: 'Opcional. A nova foto ocupa o mesmo lugar.',
    current: (
      <span
        data-testid="current-photo"
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          background:
            'linear-gradient(135deg, var(--terracota), var(--argila))',
        }}
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId('current-photo')).toBeInTheDocument();
    await expect(canvas.getByLabelText('Substituir foto')).toBeEnabled();
  },
});
