import { expect, type Page } from '@playwright/test';

import {
  ADMIN_ROLE_ID,
  ATENDIMENTO_ROLE_ID,
  sessionCookie,
  setRole,
  setTerms,
  slotUser,
} from './fixtures/auth';
import { test } from './fixtures/test';

const LISTING = /\/admin\/papeis$/;

function roleCard(page: Page, name: string) {
  return page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name, exact: true }) });
}

test('an admin creates, renames, and deletes a role', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const adminId = slotUser(slot, 'approved');
  const name = `slot ${slot} caixa`;
  await setTerms(adminId, 'current');
  await setRole(adminId, ADMIN_ROLE_ID);
  await page.context().addCookies([await sessionCookie(adminId)]);
  try {
    await page.goto('/admin/papeis');
    await page.getByRole('link', { name: 'Novo papel' }).click();
    await page.getByRole('textbox', { name: 'Nome' }).fill(name);
    await page.getByRole('button', { name: 'Criar papel' }).click();
    await expect(page).toHaveURL(LISTING);
    await expect(
      page.getByRole('heading', { name: 'Papel criado' }),
    ).toBeVisible();

    await roleCard(page, name).getByRole('link', { name }).click();
    await page.getByRole('textbox', { name: 'Nome' }).fill(`${name} dois`);
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page).toHaveURL(LISTING);
    await expect(
      page.getByRole('heading', { name: 'Alterações salvas' }),
    ).toBeVisible();

    const renamed = roleCard(page, `${name} dois`);
    await renamed.getByRole('button', { name: /^Ações de / }).click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Excluir papel definitivamente' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Papel excluído' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: `${name} dois`, exact: true }),
    ).toHaveCount(0);
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('an admin saves and reloads role permissions', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const adminId = slotUser(slot, 'approved');
  const name = `slot ${slot} vitrine`;
  await setTerms(adminId, 'current');
  await setRole(adminId, ADMIN_ROLE_ID);
  await page.context().addCookies([await sessionCookie(adminId)]);
  const checkbox = (label: string) =>
    page.getByRole('checkbox', { name: label, exact: true });
  try {
    await page.goto('/admin/papeis/novo');
    await page.getByRole('textbox', { name: 'Nome' }).fill(name);
    await checkbox('Editar o catálogo').click();
    await expect(checkbox('Ver o catálogo')).toBeChecked();
    await page.getByRole('button', { name: 'Criar papel' }).click();
    await expect(page).toHaveURL(LISTING);

    await roleCard(page, name).getByRole('link', { name }).click();
    await expect(checkbox('Ver o catálogo')).toBeChecked();
    await expect(checkbox('Editar o catálogo')).toBeChecked();
    await expect(checkbox('Publicar produtos')).not.toBeChecked();

    await checkbox('Ver o catálogo').click();
    await expect(checkbox('Editar o catálogo')).not.toBeChecked();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page).toHaveURL(LISTING);

    await roleCard(page, name).getByRole('link', { name }).click();
    for (const label of [
      'Ver o catálogo',
      'Editar o catálogo',
      'Publicar produtos',
    ]) {
      await expect(checkbox(label)).not.toBeChecked();
    }
    await page.getByRole('link', { name: 'Cancelar' }).click();

    await roleCard(page, name)
      .getByRole('button', { name: /^Ações de / })
      .click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Excluir papel definitivamente' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Papel excluído' }),
    ).toBeVisible();
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('a duplicate name stays on the form with the error', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const adminId = slotUser(slot, 'approved');
  await setTerms(adminId, 'current');
  await setRole(adminId, ADMIN_ROLE_ID);
  await page.context().addCookies([await sessionCookie(adminId)]);
  try {
    await page.goto('/admin/papeis/novo');
    const field = page.getByRole('textbox', { name: 'Nome' });
    await field.fill('estoque');
    await page.getByRole('button', { name: 'Criar papel' }).click();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(
      'Já existe um papel com esse nome.',
    );
    await expect(page).toHaveURL(/\/admin\/papeis\/novo$/);
    await page.getByRole('link', { name: 'Cancelar' }).click();
    await expect(page).toHaveURL(LISTING);
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('the admin role is locked', async ({ page }, testInfo) => {
  const slot = testInfo.parallelIndex;
  const adminId = slotUser(slot, 'approved');
  await setTerms(adminId, 'current');
  await setRole(adminId, ADMIN_ROLE_ID);
  await page.context().addCookies([await sessionCookie(adminId)]);
  try {
    await page.goto(`/admin/papeis/${ADMIN_ROLE_ID}`);
    const field = page.getByRole('textbox', { name: 'Nome' });
    await expect(field).toBeDisabled();
    await expect(field).toHaveAccessibleDescription(
      'O papel admin não pode ser alterado.',
    );
    await expect(
      page.getByRole('button', { name: 'Salvar alterações' }),
    ).toHaveCount(0);
    for (const checkbox of await page.getByRole('checkbox').all()) {
      await expect(checkbox).toBeChecked();
      await expect(checkbox).toHaveAttribute('aria-disabled', 'true');
    }
    await page.getByRole('link', { name: 'Voltar à listagem' }).click();
    await expect(page).toHaveURL(LISTING);
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});
