import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

import {
  ADMIN_ROLE_ID,
  ATENDIMENTO_ROLE_ID,
  sessionCookie,
  setRole,
  setTerms,
  slotUser,
} from './fixtures/auth';
import {
  addImageRows,
  createDraft,
  createRole,
  deleteRole,
  imageRows,
  productVersion,
  runToken,
} from './fixtures/catalog';

const BASE = 'http://localhost:3200';

async function signInAs(page: Page, userId: string) {
  await setTerms(userId, 'current');
  await page.context().addCookies([await sessionCookie(userId)]);
}

function solid(width: number, height: number) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 193, g: 117, b: 74 },
    },
  });
}

/** A JPEG carrying GPS coordinates in its EXIF block. */
async function jpegWithGps(): Promise<Buffer> {
  return solid(800, 600)
    .jpeg()
    .withExif({
      IFD0: { Artist: 'Loja' },
      IFD3: { GPSLatitudeRef: 'S', GPSLongitudeRef: 'W' },
    })
    .toBuffer();
}

/** Posts straight to the route, as the browser form does, past the resize. */
async function post(
  page: Page,
  productId: string,
  file: { name: string; mimeType: string; buffer: Buffer },
  extra: { altText?: string } = {},
) {
  return page.request.post(`/admin/api/catalogo/${productId}/imagens`, {
    headers: { Origin: BASE },
    multipart: {
      file,
      version: String(await productVersion(productId)),
      altText: extra.altText ?? 'Foto do produto',
      variantId: '',
    },
  });
}

test.describe('catalog images', () => {
  test.describe.configure({ timeout: 90_000 });

  let adminId: string;

  test.beforeEach(async ({ page }, testInfo) => {
    adminId = slotUser(testInfo.parallelIndex, 'approved');
    await setRole(adminId, ADMIN_ROLE_ID);
    await signInAs(page, adminId);
  });

  test.afterEach(async () => {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  });

  test('an editor adds, describes and removes a photo', async ({
    page,
  }, testInfo) => {
    const draft = await createDraft(runToken(testInfo.parallelIndex));
    await page.goto(`/admin/catalogo/${draft.productId}`);
    await page.getByRole('button', { name: 'Adicionar imagem' }).click();
    const dialog = page.getByRole('dialog', { name: 'Adicionar imagem' });
    await dialog.getByLabel('Foto').setInputFiles({
      name: 'bola.png',
      mimeType: 'image/png',
      buffer: await solid(3000, 2000).png().toBuffer(),
    });
    await dialog
      .getByRole('textbox', { name: 'Texto alternativo' })
      .fill('Bola terracota sobre fundo claro');
    await dialog.getByRole('button', { name: 'Enviar imagem' }).click();
    await expect(
      page.getByRole('heading', { name: 'Imagem adicionada' }),
    ).toBeVisible();
    await expect(dialog).toHaveCount(0);

    const [row] = await imageRows(draft.productId);
    // The browser fitted the long edge in 2400px; the server kept 1600.
    expect(row.width).toBe(1600);
    const card = page.getByRole('listitem').filter({
      hasText: 'Imagem 1 (principal)',
    });
    await expect(
      card.getByRole('img', { name: 'Bola terracota sobre fundo claro' }),
    ).toBeVisible();
    await expect
      .poll(() =>
        card
          .getByRole('img')
          .evaluate((element) => (element as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);

    await page.goto(`/admin/catalogo?busca=${encodeURIComponent(draft.name)}`);
    await expect(
      page
        .getByRole('region', { name: 'Resultados' })
        .getByRole('img', { name: 'Bola terracota sobre fundo claro' }),
    ).toBeVisible();

    // A duplicate copies the photo row and shares its blobs.
    await page
      .getByRole('region', { name: 'Resultados' })
      .getByRole('button', { name: `Ações de ${draft.name}` })
      .click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await page.getByRole('button', { name: 'Duplicar produto' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: `Cópia de ${draft.name}` }),
    ).toBeVisible();
    const copyId = new URL(page.url()).pathname.split('/').pop() as string;
    expect(await imageRows(copyId)).toEqual([row]);

    await page.goto(`/admin/catalogo/${draft.productId}`);
    await page
      .getByRole('button', { name: 'Ações de Imagem 1 (principal)' })
      .click();
    await page.getByRole('menuitem', { name: 'Remover' }).click();
    await page.getByRole('button', { name: 'Remover imagem' }).click();
    await expect(
      page.getByRole('heading', { name: 'Imagem removida' }),
    ).toBeVisible();
    expect(await imageRows(draft.productId)).toEqual([]);
    // Removing deletes only the row: the copy still references the blobs.
    const shared = await page.request.get(
      `/admin/api/catalogo/imagens/${row.blob_key}/320`,
    );
    expect(shared.status()).toBe(200);
  });

  test('the server strips EXIF and GPS and trusts bytes, not names', async ({
    page,
  }, testInfo) => {
    const draft = await createDraft(runToken(testInfo.parallelIndex));
    const source = await jpegWithGps();
    expect((await sharp(source).metadata()).exif).toBeDefined();

    const response = await post(page, draft.productId, {
      name: 'foto.jpg',
      mimeType: 'image/jpeg',
      buffer: source,
    });
    expect(response.status()).toBe(200);
    const [row] = await imageRows(draft.productId);
    const served = await page.request.get(
      `/admin/api/catalogo/imagens/${row.blob_key}/1600`,
    );
    expect(served.status()).toBe(200);
    expect(served.headers()['content-type']).toBe('image/webp');
    expect(served.headers()['x-content-type-options']).toBe('nosniff');
    expect(served.headers()['cache-control']).toBe('private, max-age=86400');
    const metadata = await sharp(await served.body()).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.exif).toBeUndefined();
    // Never upscaled: the 800px photo stays 800px in the 1600 slot.
    expect(metadata.width).toBe(800);

    const png = await post(page, draft.productId, {
      name: 'renomeada.jpg',
      mimeType: 'image/jpeg',
      buffer: await solid(400, 400).png().toBuffer(),
    });
    expect(png.status()).toBe(200);

    const html = await post(page, draft.productId, {
      name: 'foto.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('<!DOCTYPE html><script>alert(1)</script>'),
    });
    expect(html.status()).toBe(415);
    expect(await imageRows(draft.productId)).toHaveLength(2);
  });

  test('animated files, decompression bombs and a 13th photo are refused', async ({
    page,
  }, testInfo) => {
    const draft = await createDraft(runToken(testInfo.parallelIndex));
    const frames = await Promise.all(
      [0, 255].map((red) =>
        sharp({
          create: {
            width: 32,
            height: 32,
            channels: 3,
            background: { r: red, g: 0, b: 0 },
          },
        })
          .png()
          .toBuffer(),
      ),
    );
    const animated = await sharp(frames, { join: { animated: true } })
      .webp()
      .toBuffer();
    expect((await sharp(animated, { pages: -1 }).metadata()).pages).toBe(2);
    const refusedAnimation = await post(page, draft.productId, {
      name: 'anima.webp',
      mimeType: 'image/webp',
      buffer: animated,
    });
    expect(refusedAnimation.status()).toBe(415);

    // 48 megapixels of one color: a tiny file that decodes far too large.
    const bomb = await solid(8000, 6000)
      .png({ compressionLevel: 9 })
      .toBuffer();
    expect(bomb.byteLength).toBeLessThan(4 * 1024 * 1024);
    const refusedBomb = await post(page, draft.productId, {
      name: 'bomba.png',
      mimeType: 'image/png',
      buffer: bomb,
    });
    expect(refusedBomb.status()).toBe(415);
    expect(await imageRows(draft.productId)).toEqual([]);

    await addImageRows(draft.productId, 12);
    const thirteenth = await post(page, draft.productId, {
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: await solid(100, 100).png().toBuffer(),
    });
    expect(thirteenth.status()).toBe(409);
    expect(await imageRows(draft.productId)).toHaveLength(12);
    await page.goto(`/admin/catalogo/${draft.productId}`);
    await expect(
      page.getByRole('button', { name: 'Adicionar imagem' }),
    ).toBeDisabled();
  });

  test('the read route answers only valid, referenced keys to viewers', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const draft = await createDraft(token);
    const added = await post(page, draft.productId, {
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: await solid(500, 500).png().toBuffer(),
    });
    expect(added.status()).toBe(200);
    const [row] = await imageRows(draft.productId);
    const read = (path: string) =>
      page.request.get(`/admin/api/catalogo/imagens/${path}`);

    expect((await read(`${row.blob_key}/640`)).status()).toBe(200);
    expect((await read(`${row.blob_key}/641`)).status()).toBe(404);
    expect((await read(`${row.blob_key.toUpperCase()}/640`)).status()).toBe(
      404,
    );
    expect((await read(`..%2F..%2F${row.blob_key}/640`)).status()).toBe(404);
    expect((await read(`${'e'.repeat(64)}/640`)).status()).toBe(404);

    const roleId = await createRole(`sem catálogo ${token}`, []);
    try {
      await setRole(adminId, roleId);
      expect((await read(`${row.blob_key}/640`)).status()).toBe(403);
      const upload = await post(page, draft.productId, {
        name: 'foto.png',
        mimeType: 'image/png',
        buffer: await solid(100, 100).png().toBuffer(),
      });
      expect(upload.status()).toBe(403);
    } finally {
      await setRole(adminId, ADMIN_ROLE_ID);
      await deleteRole(roleId);
    }
  });
});
