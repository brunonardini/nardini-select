import { expect, type Page } from '@playwright/test';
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
  createCompleteProduct,
  createDraft,
  createRole,
  deleteImageRows,
  deleteRole,
  imageRows,
  productStatus,
  productVersion,
  runToken,
} from './fixtures/catalog';
import { test } from './fixtures/test';

const BASE = 'http://localhost:3200';

async function signInAs(page: Page, userId: string) {
  await setTerms(userId, 'current');
  await page.context().addCookies([await sessionCookie(userId)]);
}

const panel = (page: Page) =>
  page.getByRole('region', { name: 'Pendências para publicar' });

test.describe('catalog publication', () => {
  test.describe.configure({ timeout: 90_000 });

  let userId: string;

  test.beforeEach(async ({ page }, testInfo) => {
    userId = slotUser(testInfo.parallelIndex, 'approved');
    await setRole(userId, ADMIN_ROLE_ID);
    await signInAs(page, userId);
  });

  test.afterEach(async () => {
    await setRole(userId, ATENDIMENTO_ROLE_ID);
  });

  test('a draft shows what is missing, refuses activation, then goes live', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const draft = await createDraft(token);
    await page.goto(`/admin/catalogo/${draft.productId}`);
    await expect(
      panel(page).getByRole('link', { name: 'Por que escolhemos' }),
    ).toHaveAttribute('href', '#product-curatorNote');
    await expect(
      panel(page).getByRole('link', {
        name: 'Uma imagem com texto alternativo',
      }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ativar' })).toBeDisabled();

    // Complete on the page, then lose the photo before the click: the
    // server runs the checklist again inside the transaction.
    const complete = await createCompleteProduct(`${token}c`);
    await page.goto(`/admin/catalogo/${complete.productId}`);
    await expect(
      panel(page).getByText('Nada pendente. O produto pode ser ativado.'),
    ).toBeVisible();
    await deleteImageRows(complete.productId);
    await page.getByRole('button', { name: 'Ativar' }).click();
    await expect(
      page
        .getByText(
          'Resolva as pendências para publicar: Uma imagem com texto alternativo.',
        )
        .first(),
    ).toBeVisible();
    expect((await productStatus(complete.productId))?.status).toBe('draft');
    await expect(
      panel(page).getByRole('link', {
        name: 'Uma imagem com texto alternativo',
      }),
    ).toBeVisible();

    const ready = await createCompleteProduct(`${token}r`);
    await page.goto(`/admin/catalogo/${ready.productId}`);
    await page.getByRole('button', { name: 'Ativar' }).click();
    await expect(
      page.getByRole('heading', { name: 'Produto ativado' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Arquivar' })).toBeVisible();
    const stored = await productStatus(ready.productId);
    expect(stored?.status).toBe('active');
    expect(stored?.activated_at).not.toBeNull();
    // The address freezes once the product was active.
    await expect(
      page.getByRole('textbox', { name: 'Nome na URL' }),
    ).toBeDisabled();
  });

  test('an editor without publish permission sees the checklist but cannot activate', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const roleId = await createRole(`Editor ${token}`, [
      'catalog.view',
      'catalog.edit',
    ]);
    try {
      await setRole(userId, roleId);
      const product = await createCompleteProduct(token);
      await page.goto(`/admin/catalogo/${product.productId}`);
      await expect(
        page.getByText(/Seu papel não ativa nem arquiva produtos/),
      ).toBeVisible();
      await expect(panel(page)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ativar' })).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Salvar alterações' }),
      ).toBeVisible();
    } finally {
      await setRole(userId, ATENDIMENTO_ROLE_ID);
      await deleteRole(roleId);
    }
  });

  test('the last photo of an active product cannot be removed, but can be replaced', async ({
    page,
  }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
      'active',
    );
    await page.goto(`/admin/catalogo/${product.productId}`);
    await page
      .getByRole('button', { name: 'Ações de Pacote de bifinho de frango' })
      .click();
    await page.getByRole('menuitem', { name: 'Remover' }).click();
    await page.getByRole('button', { name: 'Remover imagem' }).click();
    await expect(
      page.getByText(/Um produto ativo precisa continuar completo/).first(),
    ).toBeVisible();
    expect(await imageRows(product.productId)).toHaveLength(1);

    const replaced = await page.request.post(
      `/admin/api/catalogo/${product.productId}/imagens?imagem=${product.imageId}`,
      {
        headers: { Origin: BASE },
        multipart: {
          file: {
            name: 'nova.png',
            mimeType: 'image/png',
            buffer: await sharp({
              create: {
                width: 400,
                height: 300,
                channels: 3,
                background: { r: 120, g: 80, b: 50 },
              },
            })
              .png()
              .toBuffer(),
          },
          version: String(await productVersion(product.productId)),
          altText: 'Pacote novo de bifinho de frango',
          variantId: '',
        },
      },
    );
    expect(replaced.status()).toBe(200);
    const row = (await imageRows(product.productId))[0]!;
    expect(row.alt_text).toBe('Pacote novo de bifinho de frango');
    expect(row.blob_key).not.toBe('e'.repeat(64));
    expect((await productStatus(product.productId))?.status).toBe('active');
  });

  test('an active product is archived and restored', async ({
    page,
  }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
      'active',
    );
    await page.goto(`/admin/catalogo/${product.productId}`);
    await page.getByRole('button', { name: 'Arquivar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Arquivar produto' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Arquivar' }).click();
    await expect(
      page.getByRole('heading', { name: 'Produto arquivado' }),
    ).toBeVisible();
    const archived = await productStatus(product.productId);
    expect(archived?.status).toBe('archived');
    expect(archived?.archived_at).not.toBeNull();

    await page.getByRole('button', { name: 'Restaurar' }).click();
    await expect(
      page.getByRole('heading', { name: 'Produto restaurado' }),
    ).toBeVisible();
    const restored = await productStatus(product.productId);
    expect(restored?.status).toBe('active');
    expect(restored?.archived_at).toBeNull();
  });

  test('a draft that was never active is deleted', async ({
    page,
  }, testInfo) => {
    const draft = await createDraft(runToken(testInfo.parallelIndex));
    await page.goto(`/admin/catalogo/${draft.productId}`);
    await page.getByRole('button', { name: 'Excluir rascunho' }).click();
    const dialog = page.getByRole('dialog', { name: 'Excluir rascunho' });
    await dialog.getByRole('button', { name: 'Excluir rascunho' }).click();
    await expect(page).toHaveURL(/\/admin\/catalogo$/);
    await expect(
      page.getByRole('heading', { name: 'Rascunho excluído' }),
    ).toBeVisible();
    expect(await productStatus(draft.productId)).toBeNull();
  });
});
