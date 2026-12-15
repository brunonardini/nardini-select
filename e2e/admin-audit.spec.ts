import { expect } from '@playwright/test';

import {
  ADMIN_ROLE_ID,
  ATENDIMENTO_ROLE_ID,
  sessionCookie,
  setRole,
  setTerms,
  slotUser,
} from './fixtures/auth';
import { test } from './fixtures/test';

test('audit filters hide events outside the chosen days', async ({
  page,
}, testInfo) => {
  const adminId = slotUser(testInfo.parallelIndex, 'approved');
  await setTerms(adminId, 'current');
  await setRole(adminId, ADMIN_ROLE_ID);
  await page.context().addCookies([await sessionCookie(adminId)]);
  try {
    await page.goto('/admin/auditoria');
    await expect(
      page.getByRole('heading', { name: 'Auditoria', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('listitem').first()).toBeVisible();
    await page.getByRole('button', { name: 'Filtros' }).click();
    const dialog = page.getByRole('dialog', { name: 'Filtrar eventos' });
    await dialog.getByLabel('De', { exact: true }).fill('2020-01-01');
    await dialog.getByLabel('Até', { exact: true }).fill('2020-01-02');
    await dialog.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page).toHaveURL(/de=2020-01-01&ate=2020-01-02/);
    await expect(
      page.getByRole('heading', { name: 'Nenhum resultado por aqui.' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Filtros (2)' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Limpar filtros' }).click();
    await expect(page).toHaveURL(/\/admin\/auditoria$/);
    await expect(page.getByRole('listitem').first()).toBeVisible();
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});
