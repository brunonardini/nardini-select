import { describe, expect, it } from 'vitest';

import {
  incompleteMessage,
  publicationChecklist,
  statusActions,
  statusChange,
  type ChecklistFacts,
} from './status';

const variant = {
  isActive: true,
  sku: 'SKU-1',
  priceCents: 2990,
  netContent: 100,
  dogWeightMinKg: 5,
  dogWeightMaxKg: 10,
  shippingWeightG: 150,
  boxLengthMm: 100,
  boxWidthMm: 80,
  boxHeightMm: 40,
  hasFit: true,
};

/** A toy ready to go live. */
function facts(overrides: Partial<ChecklistFacts> = {}): ChecklistFacts {
  return {
    productType: 'brinquedo',
    curatorNote: 'Aguenta cães que destroem tudo.',
    facets: { porte: ['medio'], uso: ['mastigacao'], mastigacao: ['forte'] },
    label: null,
    optionNames: [],
    variants: [variant],
    components: [],
    images: [{ altText: 'Brinquedo vermelho' }],
    personalizationCount: 0,
    madeToOrder: false,
    leadTimeDays: null,
    ...overrides,
  };
}

const keys = (input: ChecklistFacts) =>
  publicationChecklist(input).map((item) => item.key);

describe('publicationChecklist', () => {
  it('is empty for a complete product', () => {
    expect(publicationChecklist(facts())).toEqual([]);
  });

  it('lists every missing item of a new draft, linked to its field', () => {
    const items = publicationChecklist(
      facts({
        curatorNote: '  ',
        facets: {},
        variants: [],
        images: [],
      }),
    );
    expect(items).toEqual([
      {
        key: 'facets.porte',
        label: 'Indicação para o cão: Porte',
        href: '#product-facets-porte',
      },
      {
        key: 'facets.uso',
        label: 'Indicação para o cão: Uso',
        href: '#product-facets-uso',
      },
      {
        key: 'facets.mastigacao',
        label: 'Indicação para o cão: Intensidade de mastigação',
        href: '#product-facets-mastigacao',
      },
      {
        key: 'curatorNote',
        label: 'Por que escolhemos',
        href: '#product-curatorNote',
      },
      {
        key: 'variants',
        label: 'Uma variante ativa com SKU, preço, peso e caixa de envio',
        href: '#product-variants',
      },
      {
        key: 'images',
        label: 'Uma imagem com texto alternativo',
        href: '#product-photos',
      },
    ]);
  });

  it('requires the facets of each type', () => {
    expect(keys(facts({ productType: 'alimento', facets: {} }))).toEqual(
      expect.arrayContaining([
        'facets.porte',
        'facets.fase_vida',
        'facets.tipo_alimento',
      ]),
    );
    expect(
      keys(facts({ productType: 'bem-estar', facets: {} })).filter((key) =>
        key.startsWith('facets'),
      ),
    ).toEqual([]);
    expect(keys(facts({ productType: 'vestivel', facets: {} }))).toEqual(
      expect.arrayContaining(['facets.porte', 'facets.uso']),
    );
    for (const type of [
      'adestramento',
      'acessorio',
      'higiene',
      'outro',
    ] as const) {
      expect(keys(facts({ productType: type, facets: {} }))).toEqual([
        'facets.uso',
      ]);
    }
  });

  it('requires classification, composition and net content on labels', () => {
    const food = facts({
      productType: 'bem-estar',
      label: null,
      variants: [{ ...variant, netContent: null }],
    });
    expect(keys(food)).toEqual([
      'label.classification',
      'label.composition',
      'netContent',
    ]);
    expect(
      keys(
        facts({
          productType: 'bem-estar',
          label: { classification: 'floral', composition: 'Água, flores.' },
        }),
      ),
    ).toEqual([]);
    expect(
      keys(
        facts({
          productType: 'bem-estar',
          label: { classification: null, composition: ' ' },
        }),
      ),
    ).toEqual(['label.classification', 'label.composition']);
  });

  it('needs one active variant with SKU, price and shipping data', () => {
    const missing = [
      { sku: null },
      { priceCents: null },
      { shippingWeightG: null },
      { boxLengthMm: null },
      { boxWidthMm: null },
      { boxHeightMm: null },
      { isActive: false },
    ];
    for (const change of missing) {
      expect(keys(facts({ variants: [{ ...variant, ...change }] }))).toEqual([
        'variants',
      ]);
    }
  });

  it('checks size, fit and net content on every active variant only', () => {
    const bare = {
      ...variant,
      netContent: null,
      dogWeightMinKg: null,
      dogWeightMaxKg: null,
      hasFit: false,
    };
    const sized = facts({
      productType: 'vestivel',
      facets: { porte: ['mini'], uso: ['passeio'] },
      optionNames: ['Tamanho'],
      variants: [variant, bare],
    });
    expect(keys(sized)).toEqual(['dogWeight', 'fit']);
    expect(
      keys({ ...sized, variants: [variant, { ...bare, isActive: false }] }),
    ).toEqual([]);
    expect(
      keys({
        ...sized,
        variants: [{ ...variant, dogWeightMinKg: null }],
      }),
    ).toEqual([]);
    expect(keys(facts({ optionNames: ['Cor'], variants: [bare] }))).toEqual([]);
  });

  it('needs an image with alt text', () => {
    expect(keys(facts({ images: [{ altText: ' ' }] }))).toEqual(['images']);
  });

  it('needs made-to-order data when the product has personalization', () => {
    const personalized = facts({ personalizationCount: 1 });
    expect(keys(personalized)).toEqual(['madeToOrder']);
    expect(keys({ ...personalized, madeToOrder: true })).toEqual([
      'madeToOrder',
    ]);
    expect(
      keys({ ...personalized, madeToOrder: true, leadTimeDays: 10 }),
    ).toEqual([]);
  });
});

describe('kit checklist', () => {
  const kit = facts({
    productType: 'kit',
    facets: {},
    components: [
      { quantity: 1, available: true },
      { quantity: 1, available: true },
    ],
  });

  it('is complete with two units, one variant and no facets', () => {
    expect(keys(kit)).toEqual([]);
    expect(
      keys({ ...kit, components: [{ quantity: 2, available: true }] }),
    ).toEqual([]);
  });

  it('needs two units, every component active and a single variant', () => {
    expect(publicationChecklist({ ...kit, components: [] })).toEqual([
      {
        key: 'components',
        label: 'Pelo menos duas unidades nos componentes',
        href: '#product-components',
      },
    ]);
    expect(
      keys({ ...kit, components: [{ quantity: 1, available: false }] }),
    ).toEqual(['components', 'componentsActive']);
    expect(keys({ ...kit, variants: [variant, variant] })).toEqual([
      'kitVariant',
    ]);
    expect(keys({ ...kit, variants: [] })).toEqual(['variants']);
  });
});

const pending = [{ key: 'images', label: 'Uma imagem', href: '#x' }];

describe('statusChange', () => {
  it('activates a draft and restores an archived product when complete', () => {
    expect(
      statusChange({
        action: 'activate',
        status: 'draft',
        activatedAt: null,
        pending: [],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual({ ok: true, to: 'active' });
    expect(
      statusChange({
        action: 'restore',
        status: 'archived',
        activatedAt: '2026-12-01',
        pending: [],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual({ ok: true, to: 'active' });
  });

  it('refuses to go live with pending items', () => {
    expect(
      statusChange({
        action: 'activate',
        status: 'draft',
        activatedAt: null,
        pending: [...pending, { key: 'note', label: 'Nota', href: '#n' }],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual({
      ok: false,
      message: 'Resolva as pendências para publicar: Uma imagem; Nota.',
    });
  });

  it('refuses a change from the wrong state', () => {
    const stale = {
      ok: false,
      message:
        'O estado do produto mudou. Recarregue a página para ver o atual.',
    };
    expect(
      statusChange({
        action: 'activate',
        status: 'active',
        activatedAt: '2026-12-01',
        pending: [],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual(stale);
    expect(
      statusChange({
        action: 'restore',
        status: 'draft',
        activatedAt: null,
        pending: [],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual(stale);
    expect(
      statusChange({
        action: 'archive',
        status: 'archived',
        activatedAt: '2026-12-01',
        pending: [],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual(stale);
  });

  it('archives an active product even with pending items', () => {
    expect(
      statusChange({
        action: 'archive',
        status: 'active',
        activatedAt: '2026-12-01',
        pending,
        activeKits: [],
        inUse: false,
      }),
    ).toEqual({ ok: true, to: 'archived' });
  });

  it('refuses to archive a product an active kit uses', () => {
    expect(
      statusChange({
        action: 'archive',
        status: 'active',
        activatedAt: '2026-12-01',
        pending: [],
        activeKits: ['Kit passeio'],
        inUse: false,
      }),
    ).toEqual({
      ok: false,
      message:
        'Este produto faz parte do kit ativo “Kit passeio”. Altere ou arquive o kit antes.',
    });
  });

  it('deletes only a draft that was never active', () => {
    expect(
      statusChange({
        action: 'delete',
        status: 'draft',
        activatedAt: null,
        pending,
        activeKits: [],
        inUse: false,
      }),
    ).toEqual({ ok: true, to: null });
    const refused = {
      ok: false,
      message: 'Só um rascunho que nunca foi ativado pode ser excluído.',
    };
    expect(
      statusChange({
        action: 'delete',
        status: 'draft',
        activatedAt: '2026-12-01',
        pending: [],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual(refused);
    expect(
      statusChange({
        action: 'delete',
        status: 'archived',
        activatedAt: '2026-12-01',
        pending: [],
        activeKits: [],
        inUse: false,
      }),
    ).toEqual(refused);
  });
});

describe('statusChange of a product that was never active', () => {
  const draft = {
    status: 'draft',
    activatedAt: null,
    pending,
    activeKits: [],
    inUse: true,
  };

  it('archives a draft in use and refuses to delete it', () => {
    expect(statusChange({ ...draft, action: 'archive' })).toEqual({
      ok: true,
      to: 'archived',
    });
    expect(statusChange({ ...draft, action: 'delete' })).toEqual({
      ok: false,
      message:
        'Este produto tem movimentos de estoque ou compras e não pode ser excluído. Arquive o rascunho.',
    });
  });

  it('refuses to archive a draft that can be deleted', () => {
    expect(statusChange({ ...draft, inUse: false, action: 'archive' })).toEqual(
      {
        ok: false,
        message:
          'Este rascunho não tem movimentos de estoque nem compras. Exclua-o em vez de arquivar.',
      },
    );
  });

  it.each([{ items: pending }, { items: [] }])(
    'restores it to draft, never to active, with $items.length items pending',
    ({ items }) => {
      expect(
        statusChange({
          ...draft,
          status: 'archived',
          pending: items,
          action: 'restore',
        }),
      ).toEqual({ ok: true, to: 'draft' });
    },
  );
});

describe('statusActions', () => {
  it('offers the buttons for each state', () => {
    expect(statusActions('draft', null, false)).toEqual(['activate', 'delete']);
    expect(statusActions('draft', '2026-12-01', false)).toEqual(['activate']);
    expect(statusActions('active', '2026-12-01', false)).toEqual(['archive']);
    expect(statusActions('archived', '2026-12-01', false)).toEqual(['restore']);
    expect(statusActions('draft', null, true)).toEqual(['activate', 'archive']);
    expect(statusActions('archived', null, false)).toEqual(['restore']);
  });
});

describe('incompleteMessage', () => {
  it('names what is missing', () => {
    expect(incompleteMessage(pending)).toBe(
      'Um produto ativo precisa continuar completo. Falta: Uma imagem. Corrija ou arquive o produto antes.',
    );
  });
});
