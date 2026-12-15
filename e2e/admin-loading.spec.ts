import AxeBuilder from '@axe-core/playwright';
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
  createDraft,
  createRole,
  deleteRole,
  runToken,
} from './fixtures/catalog';
import { test } from './fixtures/test';

const bar = (page: Page) => page.locator('[data-navigation-progress]');

/** Keeps page requests waiting, as a slow server would, until released. */
async function holdPages(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => url.searchParams.has('_rsc'),
    async (route) => {
      if (!route.request().headers()['next-router-prefetch']) await released;
      await route.continue();
    },
  );
  return release;
}

/** The bar shows while the page waits, and goes once it arrives. */
async function expectWait(
  page: Page,
  act: () => Promise<void>,
  arrived: () => Promise<void>,
) {
  const release = await holdPages(page);
  await act();
  await expect(bar(page)).toBeVisible();
  release();
  await arrived();
  await expect(bar(page)).toHaveCount(0);
}

test.beforeEach(async ({ page }, testInfo) => {
  const userId = slotUser(testInfo.parallelIndex, 'approved');
  await setRole(userId, ADMIN_ROLE_ID);
  await setTerms(userId, 'current');
  await page.context().addCookies([await sessionCookie(userId)]);
});
test.afterEach(async ({}, testInfo) => {
  await setRole(
    slotUser(testInfo.parallelIndex, 'approved'),
    ATENDIMENTO_ROLE_ID,
  );
});

test('menu, card, button, filter and save show the wait', async ({
  page,
}, testInfo) => {
  const draft = await createDraft(runToken(testInfo.parallelIndex));
  const heading = (name: string) =>
    expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await page.goto('/admin');
  // Lost if any of these steps loads a document.
  await page.evaluate(() => {
    document.documentElement.dataset.sameDocument = '';
  });

  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  if (await menu.isVisible()) await menu.click();
  await expectWait(
    page,
    async () => {
      await page
        .getByRole('navigation', { name: 'Administração' })
        .getByRole('link', { name: 'Produtos' })
        .click();
      // On mobile the drawer closes at once; the bar outlasts its link.
      await expect(page.getByRole('dialog')).toHaveCount(0);
    },
    () => heading('Catálogo de Produtos'),
  );

  const search = page.getByRole('searchbox', {
    name: 'Buscar por nome, marca ou SKU',
  });
  const card = page.getByRole('link', { name: draft.name });
  await expectWait(
    page,
    () => search.fill(draft.name),
    async () => {
      await expect(page).toHaveURL(/busca=/);
      await expect(page.getByRole('listitem')).toHaveCount(1);
    },
  );
  await expect(search).toBeFocused();
  await expect(search).toHaveValue(draft.name);

  await page.getByRole('button', { name: 'Filtros' }).click();
  await expectWait(
    page,
    async () => {
      await page.getByRole('combobox', { name: 'Estado' }).click();
      await page.getByRole('option', { name: 'Rascunho' }).click();
      await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    },
    () => expect(page).toHaveURL(/estado=/),
  );

  await expectWait(
    page,
    () => card.click(),
    () => heading(draft.name),
  );
  await expectWait(
    page,
    () => page.getByRole('link', { name: 'Cancelar' }).click(),
    () => heading('Catálogo de Produtos'),
  );
  await expectWait(
    page,
    () => page.getByRole('link', { name: 'Novo produto' }).click(),
    () => heading('Novo produto'),
  );
  await expect(
    page.getByRole('textbox', { name: 'Nome', exact: true }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-same-document', '');

  await page.goto('/admin/perfil');
  await expectWait(
    page,
    async () => {
      await page.getByRole('button', { name: 'Salvar alterações' }).click();
      await expect(
        page.getByRole('heading', { name: 'Perfil atualizado' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Salvando…' }),
      ).toBeDisabled();
    },
    () => expect(page).toHaveURL(/\/admin$/),
  );
});

test('the wait has no accessibility violations', async ({ page }) => {
  await page.goto('/admin/catalogo');
  const release = await holdPages(page);
  await page.getByRole('link', { name: 'Novo produto' }).click();
  await expect(bar(page)).toBeVisible();
  await expect(page.getByText('Carregando página…')).toBeAttached();
  const { violations } = await new AxeBuilder({ page })
    .withTags([
      'wcag2a',
      'wcag2aa',
      'wcag21a',
      'wcag21aa',
      'wcag22a',
      'wcag22aa',
      'best-practice',
    ])
    .exclude('[data-base-ui-focus-guard]')
    .analyze();
  expect(violations).toEqual([]);
  release();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Novo produto' }),
  ).toBeVisible();
});

test('streamed pages keep their 403 and 404 answers', async ({
  page,
}, testInfo) => {
  const missing = '00000000-0000-4000-8000-000000000000';
  for (const path of ['catalogo', 'compras', 'estoque']) {
    const response = await page.goto(`/admin/${path}/${missing}`);
    expect(response?.status(), path).toBe(404);
  }
  const userId = slotUser(testInfo.parallelIndex, 'approved');
  const token = runToken(testInfo.parallelIndex);
  const role = await createRole(`sem catalogo ${token}`, ['inventory.view']);
  try {
    await setRole(userId, role);
    for (const path of ['catalogo', 'catalogo/novo', 'compras', 'auditoria']) {
      const response = await page.goto(`/admin/${path}`);
      expect(response?.status(), path).toBe(403);
    }
  } finally {
    await setRole(userId, ATENDIMENTO_ROLE_ID);
    await deleteRole(role);
  }
});
