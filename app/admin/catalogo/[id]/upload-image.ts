import type { CatalogResult } from '@/lib/catalog/io/shared';

export type UploadResult = CatalogResult<{ version: number; imageId: string }>;

/**
 * Sends one photo to the image route with XMLHttpRequest, the only browser
 * API that reports upload progress. A 401 or 403 reloads the page, which
 * then takes the sign-in or forbidden path.
 */
export function uploadImage(input: {
  productId: string;
  imageId: string | null;
  version: number;
  file: Blob;
  altText: string;
  variantId: string;
  onProgress: (percent: number) => void;
  reload?: () => void;
}): Promise<UploadResult> {
  const body = new FormData();
  body.set('file', input.file, 'foto.jpg');
  body.set('version', String(input.version));
  body.set('altText', input.altText);
  body.set('variantId', input.variantId);
  const query = input.imageId
    ? `?imagem=${encodeURIComponent(input.imageId)}`
    : '';
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(
      'POST',
      `/admin/api/catalogo/${input.productId}/imagens${query}`,
    );
    request.responseType = 'json';
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        input.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onerror = () => reject(new Error('Network error.'));
    request.onload = () => {
      if (request.status === 401 || request.status === 403) {
        (input.reload ?? (() => window.location.reload()))();
        reject(new Error('Access changed.'));
        return;
      }
      const result = request.response as UploadResult | null;
      if (result && typeof result === 'object' && 'ok' in result) {
        resolve(result);
        return;
      }
      reject(new Error(`Unexpected response ${request.status}.`));
    };
    request.send(body);
  });
}
