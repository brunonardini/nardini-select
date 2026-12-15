import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';

import { INVITE_TOKENS } from '../db/seeds/tokens';

import { sessionCookie, setRole, setTerms, slotUser } from './fixtures/auth';
import { ADMIN_ROLE_ID, ATENDIMENTO_ROLE_ID } from '../db/seeds/ids';
import { SESSION_COOKIE_NAME } from '../lib/auth/logic/session';
import { withAdminFailure } from './fixtures/admin-failure';
import {
  createCompleteProduct,
  createDraft,
  createKit,
  firstVariant,
  productVersion,
  runToken,
} from './fixtures/catalog';
import { addEntries } from './fixtures/inventory';
import { createPurchase, createSupplier } from './fixtures/purchasing';
import { test } from './fixtures/test';

// WCAG 2.2 level A and AA, plus axe best practices.
const tags = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22a',
  'wcag22aa',
  'best-practice',
];

// Base UI's focus guards: visually hidden aria-hidden spans with tabindex=0
// that keep Tab order around open popups and pass focus on at once. axe
// flags them (aria-hidden-focus), so they're the only elements left out;
// the rule still checks the rest of the page. Same in .storybook/preview.tsx.
const baseUiFocusGuards = '[data-base-ui-focus-guard]';

/** Scans the page, or only the part of it that `part` selects. */
async function scan(page: Page, part = 'html') {
  const results = await new AxeBuilder({ page })
    .include(part)
    .withTags(tags)
    .exclude(baseUiFocusGuards)
    .analyze();
  return results.violations.map(({ id, impact, help, nodes }) => ({
    id,
    impact,
    help,
    targets: nodes.map((node) => node.target.join(' ')),
  }));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
});

test('home page has no detectable accessibility violations', async ({
  page,
}) => {
  expect(await scan(page)).toEqual([]);
});

test('default 404 is accessible, noindex and provides home and back recovery', async ({
  page,
}) => {
  const response = await page.goto('/pagina-inexistente-error-404');
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: 'Procurei em todo canto.' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Até debaixo do tapete. Mas esta página não foi encontrada.',
    ),
  ).toBeVisible();
  await expect(
    page.locator('meta[name="robots"][content*="noindex"]'),
  ).toHaveCount(1);
  expect(await scan(page)).toEqual([]);
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/pagina-inexistente-error-404');
  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await expect(page).toHaveURL('/');
});

for (const kind of ['database', 'generic'] as const) {
  test(`admin ${kind} failure is safe, accessible and recoverable`, async ({
    page,
  }, testInfo) => {
    await withAdminFailure(kind, 3400 + testInfo.workerIndex, async (url) => {
      // Presence triggers viewer loading. The isolated process fails while
      // opening its local test connection, before any session can be trusted.
      await page.context().addCookies([
        {
          name: SESSION_COOKIE_NAME,
          value: 'error-screen-test',
          domain: 'localhost',
          path: '/',
          secure: true,
          httpOnly: true,
          sameSite: 'Lax',
        },
      ]);
      await page.goto(url + '/admin');
      await expect(
        page.getByRole('heading', { name: 'Eu não sei o que aconteceu…' }),
      ).toBeVisible();
      await expect(
        page.getByText(
          kind === 'database'
            ? 'Não conseguimos conectar ao banco de dados.'
            : 'Não conseguimos carregar esta página.',
        ),
      ).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: 'Administração' }),
      ).toHaveCount(0);
      await expect(page.locator('body')).not.toContainText('ECONNREFUSED');
      expect(await scan(page)).toEqual([]);
      await page.getByRole('link', { name: 'Tentar novamente' }).click();
      await expect(
        page.getByRole('heading', { name: 'Eu não sei o que aconteceu…' }),
      ).toBeVisible();
      await page.getByRole('link', { name: 'Voltar ao site' }).click();
      await expect(page).toHaveURL(url + '/');
    });
  });
}

test('open mobile menu has no detectable accessibility violations', async ({
  page,
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) > 760,
    'The menu toggle only shows on small screens',
  );
  await page.getByRole('button', { name: 'Abrir menu' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();

  expect(await scan(page)).toEqual([]);
});

test('admin sign-in, invite, terms, and home have no detectable violations', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  await page.goto('/admin/termos');
  expect(await scan(page)).toEqual([]);
  await page.goto('/admin/privacidade');
  expect(await scan(page)).toEqual([]);

  await page.goto('/admin/entrar');
  expect(await scan(page)).toEqual([]);

  await page.goto('/admin/entrar?erro=acesso_negado');
  expect(await scan(page)).toEqual([]);

  await page.goto('/admin/entrar?erro=email_nao_verificado');
  expect(await scan(page)).toEqual([]);

  await page.goto('/admin/entrar?erro=erro');
  expect(await scan(page)).toEqual([]);

  await page.route('**/api/auth/sign-in/social', () => Promise.resolve());
  await page.getByRole('button', { name: 'Entrar com Google' }).click();
  await expect(
    page.getByRole('button', { name: 'Conectando ao Google…' }),
  ).toBeDisabled();
  expect(await scan(page)).toEqual([]);

  await page.goto(`/admin/convite/${INVITE_TOKENS.valid}`);
  expect(await scan(page)).toEqual([]);

  const approved = slotUser(slot, 'approved');
  await setTerms(approved, 'none');
  await page.context().addCookies([await sessionCookie(approved)]);
  await page.goto('/admin/termos/aceitar');
  expect(await scan(page)).toEqual([]);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Aceite os termos para continuar')).toBeVisible();
  expect(await scan(page)).toEqual([]);

  await setTerms(approved, 'current');
  await page.goto('/admin');
  expect(await scan(page)).toEqual([]);
  await page.goto('/admin/perfil');
  expect(await scan(page)).toEqual([]);

  await page.context().clearCookies();
  await page
    .context()
    .addCookies([await sessionCookie(slotUser(slot, 'no-role'))]);
  await page.goto('/admin');
  expect(await scan(page)).toEqual([]);
});

test('admin management pages and dialogs have no detectable violations', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const admin = slotUser(slot, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    await page.goto('/admin/usuarios');
    const drawer = page.getByRole('button', { name: 'Menu', exact: true });
    if (await drawer.isVisible()) {
      await drawer.click();
      await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
    } else {
      const collapse = page.getByRole('button', {
        name: 'Recolher menu lateral',
      });
      await collapse.hover();
      await expect(page.getByRole('tooltip')).toBeVisible();
      expect(await scan(page)).toEqual([]);
      await collapse.click();
    }
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Conta de/ }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Convidar usuário' }).click();
    expect(await scan(page)).toEqual([]);
    await page
      .getByRole('textbox', { name: 'Nome completo' })
      .fill('Convidado para teste');
    await page.getByRole('button', { name: 'Gerar link' }).click();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined });
    });
    await page.getByRole('button', { name: 'Copiar link' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Não foi possível copiar' }),
    ).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(
      page
        .getByRole('region', { name: 'Resultados' })
        .getByRole('link')
        .first(),
    ).toBeVisible();
    await page.getByRole('button', { name: /Convites pendentes/ }).click();
    expect(await scan(page)).toEqual([]);
    for (const [name, title] of [
      ['Filtros', 'Filtrar equipe'],
      ['Ordenar', 'Ordenar equipe'],
    ]) {
      await page.getByRole('button', { name, exact: true }).click();
      // Scan the settled popup, not its opacity fade.
      await expect(page.getByRole('dialog', { name: title })).toHaveCSS(
        'opacity',
        '1',
      );
      expect(await scan(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: title })).toHaveCount(0);
    }

    await page.goto('/admin/usuarios');
    await page
      .getByRole('searchbox', { name: 'Buscar por nome ou e-mail' })
      .fill(`worker-${slot}-disabled@seed.invalid`);
    const card = page
      .getByRole('region', { name: 'Resultados' })
      .getByRole('listitem');
    await expect(card).toHaveCount(1);
    const menu = card.getByRole('button', { name: /^Ações de / });
    for (const [name, title] of [
      ['Habilitar', 'Habilitar usuário'],
      ['Excluir', 'Excluir usuário'],
      ['Anonimizar', 'Anonimizar usuário'],
    ]) {
      await menu.click();
      await page.getByRole('menuitem', { name, exact: true }).click();
      const dialog = page.getByRole('dialog', { name: title });
      await expect(dialog).toHaveCSS('opacity', '1');
      expect(await scan(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(menu).toBeFocused();
    }

    await page.goto('/admin/papeis');
    expect(await scan(page)).toEqual([]);
    await page.goto(`/admin/papeis/${ATENDIMENTO_ROLE_ID}`);
    expect(await scan(page)).toEqual([]);
    await page.goto('/admin/papeis/novo');
    expect(await scan(page)).toEqual([]);
    await page.goto('/admin/auditoria');
    expect(await scan(page)).toEqual([]);
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('catalog pages and dialogs have no detectable violations', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const admin = slotUser(test.info().parallelIndex, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  const settled = async (name: string) => {
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  };
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    await page.goto('/admin/catalogo');
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    await settled('Filtrar produtos');
    await page
      .getByRole('region', { name: 'Resultados' })
      .getByRole('button', { name: /^Ações de / })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await settled('Duplicar produto');
    await page.goto('/admin/catalogo?busca=nada-encontrado');
    expect(await scan(page)).toEqual([]);
    await page.goto('/admin/catalogo/novo');
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Nova categoria' }).click();
    await settled('Nova categoria');
    await page.goto('/admin/catalogo/categorias');
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Nova categoria' }).click();
    await settled('Nova categoria');
    // An open row menu, then a row picked up with the keyboard.
    await page
      .getByRole('list', { name: 'Categorias principais' })
      .getByRole('button', { name: /^Ações de / })
      .first()
      .click();
    await expect(page.getByRole('menu')).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    const handle = page
      .getByRole('list', { name: 'Categorias principais' })
      .getByRole('button', { name: /^Reordenar / })
      .first();
    await handle.focus();
    await page.keyboard.press('Space');
    await expect(handle).toHaveAttribute('aria-pressed', 'true');
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(handle).not.toHaveAttribute('aria-pressed', 'true');
    await page.goto('/admin/catalogo/marcas');
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Nova marca' }).click();
    await settled('Nova marca');

    for (const name of [
      'Bifinho de frango desidratado',
      'Peitoral H acolchoado',
    ]) {
      await page.goto(`/admin/catalogo?busca=${encodeURIComponent(name)}`);
      await page
        .getByRole('region', { name: 'Resultados' })
        .getByRole('link', { name })
        .click();
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      expect(await scan(page)).toEqual([]);
    }
    await page.getByRole('button', { name: 'Nova variante' }).click();
    await settled('Nova variante');
    await page.getByRole('button', { name: /^Ações de Tamanho: P/ }).click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    await settled('Editar variante');
    await page.getByRole('button', { name: 'Adicionar imagem' }).click();
    await settled('Adicionar imagem');
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('the product image list and edit dialog have no detectable violations', async ({
  page,
}) => {
  const admin = slotUser(test.info().parallelIndex, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    const draft = await createDraft(runToken(test.info().parallelIndex));
    for (const alt of ['Foto da frente', 'Foto de lado']) {
      const response = await page.request.post(
        `/admin/api/catalogo/${draft.productId}/imagens`,
        {
          headers: { Origin: 'http://localhost:3200' },
          multipart: {
            file: {
              name: 'foto.png',
              mimeType: 'image/png',
              buffer: await sharp({
                create: {
                  width: 200,
                  height: 200,
                  channels: 3,
                  background: { r: 193, g: 117, b: 74 },
                },
              })
                .png()
                .toBuffer(),
            },
            version: String(await productVersion(draft.productId)),
            altText: alt,
            variantId: '',
          },
        },
      );
      expect(response.status()).toBe(200);
    }
    await page.goto(`/admin/catalogo/${draft.productId}`);
    await expect(
      page
        .getByRole('list', { name: 'Imagens do produto' })
        .getByRole('listitem'),
    ).toHaveCount(2);
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Ações de Foto de lado' }).click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar imagem' });
    await expect(dialog).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('the publication panel and its dialogs have no detectable violations', async ({
  page,
}) => {
  const admin = slotUser(test.info().parallelIndex, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    const token = runToken(test.info().parallelIndex);
    // A draft with pending items and the delete confirmation.
    const draft = await createDraft(token);
    await page.goto(`/admin/catalogo/${draft.productId}`);
    await expect(
      page.getByRole('region', { name: 'Pendências para publicar' }),
    ).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Excluir rascunho' }).click();
    const remove = page.getByRole('dialog', { name: 'Excluir rascunho' });
    await expect(remove).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(remove).toHaveCount(0);

    // A draft with stock movements: archived, with its confirmation.
    const used = await createCompleteProduct(`${token}s`);
    await addEntries((await firstVariant(used.productId)).id, 1);
    await page.goto(`/admin/catalogo/${used.productId}`);
    await page.getByRole('button', { name: 'Arquivar rascunho' }).click();
    const shelve = page.getByRole('dialog', { name: 'Arquivar rascunho' });
    await expect(shelve).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
    await shelve.getByRole('button', { name: 'Arquivar rascunho' }).click();
    await expect(
      page.getByRole('button', { name: 'Restaurar rascunho' }),
    ).toBeVisible();
    await expect(shelve).toHaveCount(0);
    expect(await scan(page)).toEqual([]);

    // An active product and the archive confirmation.
    const product = await createCompleteProduct(`${token}a`, 'active');
    await page.goto(`/admin/catalogo/${product.productId}`);
    await expect(
      page.getByText('Nada pendente. O produto continua completo.'),
    ).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Arquivar' }).click();
    const archive = page.getByRole('dialog', { name: 'Arquivar produto' });
    await expect(archive).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('the kit components and their dialogs have no detectable violations', async ({
  page,
}) => {
  const admin = slotUser(test.info().parallelIndex, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    const token = runToken(test.info().parallelIndex);
    const used = await createCompleteProduct(`${token}u`, 'archived');
    await createCompleteProduct(`${token}f`, 'active');
    const kit = await createKit(token, [
      (await firstVariant(used.productId)).id,
    ]);
    await page.goto(`/admin/catalogo/${kit.productId}`);
    await expect(
      page.getByRole('list', { name: 'Componentes do kit' }),
    ).toContainText('Fora da loja');
    expect(await scan(page)).toEqual([]);

    await page.getByRole('button', { name: 'Adicionar componente' }).click();
    const add = page.getByRole('dialog', { name: 'Adicionar componente' });
    await add.getByRole('button', { name: 'Salvar componente' }).click();
    await expect(add.getByText('Escolha um produto da lista.')).toBeVisible();
    await expect(add).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(add).toHaveCount(0);

    await page.getByRole('button', { name: `Ações de ${used.name}` }).click();
    await page.getByRole('menuitem', { name: 'Remover' }).click();
    const remove = page.getByRole('dialog', { name: 'Remover componente' });
    await expect(remove).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('the stock pages and their dialogs have no detectable violations', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const admin = slotUser(test.info().parallelIndex, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  const settled = async (name: string) => {
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
  };
  const close = async (name: string) => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name })).toHaveCount(0);
  };
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    const token = runToken(test.info().parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);

    await page.goto('/admin/estoque');
    expect(await scan(page)).toEqual([]);
    for (const [name, title] of [
      ['Filtros', 'Filtrar saldos'],
      ['Ordenar', 'Ordenar saldos'],
    ] as const) {
      await page.getByRole('button', { name, exact: true }).click();
      await settled(title);
      await close(title);
    }
    await page.getByRole('button', { name: 'Novo movimento' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo movimento' });
    await dialog.getByRole('button', { name: 'Registrar movimento' }).click();
    await expect(
      dialog.getByText('Escolha um produto da lista.'),
    ).toBeVisible();
    await settled('Novo movimento');
    await dialog.getByRole('combobox', { name: 'Produto' }).fill(token);
    const options = page.getByRole('region', { name: 'Opções de Produto' });
    await expect(options.getByRole('option')).toHaveCount(1);
    await expect(options).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);

    await page.goto('/admin/estoque?busca=nada-encontrado');
    expect(await scan(page)).toEqual([]);

    // A variant without movements, then with some and the reversal dialog.
    await page.goto(`/admin/estoque/${variant.id}`);
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Registrar saída' }).click();
    await settled('Registrar saída');
    await addEntries(variant.id, 2);
    await page.reload();
    await expect(
      page.getByRole('region', { name: 'Resultados' }).getByRole('listitem'),
    ).toHaveCount(2);
    expect(await scan(page)).toEqual([]);
    await page
      .getByRole('button', { name: /^Ações de/ })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'Estornar' }).click();
    await settled('Estornar movimento');

    await page.goto('/admin/estoque/movimentos');
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    await settled('Filtrar movimentos');
    await page.goto('/admin/estoque/movimentos?de=2026-01-02&ate=2026-01-01');
    await expect(page.getByText('Período inválido')).toBeVisible();
    expect(await scan(page)).toEqual([]);
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('the purchasing pages have no detectable violations', async ({ page }) => {
  test.setTimeout(90_000);
  const admin = slotUser(test.info().parallelIndex, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  const settled = async (name: string) => {
    await expect(page.getByRole('dialog', { name })).toHaveCSS('opacity', '1');
    expect(await scan(page)).toEqual([]);
  };
  const close = async (name: string) => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name })).toHaveCount(0);
  };
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    const token = runToken(test.info().parallelIndex);
    const product = await createCompleteProduct(token);
    const variant = await firstVariant(product.productId);
    const supplier = await createSupplier(token);
    const id = await createPurchase(supplier.id, [
      { variantId: variant.id, quantity: 2 },
    ]);

    await page.goto(`/admin/compras?fornecedor=${supplier.id}`);
    expect(await scan(page)).toEqual([]);
    for (const [name, title] of [
      ['Filtros (1)', 'Filtrar compras'],
      ['Ordenar', 'Ordenar compras'],
    ] as const) {
      await page.getByRole('button', { name, exact: true }).click();
      await settled(title);
      await close(title);
    }
    for (const command of ['Duplicar compra', 'Excluir rascunho']) {
      await page
        .getByRole('button', { name: `Ações de ${supplier.name}` })
        .click();
      await page.getByRole('menuitem', { name: command }).click();
      await settled(command);
      await close(command);
    }
    await page.goto(`/admin/compras?fornecedor=${supplier.id}&estado=recebida`);
    await expect(page.getByText(/^Não encontramos compras/)).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.goto('/admin/compras/nova');
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(
      page.getByRole('link', { name: 'Item 1: Produto' }),
    ).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.getByRole('combobox', { name: 'Produto' }).fill(token);
    const options = page.getByRole('region', { name: 'Opções de Produto' });
    await expect(options.getByRole('option')).toHaveCount(1);
    await expect(options).toHaveCSS('opacity', '1');
    // Base UI hides the rest of the page from assistive technology while
    // the list is open, and closes it when focus leaves the input, so only
    // the list is scanned here. The page itself was scanned above.
    expect(await scan(page, '.combobox-popup')).toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Novo fornecedor' }).click();
    await settled('Novo fornecedor');

    // The saved draft, then the received and the cancelled purchase.
    await page.goto(`/admin/compras/${id}`);
    expect(await scan(page)).toEqual([]);
    await page.goto(`/admin/compras/${id}/receber`);
    expect(await scan(page)).toEqual([]);
    await page.getByRole('checkbox', { name: product.name }).check();
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Receber', exact: true }).click();
    await settled('Receber compra');
    await page
      .getByRole('dialog', { name: 'Receber compra' })
      .getByRole('button', { name: 'Receber compra' })
      .click();
    await expect(page).toHaveURL(/\/admin\/compras$/);
    await page.goto(`/admin/compras/${id}`);
    expect(await scan(page)).toEqual([]);
    await page.getByRole('button', { name: 'Cancelar compra' }).click();
    await settled('Cancelar compra');
    await page
      .getByRole('dialog', { name: 'Cancelar compra' })
      .getByRole('button', { name: 'Cancelar compra' })
      .click();
    await expect(page.getByText(/^Cancelada em/)).toBeVisible();
    await page.reload();
    expect(await scan(page)).toEqual([]);

    await page.goto('/admin/compras/fornecedores');
    expect(await scan(page)).toEqual([]);
    await createSupplier(`${token}x`);
    await page.reload();
    await page
      .getByRole('button', { name: `Ações de ${supplier.name}x` })
      .click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    await settled('Excluir fornecedor');
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('the user listing has no violations on a portrait tablet', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One tablet pass is enough.');
  const admin = slotUser(testInfo.parallelIndex, 'approved');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  try {
    await page.setViewportSize({ width: 834, height: 1194 });
    await page.context().addCookies([await sessionCookie(admin)]);
    await page.goto('/admin/usuarios');
    await expect(
      page
        .getByRole('region', { name: 'Resultados' })
        .getByRole('link')
        .first(),
    ).toBeVisible();
    expect(await scan(page)).toEqual([]);
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});

test('the user edit form has no detectable violations', async ({
  page,
}, testInfo) => {
  const slot = testInfo.parallelIndex;
  const admin = slotUser(slot, 'approved');
  const target = slotUser(slot, 'no-role');
  await setTerms(admin, 'current');
  await setRole(admin, ADMIN_ROLE_ID);
  try {
    await page.context().addCookies([await sessionCookie(admin)]);
    await page.goto(`/admin/usuarios/${target}`);
    expect(await scan(page)).toEqual([]);
    await page.getByRole('textbox', { name: 'Nome completo' }).fill('');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Revise os campos' }),
    ).toBeVisible();
    expect(await scan(page)).toEqual([]);
  } finally {
    await setRole(admin, ATENDIMENTO_ROLE_ID);
  }
});
