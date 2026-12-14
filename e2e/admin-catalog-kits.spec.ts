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
  createKit,
  firstVariant,
  kitComponents,
  productStatus,
  runToken,
} from './fixtures/catalog';
import { test } from './fixtures/test';

const choose = async (page: Page, name: string, quantity: string) => {
  await page.getByRole('button', { name: 'Adicionar componente' }).click();
  const dialog = page.getByRole('dialog', { name: 'Adicionar componente' });
  await dialog.getByRole('combobox', { name: 'Produto' }).click();
  await page.getByRole('option', { name, exact: true }).click();
  await dialog.getByLabel('Quantidade no kit').fill(quantity);
  await dialog.getByRole('button', { name: 'Salvar componente' }).click();
  await expect(dialog).toHaveCount(0);
};

test.describe('catalog kits', () => {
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

  test('a kit is built from active products, activated and duplicated', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const treat = await createCompleteProduct(`${token}a`, 'active');
    const chew = await createCompleteProduct(`${token}b`, 'active');
    const draft = await createCompleteProduct(`${token}d`);
    const kit = await createKit(token, []);
    await page.goto(`/admin/catalogo/${kit.productId}`);

    const pending = page.getByRole('region', {
      name: 'Pendências para publicar',
    });
    await expect(
      pending.getByRole('link', {
        name: 'Pelo menos duas unidades nos componentes',
      }),
    ).toHaveAttribute('href', '#product-components');
    // One variant only, and drafts are not offered as components.
    await expect(
      page.getByRole('button', { name: 'Nova variante' }),
    ).toBeDisabled();
    await page.getByRole('button', { name: 'Adicionar componente' }).click();
    const dialog = page.getByRole('dialog', { name: 'Adicionar componente' });
    await dialog.getByRole('combobox', { name: 'Produto' }).click();
    await expect(
      page.getByRole('option', { name: treat.name, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('option', { name: draft.name, exact: true }),
    ).toHaveCount(0);
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toHaveCount(0);

    await choose(page, treat.name, '1');
    const list = page.getByRole('list', { name: 'Componentes do kit' });
    await expect(list).toContainText(treat.name);
    await expect(page.getByRole('button', { name: 'Ativar' })).toBeDisabled();
    await choose(page, chew.name, '2');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    expect(await kitComponents(kit.productId)).toEqual([
      { variant_id: (await firstVariant(treat.productId)).id, quantity: 1 },
      { variant_id: (await firstVariant(chew.productId)).id, quantity: 2 },
    ]);

    await page.getByRole('button', { name: 'Ativar' }).click();
    await expect(
      page.getByRole('heading', { name: 'Produto ativado' }),
    ).toBeVisible();
    expect((await productStatus(kit.productId))?.status).toBe('active');

    // An active kit keeps at least two units.
    await page.getByRole('button', { name: `Ações de ${chew.name}` }).click();
    await page.getByRole('menuitem', { name: 'Remover' }).click();
    await page.getByRole('button', { name: 'Remover componente' }).click();
    await expect(
      page.getByText(/Um produto ativo precisa continuar completo/).first(),
    ).toBeVisible();
    expect(await kitComponents(kit.productId)).toHaveLength(2);

    await page.goto(`/admin/catalogo?busca=${token}`);
    const before = page.url();
    await page.getByRole('button', { name: `Ações de ${kit.name}` }).click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await page
      .getByRole('dialog', { name: 'Duplicar produto' })
      .getByRole('button', { name: 'Duplicar produto' })
      .click();
    await expect(page).not.toHaveURL(before);
    await expect(
      page
        .getByRole('list', { name: 'Componentes do kit' })
        .getByRole('listitem'),
    ).toHaveCount(2);
  });

  test('a component of an active kit can be neither archived nor deactivated', async ({
    page,
  }, testInfo) => {
    const token = runToken(testInfo.parallelIndex);
    const treat = await createCompleteProduct(`${token}a`, 'active');
    const chew = await createCompleteProduct(`${token}b`, 'active');
    const kit = await createKit(
      token,
      [
        (await firstVariant(treat.productId)).id,
        (await firstVariant(chew.productId)).id,
      ],
      'active',
    );
    const archive = async () => {
      await page.getByRole('button', { name: 'Arquivar' }).click();
      await page
        .getByRole('dialog', { name: 'Arquivar produto' })
        .getByRole('button', { name: 'Arquivar' })
        .click();
    };

    await page.goto(`/admin/catalogo/${treat.productId}`);
    await archive();
    await expect(
      page
        .getByText(`Este produto faz parte do kit ativo “${kit.name}”.`, {
          exact: false,
        })
        .first(),
    ).toBeVisible();
    expect((await productStatus(treat.productId))?.status).toBe('active');

    // On a phone the notice stays over the dialog's buttons until closed.
    await page
      .getByRole('button', { name: 'Fechar: Não foi possível mudar o estado' })
      .click();

    await page.getByRole('button', { name: 'Ações de Variante única' }).click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar variante' });
    await dialog.getByRole('checkbox', { name: 'Variante ativa' }).click();
    await dialog.getByRole('button', { name: 'Salvar variante' }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      `Esta variante faz parte do kit ativo “${kit.name}”.`,
    );
    expect((await firstVariant(treat.productId)).is_active).toBe(true);

    // Archiving the kit frees the product, and the kit cannot come back
    // until every component is active again.
    await page.goto(`/admin/catalogo/${kit.productId}`);
    await archive();
    await expect(
      page.getByRole('heading', { name: 'Produto arquivado' }),
    ).toBeVisible();
    await page.goto(`/admin/catalogo/${treat.productId}`);
    await archive();
    await expect(
      page.getByRole('heading', { name: 'Produto arquivado' }),
    ).toBeVisible();
    await page.goto(`/admin/catalogo/${kit.productId}`);
    await expect(
      page.getByRole('link', { name: 'Todos os componentes ativos na loja' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Restaurar' }),
    ).toBeDisabled();
  });
});
