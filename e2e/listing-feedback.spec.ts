import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';

import {
  ADMIN_ROLE_ID,
  ATENDIMENTO_ROLE_ID,
  sessionCookie,
  setRole,
  setTerms,
  slotUser,
} from './fixtures/auth';
import { test } from './fixtures/test';

async function verifyFeedback(page: Page, testInfo: TestInfo, asset: string) {
  const image = page.locator(`img[src*="${asset}"]`);
  await expect(image).toBeVisible();
  await image.evaluate((element) => (element as HTMLImageElement).decode());
  expect(await page.getByRole('heading', { level: 1 }).count()).toBe(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const result = await new AxeBuilder({ page })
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
  expect(result.violations).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath('feedback.png'),
    fullPage: true,
  });
}

for (const [name, route, action, isLink] of [
  [
    'products',
    '/admin/catalogo?busca=zzzz-no-matches-feedback',
    'Limpar busca e filtros',
    false,
  ],
  ['users', '/admin/usuarios', 'Limpar busca e filtros', false],
  [
    'stock balances',
    '/admin/estoque?busca=zzzz-no-matches-feedback',
    'Limpar busca e filtros',
    false,
  ],
  [
    'stock movements',
    '/admin/estoque/movimentos?de=2020-01-01&ate=2020-01-02',
    'Limpar filtros',
    true,
  ],
  [
    'purchases',
    '/admin/compras?fornecedor=a1d10000-0000-4000-8000-0000000000ff',
    'Limpar filtros',
    false,
  ],
  [
    'audit',
    '/admin/auditoria?de=2020-01-01&ate=2020-01-02',
    'Limpar filtros',
    true,
  ],
] as const) {
  test(`${name} keeps controls and recovery above an empty search`, async ({
    page,
  }, testInfo) => {
    const userId = slotUser(testInfo.parallelIndex, 'approved');
    await setTerms(userId, 'current');
    await setRole(userId, ADMIN_ROLE_ID);
    await page.context().addCookies([await sessionCookie(userId)]);
    try {
      await page.goto(route);
      if (name === 'users') {
        await page
          .getByRole('searchbox', { name: 'Buscar por nome ou e-mail' })
          .fill('zzzz-no-matches-feedback');
      }
      await expect(
        page.getByRole('heading', { name: 'Nenhum resultado por aqui.' }),
      ).toBeVisible();
      await verifyFeedback(page, testInfo, 'empty-search-boxes');
      await page
        .getByRole(isLink ? 'link' : 'button', { name: action, exact: true })
        .click();
      await expect(
        page.getByRole('heading', { name: 'Nenhum resultado por aqui.' }),
      ).toHaveCount(0);
      expect(new URL(page.url()).searchParams.has('busca')).toBe(false);
    } finally {
      await setRole(userId, ATENDIMENTO_ROLE_ID);
    }
  });
}

test('pending approval keeps its heading, message and sign-out form', async ({
  page,
}, testInfo) => {
  const userId = slotUser(testInfo.parallelIndex, 'no-role');
  await page.context().addCookies([await sessionCookie(userId)]);
  await page.goto('/admin');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Cadastro em aprovação' }),
  ).toBeVisible();
  await expect(
    page.getByText('Um administrador ainda precisa aprovar o seu acesso.'),
  ).toBeVisible();
  await expect(
    page.getByText('Os registros cadastrados vão aparecer aqui.'),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Sair', exact: true }).last(),
  ).toBeVisible();
  await verifyFeedback(page, testInfo, 'empty-state-landscape');
});
