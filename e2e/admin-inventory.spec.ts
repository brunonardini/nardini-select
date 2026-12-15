import { randomUUID } from 'node:crypto';

import { expect, type Page } from '@playwright/test';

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
  createKit,
  createRole,
  deleteRole,
  firstVariant,
  productStatus,
  runToken,
} from './fixtures/catalog';
import { addEntries, canRewriteMovements, stockOf } from './fixtures/inventory';
import { test } from './fixtures/test';

const results = (page: Page) =>
  page.getByRole('region', { name: 'Resultados' });

async function choose(page: Page, field: string, option: string) {
  await page.getByRole('dialog').getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

/** Fills the dialog of one variant, without sending it. */
async function fill(
  page: Page,
  kind: 'entrada' | 'saída',
  quantity: string,
  reason: string,
) {
  await page.getByRole('button', { name: `Registrar ${kind}` }).click();
  const dialog = page.getByRole('dialog', { name: `Registrar ${kind}` });
  await dialog.getByLabel('Quantidade').fill(quantity);
  await choose(page, 'Motivo', reason);
  return {
    dialog,
    send: () =>
      dialog.getByRole('button', { name: `Registrar ${kind}` }).click(),
  };
}

async function record(
  page: Page,
  kind: 'entrada' | 'saída',
  quantity: string,
  reason: string,
) {
  const { dialog, send } = await fill(page, kind, quantity, reason);
  await send();
  await expect(dialog).toHaveCount(0);
}

test.describe('inventory', () => {
  test.describe.configure({ timeout: 90_000 });

  let userId: string;

  test.beforeEach(async ({ page }, testInfo) => {
    userId = slotUser(testInfo.parallelIndex, 'approved');
    await setRole(userId, ADMIN_ROLE_ID);
    await setTerms(userId, 'current');
    await page.context().addCookies([await sessionCookie(userId)]);
  });

  test.afterEach(async () => {
    await setRole(userId, ATENDIMENTO_ROLE_ID);
  });

  test('an entry and an exit change the balance, never below zero', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);

    // The entry comes from Saldos, with the product found by its SKU.
    await page.goto('/admin/estoque');
    await page.getByRole('button', { name: 'Novo movimento' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo movimento' });
    await dialog.getByRole('button', { name: 'Registrar movimento' }).click();
    await expect(
      dialog.getByText('Escolha um produto da lista.'),
    ).toBeVisible();
    await expect(
      dialog.getByText('Informe um número inteiro de 1 a 9.999.'),
    ).toBeVisible();
    const picker = dialog.getByRole('combobox', { name: 'Produto' });
    await picker.fill(`SKU-${token}`);
    await expect(
      page.getByRole('option', { name: /\(Rascunho\)$/ }),
    ).toHaveCount(1);
    await picker.press('Enter');
    await dialog.getByLabel('Quantidade').fill('5');
    await choose(page, 'Motivo', 'Saldo inicial');
    await dialog.getByRole('button', { name: 'Registrar movimento' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Entrada registrada' }),
    ).toBeVisible();

    await page
      .getByRole('searchbox', { name: 'Buscar por nome, marca ou SKU' })
      .fill(token);
    await expect(page).toHaveURL(new RegExp(`busca=${token}`));
    const card = results(page).getByRole('listitem');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('5 unidades');
    await card.getByRole('link', { name: product.name }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: product.name }),
    ).toBeVisible();

    const exit = await fill(page, 'saída', '6', 'Venda avulsa');
    await exit.send();
    await expect(
      exit.dialog.getByText(
        'Há 5 unidades em estoque. Registre a entrada que falta ou reduza a quantidade.',
      ),
    ).toBeVisible();
    expect(await stockOf(variant.id)).toMatchObject({ quantities: [5] });
    await exit.dialog.getByLabel('Quantidade').fill('2');
    await exit.send();
    await expect(exit.dialog).toHaveCount(0);
    await expect(results(page).getByRole('listitem').first()).toContainText(
      /^−2 unidades.*Venda avulsa/,
    );
    expect(await stockOf(variant.id)).toEqual({
      balance: 3,
      sum: 3,
      quantities: [5, -2],
    });
    expect(await canRewriteMovements()).toBe(false);
  });

  test('a refused exit leaves no trace, so the variant can still be deleted', async ({
    page,
  }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
    );
    const variant = await firstVariant(product.productId);
    await page.goto(`/admin/estoque/${variant.id}`);
    const exit = await fill(page, 'saída', '1', 'Perda ou avaria');
    await exit.send();
    await expect(
      exit.dialog.getByText('Não há unidades em estoque.', { exact: false }),
    ).toBeVisible();

    await page.goto(`/admin/catalogo/${product.productId}`);
    await page.getByRole('button', { name: 'Excluir rascunho' }).click();
    await page
      .getByRole('dialog', { name: 'Excluir rascunho' })
      .getByRole('button', { name: /^Excluir/ })
      .click();
    await expect(page).toHaveURL(/\/admin\/catalogo$/);
    expect(await productStatus(product.productId)).toBeNull();
  });

  test('the same movement sent twice at once counts once', async ({
    page,
  }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
    );
    const variant = await firstVariant(product.productId);
    await page.goto(`/admin/estoque/${variant.id}`);
    const entry = await fill(page, 'entrada', '4', 'Saldo inicial');

    // Hold the action's request back and send two copies of it together.
    const [request] = await Promise.all([
      page.waitForRequest((item) => Boolean(item.headers()['next-action'])),
      page.route(`**/admin/estoque/${variant.id}`, (route) =>
        route.request().headers()['next-action']
          ? route.abort()
          : route.continue(),
      ),
      entry.send(),
    ]);
    const copy = () =>
      page.request.post(request.url(), {
        headers: {
          'next-action': request.headers()['next-action']!,
          'content-type': request.headers()['content-type']!,
          accept: 'text/x-component',
          origin: new URL(request.url()).origin,
        },
        data: request.postDataBuffer()!,
      });
    const responses = await Promise.all([copy(), copy()]);
    for (const response of responses) {
      expect(response.status()).toBe(200);
      expect(await response.text()).toContain('"ok":true');
    }
    expect(await stockOf(variant.id)).toEqual({
      balance: 4,
      sum: 4,
      quantities: [4],
    });

    // The person tries again after the lost answer: still one movement.
    await page.unroute(`**/admin/estoque/${variant.id}`);
    await expect(entry.dialog.getByRole('alert')).toContainText(
      'Não foi possível registrar.',
    );
    await entry.send();
    await expect(entry.dialog).toHaveCount(0);
    expect((await stockOf(variant.id)).quantities).toEqual([4]);
  });

  test('two people cannot both take the last unit', async ({
    page,
    browser,
  }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
    );
    const variant = await firstVariant(product.productId);
    await addEntries(variant.id, 1);
    const other = await browser.newContext();
    try {
      await other.addCookies([await sessionCookie(userId)]);
      const pages = [page, await other.newPage()];
      const exits: Awaited<ReturnType<typeof fill>>[] = [];
      for (const current of pages) {
        await current.goto(`/admin/estoque/${variant.id}`);
        exits.push(await fill(current, 'saída', '1', 'Venda avulsa'));
      }
      await Promise.all(exits.map((exit) => exit.send()));
      await expect(async () => {
        const closed = await Promise.all(
          exits.map(async (exit) => (await exit.dialog.count()) === 0),
        );
        expect(closed.filter(Boolean)).toHaveLength(1);
        const refused = await Promise.all(
          exits.map((exit) =>
            exit.dialog.getByText('Não há unidades em estoque.').count(),
          ),
        );
        expect(refused.reduce((a, b) => a + b, 0)).toBe(1);
      }).toPass();
      expect(await stockOf(variant.id)).toEqual({
        balance: 0,
        sum: 0,
        quantities: [1, -1],
      });
    } finally {
      await other.close();
    }
  });

  test('a movement is reversed once', async ({ page, browser }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
    );
    const variant = await firstVariant(product.productId);
    await page.goto(`/admin/estoque/${variant.id}`);
    await record(page, 'entrada', '7', 'Bonificação');
    await expect(results(page)).toContainText('+7 unidades');

    const reverse = async (current: Page) => {
      await current
        .getByRole('button', { name: 'Ações de +7 unidades' })
        .click();
      await current.getByRole('menuitem', { name: 'Estornar' }).click();
      await current
        .getByRole('dialog', { name: 'Estornar movimento' })
        .getByRole('button', { name: 'Estornar movimento' })
        .click();
    };
    const other = await browser.newContext();
    try {
      await other.addCookies([await sessionCookie(userId)]);
      const stale = await other.newPage();
      await stale.goto(`/admin/estoque/${variant.id}`);
      await reverse(page);
      await expect(
        page.getByRole('heading', { name: 'Movimento estornado' }),
      ).toBeVisible();
      await expect(results(page).getByText('Estornado')).toBeVisible();
      // Neither the reversed movement nor the reversal can be reversed.
      await expect(
        results(page).getByRole('button', { name: /^Ações de/ }),
      ).toHaveCount(0);

      await reverse(stale);
      await expect(
        stale.getByText('Este movimento já foi estornado.', { exact: true }),
      ).toBeVisible();
    } finally {
      await other.close();
    }
    expect(await stockOf(variant.id)).toEqual({
      balance: 0,
      sum: 0,
      quantities: [7, -7],
    });
  });

  test('an entry cannot be reversed after its units left', async ({
    page,
  }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
    );
    const variant = await firstVariant(product.productId);
    await page.goto(`/admin/estoque/${variant.id}`);
    await record(page, 'entrada', '3', 'Saldo inicial');
    await record(page, 'saída', '2', 'Uso interno');
    await page.getByRole('button', { name: 'Ações de +3 unidades' }).click();
    await page.getByRole('menuitem', { name: 'Estornar' }).click();
    await page
      .getByRole('dialog', { name: 'Estornar movimento' })
      .getByRole('button', { name: 'Estornar movimento' })
      .click();
    await expect(
      page.getByText(
        'Há 1 unidade em estoque. O estorno deixaria o saldo negativo.',
        { exact: true },
      ),
    ).toBeVisible();
    expect((await stockOf(variant.id)).quantities).toEqual([3, -2]);
  });

  test('the catalog keeps what the ledger points at', async ({
    page,
  }, testInfo) => {
    const product = await createCompleteProduct(
      runToken(testInfo.parallelIndex),
    );
    const variant = await firstVariant(product.productId);
    await page.goto(`/admin/catalogo/${product.productId}`);
    // The movement arrives while the page still offers to delete the draft.
    await addEntries(variant.id, 1);

    await page.getByRole('button', { name: 'Excluir rascunho' }).click();
    await page
      .getByRole('dialog', { name: 'Excluir rascunho' })
      .getByRole('button', { name: /^Excluir/ })
      .click();
    await expect(
      page
        .getByText(
          'Este produto tem movimentos de estoque ou compras e não pode ser excluído. Arquive o rascunho.',
        )
        .first(),
    ).toBeVisible();

    await page.reload();
    await page.getByRole('button', { name: /^Ações de Variante/ }).click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await page
      .getByRole('dialog', { name: 'Excluir variante' })
      .getByRole('button', { name: /^Excluir/ })
      .click();
    await expect(
      page
        .getByText(/Esta variante tem movimentos de estoque ou compras/)
        .first(),
    ).toBeVisible();

    expect((await productStatus(product.productId))?.status).toBe('draft');
    expect((await firstVariant(product.productId)).id).toBe(variant.id);
  });

  test('a draft with movements is archived, frees its SKU and is restored', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);
    await addEntries(variant.id, 1);
    await page.goto(`/admin/catalogo/${product.productId}`);
    await expect(
      page.getByText(/Se estiver errado, arquive o rascunho/),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Excluir rascunho' }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Arquivar rascunho' }).click();
    await page
      .getByRole('dialog', { name: 'Arquivar rascunho' })
      .getByRole('button', { name: 'Arquivar rascunho' })
      .click();
    const restore = page.getByRole('button', { name: 'Restaurar rascunho' });
    await expect(restore).toBeVisible();
    const archived = await productStatus(product.productId);
    expect(archived?.status).toBe('archived');
    expect(archived?.archived_at).not.toBeNull();
    expect(archived?.activated_at).toBeNull();

    // Clearing the SKU of the archived draft lets a new product use it.
    await page.getByRole('button', { name: /^Ações de Variante/ }).click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    const editing = page.getByRole('dialog', { name: 'Editar variante' });
    await editing.getByRole('textbox', { name: 'SKU' }).fill('');
    await editing.getByRole('button', { name: 'Salvar variante' }).click();
    await expect(editing).toHaveCount(0);
    const next = await createDraft(`${token}n`);
    await page.goto(`/admin/catalogo/${next.productId}`);
    await page.getByRole('button', { name: 'Nova variante' }).click();
    const adding = page.getByRole('dialog', { name: 'Nova variante' });
    await adding.getByRole('textbox', { name: 'SKU' }).fill(`SKU-${token}`);
    await adding.getByRole('textbox', { name: 'Preço' }).fill('29,90');
    await adding.getByRole('button', { name: 'Salvar variante' }).click();
    await expect(adding).toHaveCount(0);

    // Back to draft with an item pending (the SKU), and never active.
    await page.goto(`/admin/catalogo/${product.productId}`);
    await restore.click();
    await expect(
      page.getByRole('button', { name: 'Arquivar rascunho' }),
    ).toBeVisible();
    const restored = await productStatus(product.productId);
    expect(restored?.status).toBe('draft');
    expect(restored?.archived_at).toBeNull();
    expect(restored?.activated_at).toBeNull();
  });

  test('an unknown variant and a kit have no stock page', async ({
    page,
  }, testInfo) => {
    const kit = await createKit(runToken(testInfo.parallelIndex), []);
    const variant = await firstVariant(kit.productId);
    for (const id of [variant.id, randomUUID(), 'nao-existe']) {
      const response = await page.goto(`/admin/estoque/${id}`);
      expect(response?.status(), id).toBe(404);
    }
  });

  test('Movimentos filters by product, kind, reason and period', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);
    // 25 entries in two São Paulo days: 21 up to 23:59 and 4 after midnight.
    await addEntries(variant.id, 25, '2026-11-11T02:39:00.000Z');
    await page.goto(`/admin/estoque/${variant.id}`);
    await record(page, 'saída', '2', 'Perda ou avaria');

    await page.goto('/admin/estoque/movimentos');
    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    const filters = page.getByRole('dialog', { name: 'Filtrar movimentos' });
    const picker = filters.getByRole('combobox', { name: 'Produto' });
    await picker.fill(`SKU-${token}`);
    await picker.press('Enter');
    await filters.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page).toHaveURL(
      `/admin/estoque/movimentos?variante=${variant.id}`,
    );
    const cards = results(page).getByRole('listitem');
    await expect(cards).toHaveCount(20);
    await expect(cards.first()).toContainText(/−2 unidades.*Perda ou avaria/);
    await page.getByRole('link', { name: 'Próximos' }).click();
    await expect(cards).toHaveCount(6);
    await page.getByRole('link', { name: 'Mais recentes' }).click();
    await expect(cards).toHaveCount(20);

    await page.getByRole('button', { name: 'Filtros (1)' }).click();
    await choose(page, 'Tipo', 'Saída');
    await choose(page, 'Motivo', 'Perda ou avaria');
    await filters.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(cards).toHaveCount(1);
    await expect(
      cards.getByRole('link', { name: product.name }),
    ).toHaveAttribute('href', `/admin/estoque/${variant.id}`);

    const base = `/admin/estoque/movimentos?variante=${variant.id}`;
    await page.goto(`${base}&de=2026-11-11&ate=2026-11-11`);
    await expect(cards).toHaveCount(4);
    await page.goto(`${base}&de=2026-11-12&ate=2026-11-12`);
    await expect(
      page.getByRole('heading', { name: 'Nenhum resultado por aqui.' }),
    ).toBeVisible();
    await page.goto(`${base}&de=2026-11-12&ate=2026-11-11`);
    await expect(page.getByText('Período inválido')).toBeVisible();
    await page.getByRole('link', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL('/admin/estoque/movimentos');
  });

  test('inventory.view reads without changing, and no key means no access', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);
    await addEntries(variant.id, 2);
    const roleId = await createRole(`ver estoque ${token}`, ['inventory.view']);
    const emptyId = await createRole(`sem acesso ${token}`, []);
    try {
      await setRole(userId, roleId);
      await page.goto(`/admin/estoque?busca=${token}`);
      await expect(results(page)).toContainText('2 unidades');
      await expect(
        page.getByRole('button', { name: 'Novo movimento' }),
      ).toHaveCount(0);
      await page.goto(`/admin/estoque/${variant.id}`);
      await expect(results(page).getByRole('listitem')).toHaveCount(2);
      await expect(
        page.getByRole('button', { name: /^(Registrar|Ações de)/ }),
      ).toHaveCount(0);
      await page.goto('/admin/estoque/movimentos');
      await expect(
        page.getByRole('heading', { name: 'Movimentos de estoque' }),
      ).toBeVisible();

      await setRole(userId, emptyId);
      for (const path of [
        '/admin/estoque',
        `/admin/estoque/${variant.id}`,
        '/admin/estoque/movimentos',
      ]) {
        const response = await page.goto(path);
        expect(response?.status(), path).toBe(403);
      }
    } finally {
      await setRole(userId, ATENDIMENTO_ROLE_ID);
      await deleteRole(roleId);
      await deleteRole(emptyId);
    }
  });

  test('a movement is refused once the edit key is gone', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);
    const roleId = await createRole(`ver estoque ${token}`, ['inventory.view']);
    try {
      await page.goto(`/admin/estoque/${variant.id}`);
      const entry = await fill(page, 'entrada', '1', 'Saldo inicial');
      await setRole(userId, roleId);
      await Promise.all([
        page.waitForResponse((item) =>
          Boolean(item.request().headers()['next-action']),
        ),
        entry.send(),
      ]);
      expect((await stockOf(variant.id)).quantities).toEqual([]);
    } finally {
      await setRole(userId, ATENDIMENTO_ROLE_ID);
      await deleteRole(roleId);
    }
  });
});
