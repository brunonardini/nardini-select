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
  createRole,
  deleteRole,
  firstVariant,
  productStatus,
  runToken,
} from './fixtures/catalog';
import { stockOf } from './fixtures/inventory';
import {
  bumpPurchase,
  createPurchase,
  createSupplier,
  deactivateVariant,
  purchaseRow,
} from './fixtures/purchasing';
import { test } from './fixtures/test';

const results = (page: Page) =>
  page.getByRole('region', { name: 'Resultados' });
const toast = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true });

/** Presses a button that opens a confirmation, and confirms it. */
async function confirm(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
  await page
    .getByRole('dialog', { name })
    .getByRole('button', { name, exact: true })
    .click();
}

/** Ticks every item on the check screen and confirms the receipt. */
async function checkAndReceive(page: Page) {
  await page.getByRole('button', { name: 'Selecionar todos' }).click();
  await page.getByRole('button', { name: 'Receber', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Receber compra' })
    .getByRole('button', { name: 'Receber compra' })
    .click();
}

async function receive(page: Page, id: string) {
  await page.goto(`/admin/compras/${id}/receber`);
  await checkAndReceive(page);
  await expect(page).toHaveURL(/\/admin\/compras$/);
  await expect(toast(page, 'Compra recebida')).toBeVisible();
}

async function cardCommand(page: Page, title: string, name: string) {
  await page.getByRole('button', { name: `Ações de ${title}` }).click();
  await page.getByRole('menuitem', { name }).click();
  await page
    .getByRole('dialog', { name })
    .getByRole('button', { name, exact: true })
    .click();
}

async function setup(token: string) {
  const product = await createCompleteProduct(token);
  const variant = await firstVariant(product.productId);
  const supplier = await createSupplier(token);
  return { product, variant, supplier };
}

test.describe('purchasing', () => {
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

  test('a draft is saved with a new supplier, edited and deleted', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);
    const name = `Fornecedor ${token}`;

    await page.goto('/admin/compras');
    await page.getByRole('link', { name: 'Nova compra' }).click();
    const save = page.getByRole('button', { name: 'Salvar rascunho' });
    await save.click();
    await expect(
      page.getByRole('link', { name: 'Item 1: Produto' }),
    ).toBeVisible();
    await expect(
      page.getByText('Escolha um fornecedor da lista.'),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Novo fornecedor' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo fornecedor' });
    await dialog.getByLabel('Nome').fill(name);
    await dialog.getByLabel('CNPJ (opcional)').fill('11.222.333/0001-82');
    await dialog.getByRole('button', { name: 'Salvar fornecedor' }).click();
    await expect(dialog.getByText(/^Confira o CNPJ/)).toBeVisible();
    await dialog.getByLabel('CNPJ (opcional)').fill('');
    await dialog.getByRole('button', { name: 'Salvar fornecedor' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: 'Fornecedor' })).toHaveText(
      new RegExp(name),
    );

    const item = page.getByRole('group', { name: 'Item 1' });
    const picker = item.getByRole('combobox', { name: 'Produto' });
    await picker.fill(`SKU-${token}`);
    await expect(page.getByRole('option')).toHaveCount(1);
    await picker.press('Enter');
    await item.getByLabel('Quantidade').fill('3');
    await item.getByLabel('Custo unitário').fill('12,50');
    await page.getByLabel('Frete e outros custos').fill('10');
    await page.getByLabel('Desconto').fill('100');
    await save.click();
    await expect(
      page.getByText(/^O desconto é no máximo o total dos itens/),
    ).toBeVisible();
    await page.getByLabel('Desconto').fill('5');
    await save.click();
    await expect(page).toHaveURL(/\/admin\/compras$/);
    await expect(toast(page, 'Rascunho salvo')).toBeVisible();

    const card = results(page).getByRole('listitem').filter({ hasText: name });
    await expect(card).toContainText(/Rascunho.*1 item.*R\$\s42,50/);
    await card.getByRole('link', { name }).click();
    await page.getByLabel('Número do documento (opcional)').fill('NF 77');
    await page.getByLabel('Quantidade').fill('4');
    await expect(
      page.getByText('Salve o rascunho antes de receber.'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Receber compra' }),
    ).toBeDisabled();
    const id = new URL(page.url()).pathname.split('/').pop()!;
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page).toHaveURL(/\/admin\/compras$/);
    expect(await purchaseRow(id)).toEqual({
      status: 'draft',
      version: 2,
      document_number: 'NF 77',
      quantities: [4],
    });
    expect((await stockOf(variant.id)).quantities).toEqual([]);

    await cardCommand(page, name, 'Excluir rascunho');
    await expect(toast(page, 'Rascunho excluído')).toBeVisible();
    await expect(card).toHaveCount(0);
    expect(await purchaseRow(id)).toBeNull();
  });

  test('a stale draft is neither saved nor received', async ({
    page,
  }, testInfo) => {
    const { variant, supplier } = await setup(runToken(testInfo.parallelIndex));
    const id = await createPurchase(supplier.id, [
      { variantId: variant.id, quantity: 2 },
    ]);
    const other = await page.context().newPage();
    await other.goto(`/admin/compras/${id}`);
    await page.goto(`/admin/compras/${id}/receber`);
    await bumpPurchase(id);
    const message =
      'Esta compra foi alterada por outra pessoa. Recarregue a página.';
    const stale = page.getByText(message);
    await checkAndReceive(page);
    await expect(stale).toBeVisible();
    // Loading the screen again starts the check over.
    await page.reload();
    await expect(page.getByRole('checkbox')).not.toBeChecked();
    await expect(
      page.getByRole('button', { name: 'Receber', exact: true }),
    ).toBeDisabled();

    await other.getByLabel('Quantidade').fill('9');
    await other.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(other.getByText(message)).toBeVisible();
    await other.close();
    expect(await purchaseRow(id)).toMatchObject({
      status: 'draft',
      quantities: [2],
    });
    expect((await stockOf(variant.id)).quantities).toEqual([]);
  });

  test('a purchase is received, cancelled and duplicated', async ({
    page,
    browser,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const { product, variant, supplier } = await setup(token);
    const id = await createPurchase(supplier.id, [
      { variantId: variant.id, quantity: 6 },
    ]);
    const other = await browser.newContext();
    try {
      await other.addCookies([await sessionCookie(userId)]);
      const second = await other.newPage();
      const people = [page, second];
      for (const current of people) {
        await current.goto(`/admin/compras/${id}`);
        await current.getByRole('link', { name: 'Receber compra' }).click();
        await expect(
          current.getByRole('link', { name: 'Alterar rascunho' }),
        ).toHaveAttribute('href', `/admin/compras/${id}`);
      }
      // Two people receive it at once; it enters the stock once.
      await Promise.all(people.map(checkAndReceive));
      await expect(async () => {
        const refused = await Promise.all(
          people.map((current) =>
            current.getByText('A compra não foi recebida.').count(),
          ),
        );
        expect(refused.sort()).toEqual([0, 1]);
        const listed = people.filter((current) =>
          current.url().endsWith('/admin/compras'),
        );
        expect(listed).toHaveLength(1);
      }).toPass();
    } finally {
      await other.close();
    }
    expect(await stockOf(variant.id)).toEqual({
      balance: 6,
      sum: 6,
      quantities: [6],
    });
    // The check screen of a received purchase leads to its page.
    await page.goto(`/admin/compras/${id}/receber`);
    await expect(page).toHaveURL(`/admin/compras/${id}`);
    await expect(page.getByText(/^Recebida em/)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Salvar rascunho' }),
    ).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(0);

    // The ledger links to the purchase and cannot reverse its entry.
    await page.goto(`/admin/estoque/${variant.id}`);
    await expect(
      results(page).getByRole('button', { name: /^Ações de/ }),
    ).toHaveCount(0);
    await results(page).getByRole('link', { name: 'Compra' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: supplier.name }),
    ).toBeVisible();

    await confirm(page, 'Cancelar compra');
    await expect(page.getByText(/^Cancelada em/)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Cancelar compra' }),
    ).toHaveCount(0);
    expect(await stockOf(variant.id)).toEqual({
      balance: 0,
      sum: 0,
      quantities: [6, -6],
    });

    await page.goto(`/admin/compras?fornecedor=${supplier.id}`);
    await cardCommand(page, supplier.name, 'Duplicar compra');
    await expect(page).toHaveURL(/\/admin\/compras\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole('button', { name: 'Salvar rascunho' }),
    ).toBeVisible();
    await expect(page.getByLabel('Quantidade')).toHaveValue('6');
    await expect(page.getByRole('combobox', { name: 'Produto' })).toHaveValue(
      new RegExp(product.name),
    );
    const copy = new URL(page.url()).pathname.split('/').pop()!;
    expect(copy).not.toBe(id);
    expect(await purchaseRow(copy)).toMatchObject({ status: 'draft' });
    expect(await purchaseRow(id)).toMatchObject({ status: 'cancelled' });
  });

  test('cancelling is refused once the units left', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const { product, variant, supplier } = await setup(token);
    const kept = await createCompleteProduct(`${token}b`);
    const keptVariant = await firstVariant(kept.productId);
    const id = await createPurchase(supplier.id, [
      { variantId: variant.id, quantity: 5 },
      { variantId: keptVariant.id, quantity: 5 },
    ]);
    await page.goto('/admin/compras');
    await page
      .getByRole('button', { name: `Ações de ${supplier.name}` })
      .click();
    await page.getByRole('menuitem', { name: 'Receber compra' }).click();
    const submit = page.getByRole('button', { name: 'Receber', exact: true });
    await page.getByRole('checkbox', { name: `${product.name} ·` }).check();
    await expect(page.getByText('1 de 2 itens conferidos')).toBeVisible();
    await expect(submit).toBeDisabled();
    await page.getByRole('checkbox', { name: `${kept.name} ·` }).check();
    await submit.click();
    await page
      .getByRole('dialog', { name: 'Receber compra' })
      .getByRole('button', { name: 'Receber compra' })
      .click();
    await expect(toast(page, 'Compra recebida')).toBeVisible();

    await page.goto(`/admin/estoque/${variant.id}`);
    await page.getByRole('button', { name: 'Registrar saída' }).click();
    const exit = page.getByRole('dialog', { name: 'Registrar saída' });
    await exit.getByLabel('Quantidade').fill('3');
    await exit.getByRole('combobox', { name: 'Motivo' }).click();
    await page.getByRole('option', { name: 'Venda avulsa' }).click();
    await exit.getByRole('button', { name: 'Registrar saída' }).click();
    await expect(exit).toHaveCount(0);

    await page.goto(`/admin/compras/${id}`);
    await confirm(page, 'Cancelar compra');
    const refusal = page.getByText(/^O cancelamento deixaria o saldo negativo/);
    await expect(refusal).toContainText(product.name);
    await expect(refusal).toContainText('(2 unidades em estoque)');
    await expect(refusal).not.toContainText(kept.name);
    expect(await purchaseRow(id)).toMatchObject({ status: 'received' });
    expect((await stockOf(variant.id)).quantities).toEqual([5, -3]);
    expect((await stockOf(keptVariant.id)).quantities).toEqual([5]);
  });

  test('an item whose variant was deactivated is still saved and received', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const { variant, supplier } = await setup(token);
    const id = await createPurchase(supplier.id, [
      { variantId: variant.id, quantity: 2 },
    ]);
    await deactivateVariant(variant.id);
    // A new purchase cannot take it.
    await page.goto('/admin/compras/nova');
    await page.getByRole('combobox', { name: 'Produto' }).fill(`SKU-${token}`);
    await expect(page.getByText('Nenhum resultado encontrado')).toBeVisible();

    await page.goto(`/admin/compras/${id}`);
    await expect(page.getByRole('combobox', { name: 'Produto' })).toHaveValue(
      /variante inativa/,
    );
    await page.getByLabel('Quantidade').fill('3');
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page).toHaveURL(/\/admin\/compras$/);
    await receive(page, id);
    expect(await stockOf(variant.id)).toEqual({
      balance: 3,
      sum: 3,
      quantities: [3],
    });
  });

  test('suppliers are edited, and deleted only when unused', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const { variant, supplier } = await setup(token);
    const unused = await createSupplier(`${token}x`);
    await createPurchase(supplier.id, [{ variantId: variant.id, quantity: 1 }]);
    await page.goto('/admin/compras/fornecedores');
    const card = results(page)
      .getByRole('listitem')
      .filter({ hasText: '1 compra' })
      .filter({ hasText: supplier.name });
    await expect(card).toBeVisible();
    await page
      .getByRole('button', { name: `Ações de ${supplier.name}`, exact: true })
      .click();
    await expect(
      page.getByRole('menuitem', { name: 'Excluir' }),
    ).toHaveAttribute('aria-disabled', 'true');
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar fornecedor' });
    await dialog.getByLabel('Nome').fill(unused.name.toUpperCase());
    await dialog.getByRole('button', { name: 'Salvar fornecedor' }).click();
    await expect(
      dialog.getByText('Já existe um fornecedor com esse nome.'),
    ).toBeVisible();
    await dialog.getByLabel('Nome').fill(`Novo nome ${token}`);
    await dialog.getByRole('button', { name: 'Salvar fornecedor' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(results(page)).toContainText(`Novo nome ${token}`);

    await page
      .getByRole('button', { name: `Ações de ${unused.name}`, exact: true })
      .click();
    // A purchase arrives while the page still offers to delete.
    await createPurchase(unused.id, [{ variantId: variant.id, quantity: 1 }]);
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await page
      .getByRole('dialog', { name: 'Excluir fornecedor' })
      .getByRole('button', { name: 'Excluir fornecedor' })
      .click();
    await expect(
      page.getByText('Este fornecedor tem compras.', { exact: true }),
    ).toBeVisible();
  });

  test('the catalog keeps what a purchase points at', async ({
    page,
  }, testInfo) => {
    const { product, variant, supplier } = await setup(
      runToken(testInfo.parallelIndex),
    );
    await page.goto(`/admin/catalogo/${product.productId}`);
    // The purchase arrives while the page still offers to delete the draft.
    await createPurchase(supplier.id, [{ variantId: variant.id, quantity: 1 }]);
    await page.getByRole('button', { name: 'Excluir rascunho' }).click();
    await page
      .getByRole('dialog', { name: 'Excluir rascunho' })
      .getByRole('button', { name: /^Excluir/ })
      .click();
    await expect(
      page
        .getByText(/^Este produto tem movimentos de estoque ou compras/)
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

    await confirm(page, 'Arquivar rascunho');
    await expect(
      page.getByRole('button', { name: 'Restaurar rascunho' }),
    ).toBeVisible();
    expect((await productStatus(product.productId))?.status).toBe('archived');
  });

  test('costs need purchasing.view, and changes need purchasing.edit', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const { variant, supplier } = await setup(token);
    const id = await createPurchase(supplier.id, [
      { variantId: variant.id, quantity: 2 },
    ]);
    await receive(page, id);

    const stock = await createRole(`ver estoque c ${token}`, [
      'inventory.view',
    ]);
    const view = await createRole(`ver compras ${token}`, ['purchasing.view']);
    try {
      await setRole(userId, stock);
      for (const address of [
        '/admin/compras',
        `/admin/compras/${id}`,
        '/admin/compras/nova',
        '/admin/compras/fornecedores',
      ]) {
        const response = await page.goto(address);
        expect(response?.status(), address).toBe(403);
      }
      await page.goto(`/admin/estoque/${variant.id}`);
      await expect(results(page)).toContainText('MotivoCompra');
      await expect(
        results(page).getByRole('link', { name: 'Compra' }),
      ).toHaveCount(0);
      expect(await page.content()).not.toContain(id);

      await setRole(userId, view);
      await page.goto(`/admin/compras?fornecedor=${supplier.id}`);
      await expect(results(page).getByRole('listitem')).toHaveCount(1);
      await expect(page.getByRole('button', { name: /^Ações de/ })).toHaveCount(
        0,
      );
      await expect(page.getByRole('link', { name: 'Nova compra' })).toHaveCount(
        0,
      );
      await page.goto(`/admin/compras/${id}`);
      await expect(
        page.getByRole('link', { name: 'Voltar à listagem' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Cancelar compra' }),
      ).toHaveCount(0);
      expect((await page.goto('/admin/compras/nova'))?.status()).toBe(403);
      expect((await page.goto(`/admin/compras/${id}/receber`))?.status()).toBe(
        403,
      );
      expect((await page.goto('/admin/estoque'))?.status()).toBe(403);
    } finally {
      await setRole(userId, ADMIN_ROLE_ID);
      await deleteRole(stock);
      await deleteRole(view);
    }
  });
});
