import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { uploadImage } from './upload-image';

/** The last request the code opened, driven by the test. */
class FakeRequest {
  static last: FakeRequest;
  method = '';
  url = '';
  body: FormData | null = null;
  responseType = '';
  status = 0;
  response: unknown = null;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() {
    FakeRequest.last = this;
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  send(body: FormData) {
    this.body = body;
  }

  progress(loaded: number, total: number, lengthComputable = true) {
    this.upload.onprogress?.({
      loaded,
      total,
      lengthComputable,
    } as ProgressEvent);
  }

  answer(status: number, response: unknown) {
    this.status = status;
    this.response = response;
    this.onload?.();
  }
}

const base = {
  productId: 'p1',
  version: 3,
  file: new Blob(['jpeg'], { type: 'image/jpeg' }),
  altText: 'Bola azul',
  variantId: '',
};

describe('uploadImage', () => {
  beforeEach(() => {
    vi.stubGlobal('XMLHttpRequest', FakeRequest);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the photo and its fields, and reports progress', async () => {
    const onProgress = vi.fn();
    const sent = uploadImage({ ...base, imageId: null, onProgress });
    const request = FakeRequest.last;
    expect(request.method).toBe('POST');
    expect(request.url).toBe('/admin/api/catalogo/p1/imagens');
    expect(request.responseType).toBe('json');
    expect(request.body?.get('version')).toBe('3');
    expect(request.body?.get('altText')).toBe('Bola azul');
    expect(request.body?.get('variantId')).toBe('');
    expect(request.body?.get('file')).toBeInstanceOf(Blob);

    request.progress(1, 4);
    request.progress(1, 0, false);
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith(25);

    request.answer(200, { ok: true, version: 4, imageId: 'i1' });
    await expect(sent).resolves.toEqual({
      ok: true,
      version: 4,
      imageId: 'i1',
    });
  });

  it('replaces a photo through the query and returns a refusal', async () => {
    const sent = uploadImage({
      ...base,
      imageId: 'a b',
      onProgress: vi.fn(),
    });
    expect(FakeRequest.last.url).toBe(
      '/admin/api/catalogo/p1/imagens?imagem=a%20b',
    );
    FakeRequest.last.answer(422, {
      ok: false,
      errors: { altText: 'Descreva a foto.' },
    });
    await expect(sent).resolves.toEqual({
      ok: false,
      errors: { altText: 'Descreva a foto.' },
    });
  });

  it('reloads the page when access changed', async () => {
    const reload = vi.fn();
    const sent = uploadImage({
      ...base,
      imageId: null,
      onProgress: vi.fn(),
      reload,
    });
    FakeRequest.last.answer(403, { message: 'Forbidden' });
    await expect(sent).rejects.toThrow('Access changed.');
    expect(reload).toHaveBeenCalled();
  });

  it('reloads the window by default on a 401', async () => {
    const reload = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      reload,
    } as unknown as Location);
    const sent = uploadImage({ ...base, imageId: null, onProgress: vi.fn() });
    FakeRequest.last.answer(401, null);
    await expect(sent).rejects.toThrow('Access changed.');
    expect(reload).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('rejects a network error and an unexpected body', async () => {
    const failed = uploadImage({ ...base, imageId: null, onProgress: vi.fn() });
    FakeRequest.last.onerror?.();
    await expect(failed).rejects.toThrow('Network error.');

    for (const response of [null, 'texto', { message: 'x' }]) {
      const odd = uploadImage({
        ...base,
        imageId: null,
        onProgress: vi.fn(),
      });
      FakeRequest.last.answer(502, response);
      await expect(odd).rejects.toThrow('Unexpected response 502.');
    }
  });
});
