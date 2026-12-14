import { expect, type Locator, type Page } from '@playwright/test';

import {
  ADMIN_ROLE_ID,
  ATENDIMENTO_ROLE_ID,
  sessionCookie,
  setRole,
  setTerms,
  slotUser,
} from './fixtures/auth';
import {
  childOrder,
  createCategoryGroup,
  createDraft,
  createRole,
  deleteCategoryGroup,
  deleteRole,
  productName,
  runToken,
  setPermissions,
  setProductType,
} from './fixtures/catalog';
import { test } from './fixtures/test';

const STALE =
  'Este produto foi alterado por outra pessoa. Recarregue a página.';
const PRODUCT_URL = /\/admin\/catalogo\/[0-9a-f-]{36}$/;

async function signInAs(page: Page, userId: string) {
  await setTerms(userId, 'current');
  await page.context().addCookies([await sessionCookie(userId)]);
}

async function pick(page: Page, label: string, option: string | RegExp) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option }).click();
}

function toast(page: Page, title: string) {
  return page.getByRole('heading', { name: title });
}

/**
 * Drags a handle onto another row: with the mouse on desktop, with touch
 * (through the DevTools protocol) on mobile. Moves past the 4px threshold.
 */
async function dragHandle(
  page: Page,
  from: Locator,
  to: Locator,
  touch: boolean,
) {
  const start = (await from.boundingBox())!;
  const end = (await to.boundingBox())!;
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  const targetY = end.y + 4;
  const steps = [y - 8, (y + targetY) / 2, targetY];
  if (!touch) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const step of steps) await page.mouse.move(x, step, { steps: 4 });
    // dnd-kit picks the target on the next frame; hold before letting go.
    await page.waitForTimeout(100);
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const point = (py: number) => [{ x, y: py, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: point(y),
  });
  for (const step of steps) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(step),
    });
  }
  // dnd-kit picks the target on the next frame; hold before letting go.
  await page.waitForTimeout(100);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await cdp.detach();
}

test('an editor creates, edits and duplicates a product', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const token = runToken(slot);
  const adminId = slotUser(slot, 'approved');
  await setRole(adminId, ADMIN_ROLE_ID);
  await signInAs(page, adminId);
  try {
    await page.goto('/admin/catalogo/novo');
    await page
      .getByRole('textbox', { name: 'Nome', exact: true })
      .fill(`Petisco ${token}`);
    await pick(page, 'Tipo', /^Alimento/);
    await pick(page, 'Categoria', 'Petiscos naturais');
    // A brand created from the form is chosen at once.
    await page.getByRole('button', { name: 'Nova marca' }).click();
    const brandDialog = page.getByRole('dialog', { name: 'Nova marca' });
    await brandDialog
      .getByRole('textbox', { name: 'Nome', exact: true })
      .fill(`Marca ${token}`);
    await brandDialog.getByRole('button', { name: 'Salvar marca' }).click();
    await expect(brandDialog).toHaveCount(0);
    await expect(
      page.getByRole('combobox', { name: 'Marca', exact: true }),
    ).toHaveText(`Marca ${token}`);
    await page.getByRole('button', { name: 'Criar rascunho' }).click();
    await expect(page).toHaveURL(PRODUCT_URL);
    const productUrl = page.url();
    await expect(
      page.getByText(
        'O tipo não muda depois do cadastro. Se estiver errado, exclua o rascunho e cadastre de novo.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Tipo', exact: true }),
    ).toHaveCount(0);

    await page.getByRole('button', { name: 'Nova variante' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nova variante' });
    await dialog.getByRole('textbox', { name: 'SKU' }).fill(`E2E-${token}`);
    await dialog.getByRole('textbox', { name: 'Preço' }).fill('29,90');
    await dialog
      .getByRole('textbox', { name: 'Peso para envio (g)' })
      .fill('200');
    await dialog.getByRole('button', { name: 'Salvar variante' }).click();
    await expect(toast(page, 'Variante salva')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(productUrl);
    await expect(page.getByText(`E2E-${token}`.toUpperCase())).toBeVisible();

    // The dialog saved a new version; the main form keeps working and
    // returns to the listing.
    await page
      .getByRole('textbox', { name: 'Por que escolhemos' })
      .fill('Um ingrediente só.');
    await page.getByRole('textbox', { name: 'Descrição' }).fill('Desidratado.');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page).toHaveURL(/\/admin\/catalogo$/);
    await expect(toast(page, 'Alterações salvas')).toBeVisible();

    await page.goto(productUrl);
    await expect(page.getByRole('textbox', { name: 'Descrição' })).toHaveValue(
      'Desidratado.',
    );
    await expect(
      page.getByRole('textbox', { name: 'Por que escolhemos' }),
    ).toHaveValue('Um ingrediente só.');
    await page.getByRole('link', { name: 'Cancelar' }).click();
    await expect(page).toHaveURL(/\/admin\/catalogo$/);

    // Other tests change products too and push this one off the first page.
    await page.goto(`/admin/catalogo?busca=${token}`);
    await page
      .getByRole('button', { name: `Ações de Petisco ${token}` })
      .click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await page
      .getByRole('dialog', { name: 'Duplicar produto' })
      .getByRole('button', { name: 'Duplicar produto' })
      .click();
    await expect(page).toHaveURL(PRODUCT_URL);
    await expect(page).not.toHaveURL(productUrl);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: `Cópia de Petisco ${token}`,
      }),
    ).toBeVisible();
    await expect(page.getByText('Sem SKU', { exact: true })).toBeVisible();
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('an empty new product stays on the form with its errors', async ({
  page,
}, testInfo) => {
  const adminId = slotUser(testInfo.parallelIndex, 'approved');
  await setRole(adminId, ADMIN_ROLE_ID);
  await signInAs(page, adminId);
  try {
    await page.goto('/admin/catalogo/novo');
    await page.getByRole('button', { name: 'Criar rascunho' }).click();
    await expect(page.getByText('Corrija os campos indicados.')).toBeVisible();
    for (const name of ['Nome', 'Tipo', 'Categoria', 'Marca']) {
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(page.getByText('Escolha uma categoria.')).toBeVisible();
    await expect(page.getByText('Escolha uma marca.')).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/catalogo\/novo$/);
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('a stale save from a second session is refused', async ({
  browser,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const adminId = slotUser(slot, 'approved');
  await setRole(adminId, ADMIN_ROLE_ID);
  await setTerms(adminId, 'current');
  const draft = await createDraft(runToken(slot));
  const first = await browser.newContext();
  const second = await browser.newContext();
  try {
    await first.addCookies([await sessionCookie(adminId)]);
    await second.addCookies([await sessionCookie(adminId)]);
    const a = await first.newPage();
    const b = await second.newPage();
    await a.goto(`/admin/catalogo/${draft.productId}`);
    await b.goto(`/admin/catalogo/${draft.productId}`);

    await a
      .getByRole('textbox', { name: 'Nome', exact: true })
      .fill(`${draft.name} A`);
    await a.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(toast(a, 'Alterações salvas')).toBeVisible();

    await b
      .getByRole('textbox', { name: 'Nome', exact: true })
      .fill(`${draft.name} B`);
    await b.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(b.getByText(STALE)).toBeVisible();
    expect(await productName(draft.productId)).toBe(`${draft.name} A`);
  } finally {
    await first.close();
    await second.close();
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('a save whose type differs from the stored one is refused', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const adminId = slotUser(slot, 'approved');
  await setRole(adminId, ADMIN_ROLE_ID);
  await signInAs(page, adminId);
  try {
    const draft = await createDraft(runToken(slot));
    await page.goto(`/admin/catalogo/${draft.productId}`);
    await setProductType(draft.productId, 'kit');
    await page
      .getByRole('textbox', { name: 'Nome', exact: true })
      .fill(`${draft.name} B`);
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(
      page.getByText(
        'O tipo não muda depois do cadastro. Recarregue a página.',
      ),
    ).toBeVisible();
    expect(await productName(draft.productId)).toBe(draft.name);
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('renaming a brand updates the product search', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const token = runToken(slot);
  const adminId = slotUser(slot, 'approved');
  await setRole(adminId, ADMIN_ROLE_ID);
  await signInAs(page, adminId);
  const draft = await createDraft(token);
  try {
    await page.goto('/admin/catalogo/marcas');
    await page.getByRole('button', { name: `Ações de ${draft.brand}` }).click();
    await page.getByRole('menuitem', { name: 'Renomear' }).click();
    await page
      .getByRole('dialog', { name: 'Renomear marca' })
      .getByRole('textbox', { name: 'Nome', exact: true })
      .fill(`Renomeada ${token}`);
    await page.getByRole('button', { name: 'Salvar marca' }).click();
    await expect(toast(page, 'Marca salva')).toBeVisible();

    await page.goto(
      `/admin/catalogo?busca=${encodeURIComponent(`renomeada ${token}`)}`,
    );
    const results = page.getByRole('region', { name: 'Resultados' });
    await expect(results.getByRole('link', { name: draft.name })).toBeVisible();
    await expect(results.getByRole('listitem')).toHaveCount(1);
  } finally {
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('an editor reorders subcategories by drag and by menu', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const token = runToken(slot);
  const adminId = slotUser(slot, 'approved');
  await setRole(adminId, ADMIN_ROLE_ID);
  await signInAs(page, adminId);
  const group = await createCategoryGroup(token);
  const [a, b, c] = group.children;
  try {
    await page.goto('/admin/catalogo/categorias');
    const list = page.getByRole('list', {
      name: `Subcategorias de ${group.parent}`,
    });
    const handle = (name: string) =>
      list.getByRole('button', { name: `Reordenar ${name}` });
    await handle(c).scrollIntoViewIfNeeded();
    await dragHandle(
      page,
      handle(c),
      handle(a),
      testInfo.project.name === 'mobile',
    );
    await expect(toast(page, 'Ordem salva')).toBeVisible();
    await expect(
      page.getByText(`${c} agora é a 1ª de 3.`, { exact: true }),
    ).toBeVisible();
    expect(await childOrder(group.parentId)).toEqual([c, a, b]);
    await page.reload();
    await expect(list.getByRole('button', { name: /^Reordenar / })).toHaveCount(
      3,
    );
    expect(
      await list
        .getByRole('button', { name: /^Reordenar / })
        .evaluateAll((handles) =>
          handles.map((element) => element.getAttribute('aria-label')),
        ),
    ).toEqual([`Reordenar ${c}`, `Reordenar ${a}`, `Reordenar ${b}`]);

    await list.getByRole('button', { name: `Ações de ${c}` }).click();
    await page.getByRole('menuitem', { name: 'Mover para o fim' }).click();
    await expect(
      page.getByText(`${c} agora é a 3ª de 3.`, { exact: true }),
    ).toBeVisible();
    expect(await childOrder(group.parentId)).toEqual([a, b, c]);
  } finally {
    await deleteCategoryGroup(group.parentId);
    await setRole(adminId, ATENDIMENTO_ROLE_ID);
  }
});

test('a viewer role sees no edit controls, and a removed grant changes nothing', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const token = runToken(slot);
  const userId = slotUser(slot, 'approved');
  const roleId = await createRole(`leitura ${token}`, ['catalog.view']);
  const draft = await createDraft(token);
  await setRole(userId, roleId);
  await signInAs(page, userId);
  try {
    await page.goto('/admin');
    const drawer = page.getByRole('button', { name: 'Menu', exact: true });
    if (await drawer.isVisible()) await drawer.click();
    await page
      .getByRole('navigation', { name: 'Administração' })
      .getByRole('link', { name: 'Produtos' })
      .click();
    await expect(page).toHaveURL(/\/admin\/catalogo$/);
    await expect(page.getByRole('link', { name: 'Novo produto' })).toHaveCount(
      0,
    );
    const response = await page.goto('/admin/catalogo/novo');
    expect(response?.status()).toBe(403);

    await page.goto(`/admin/catalogo/${draft.productId}`);
    await expect(
      page.getByRole('textbox', { name: 'Nome', exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Salvar alterações' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Nova variante' }),
    ).toHaveCount(0);

    await setPermissions(roleId, ['catalog.view', 'catalog.edit']);
    await page.reload();
    await page
      .getByRole('textbox', { name: 'Nome', exact: true })
      .fill(`${draft.name} mudou`);
    await setPermissions(roleId, ['catalog.view']);
    const done = page.waitForResponse(
      (reply) => reply.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await done;
    await expect(toast(page, 'Alterações salvas')).toHaveCount(0);
    expect(await productName(draft.productId)).toBe(draft.name);

    await page.goto(`/admin/catalogo/${draft.productId}`);
    await expect(
      page.getByRole('textbox', { name: 'Nome', exact: true }),
    ).toHaveValue(draft.name);
    await expect(
      page.getByRole('button', { name: 'Salvar alterações' }),
    ).toHaveCount(0);

    await page.goto('/admin/catalogo/categorias');
    await expect(
      page.getByRole('list', { name: 'Categorias principais' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^(Reordenar|Ações de) / }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Nova categoria' }),
    ).toHaveCount(0);
  } finally {
    await setRole(userId, ATENDIMENTO_ROLE_ID);
    await deleteRole(roleId);
  }
});
