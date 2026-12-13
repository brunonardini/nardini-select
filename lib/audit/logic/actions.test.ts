import { describe, expect, it } from 'vitest';

import {
  auditCatalog,
  parseAuditMetadata,
  storedActorType,
  type AuditAction,
} from './actions';
import { renderAudit, renderKnownAudit, shownPerson } from './render';

const USER = 'a1d00000-0000-4000-8000-000000000010';
const ROLE = 'a1d00000-0000-4000-8000-000000000002';

const metadata: Record<AuditAction, Record<string, unknown>> = {
  'bootstrap.claimed': {},
  'user.registered': { invitation_id: USER },
  'user.terms_accepted': {
    terms_version: '2026-11-18',
    privacy_notice_version: '2026-11-18',
  },
  'user.profile_updated': { fields: ['display_name'] },
  'user.full_name_updated': {},
  'user.role_changed': {
    from_role_id: null,
    to_role_id: ROLE,
    from_role_name: null,
    to_role_name: 'atendimento',
  },
  'user.disabled': {},
  'user.enabled': {},
  'user.deleted': {},
  'user.anonymized': {},
  'invitation.created': {},
  'invitation.canceled': {},
  'role.created': { name: 'atendimento' },
  'role.renamed': { name: 'loja', previous_name: 'atendimento' },
  'role.permissions_changed': {
    added: ['catalog.view', 'catalog.edit'],
    removed: ['catalog.publish'],
  },
  'role.deleted': { name: 'loja' },
  'catalog.product_created': {},
  'catalog.product_duplicated': { source_id: USER },
  'catalog.product_updated': { fields: ['name', 'facets'] },
  'catalog.product_status_changed': { from: 'draft', to: 'active' },
  'catalog.product_deleted': {},
  'catalog.variant_saved': { variant_id: USER },
  'catalog.variant_price_changed': {
    variant_id: USER,
    from_cents: 1000,
    to_cents: 1290,
  },
  'catalog.variant_deactivated': { variant_id: USER },
  'catalog.variant_removed': { variant_id: USER },
  'catalog.image_added': { image_id: USER },
  'catalog.image_updated': { image_id: USER, fields: ['alt_text'] },
  'catalog.image_removed': { image_id: USER },
  'catalog.kit_component_saved': { variant_id: USER },
  'catalog.kit_component_removed': { variant_id: USER },
  'catalog.category_saved': {},
  'catalog.category_deleted': {},
  'catalog.brand_saved': {},
  'catalog.brand_deleted': {},
  'inventory.movement_recorded': {
    movement_id: USER,
    quantity: 5,
    reason: 'saldo_inicial',
  },
  'inventory.movement_reversed': {
    movement_id: USER,
    reversed_movement_id: ROLE,
  },
  'purchasing.purchase_created': {},
  'purchasing.purchase_updated': {},
  'purchasing.purchase_deleted': {},
  'purchasing.purchase_duplicated': { source_id: USER },
  'purchasing.purchase_received': { item_count: 2, unit_count: 12 },
  'purchasing.purchase_cancelled': { item_count: 1, unit_count: 1 },
  'purchasing.supplier_saved': {},
  'purchasing.supplier_deleted': {},
};

describe('audit catalog', () => {
  it('parses the metadata for every action and rejects extra fields', () => {
    for (const action of Object.keys(auditCatalog) as AuditAction[]) {
      expect(parseAuditMetadata(action, metadata[action])).toEqual(
        metadata[action],
      );
    }
    expect(() =>
      parseAuditMetadata('bootstrap.claimed', { note: 'free text' }),
    ).toThrow();
  });

  it('accepts only known keys and a real change for role permissions', () => {
    expect(() =>
      parseAuditMetadata('role.permissions_changed', {
        added: ['orders.read'],
        removed: [],
      }),
    ).toThrow();
    expect(() =>
      parseAuditMetadata('role.permissions_changed', {
        added: [],
        removed: [],
      }),
    ).toThrow();
  });

  it('accepts only known product fields and positive prices', () => {
    expect(() =>
      parseAuditMetadata('catalog.product_updated', { fields: ['price'] }),
    ).toThrow();
    expect(() =>
      parseAuditMetadata('catalog.product_updated', { fields: [] }),
    ).toThrow();
    expect(() =>
      parseAuditMetadata('catalog.variant_price_changed', {
        variant_id: USER,
        from_cents: 0,
        to_cents: 10,
      }),
    ).toThrow();
  });

  it('accepts only real status changes', () => {
    expect(() =>
      parseAuditMetadata('catalog.product_status_changed', {
        from: 'active',
        to: 'active',
      }),
    ).toThrow();
    expect(() =>
      parseAuditMetadata('catalog.product_status_changed', {
        from: 'draft',
        to: 'published',
      }),
    ).toThrow();
  });

  it('accepts only known reasons and quantities that move stock', () => {
    const recorded = metadata['inventory.movement_recorded'];
    expect(() =>
      parseAuditMetadata('inventory.movement_recorded', {
        ...recorded,
        quantity: 0,
      }),
    ).toThrow();
    expect(() =>
      parseAuditMetadata('inventory.movement_recorded', {
        ...recorded,
        reason: 'texto livre',
      }),
    ).toThrow();
  });

  it('stores an admin as a user actor', () => {
    expect(storedActorType('system')).toBe('system');
    expect(storedActorType('user')).toBe('user');
    expect(storedActorType('admin')).toBe('user');
  });
});

describe('renderAudit', () => {
  it('writes the pt-BR sentence and hides a missing name', () => {
    expect(renderAudit('bootstrap.claimed', {}, {})).toBe(
      'o primeiro admin foi criado',
    );
    expect(
      renderAudit('user.registered', { invitation_id: null }, { user: 'Ana' }),
    ).toBe('Ana entrou no sistema');
    expect(renderAudit('user.registered', {}, { user: '  ' })).toBe(
      'Usuário removido entrou no sistema',
    );
    expect(renderAudit('user.registered', {}, {})).toBe(
      'Usuário removido entrou no sistema',
    );
    expect(
      renderAudit('user.terms_accepted', { terms_version: '2026-11-18' }, {}),
    ).toBe('aceitou os termos de uso versão 2026-11-18');
    expect(renderAudit('user.terms_accepted', { terms_version: 1 }, {})).toBe(
      'aceitou os termos de uso versão ',
    );
    expect(renderAudit('user.profile_updated', {}, {})).toBe(
      'atualizou o perfil',
    );
    expect(renderAudit('user.full_name_updated', {}, { user: 'Ana' })).toBe(
      'alterou o nome completo de Ana',
    );
    expect(
      renderAudit(
        'user.role_changed',
        { from_role_name: 'estoque', to_role_name: 'atendimento' },
        { user: 'Ana' },
      ),
    ).toBe("mudou o papel de Ana de 'estoque' para 'atendimento'");
    expect(
      renderAudit(
        'user.role_changed',
        { from_role_name: null, to_role_name: '  ' },
        { user: 'Ana' },
      ),
    ).toBe("mudou o papel de Ana de 'sem papel' para 'sem papel'");
    expect(renderAudit('user.disabled', {}, { user: 'Ana' })).toBe(
      'desabilitou Ana',
    );
    expect(renderAudit('user.enabled', {}, { user: 'Ana' })).toBe(
      'habilitou Ana',
    );
    expect(renderAudit('user.deleted', {}, {})).toBe('excluiu um usuário');
    expect(renderAudit('user.anonymized', {}, {})).toBe(
      'anonimizou um usuário',
    );
    expect(renderAudit('invitation.created', {}, {})).toBe('criou um convite');
    expect(renderAudit('invitation.canceled', {}, {})).toBe(
      'cancelou um convite',
    );
    expect(renderAudit('role.created', { name: 'loja' }, {})).toBe(
      "criou o papel 'loja'",
    );
    expect(
      renderAudit('role.renamed', { previous_name: 'loja', name: 'caixa' }, {}),
    ).toBe("renomeou o papel 'loja' para 'caixa'");
    expect(renderAudit('role.deleted', { name: 'loja' }, {})).toBe(
      "excluiu o papel 'loja'",
    );
    expect(renderAudit('role.deleted', {}, {})).toBe("excluiu o papel ''");
    expect(
      renderAudit(
        'role.permissions_changed',
        {
          added: ['catalog.view', 'catalog.edit'],
          removed: ['catalog.publish'],
        },
        {},
      ),
    ).toBe(
      "alterou as permissões de um papel: concedeu 'Ver o catálogo', 'Editar o catálogo'; removeu 'Publicar produtos'",
    );
    expect(
      renderAudit(
        'role.permissions_changed',
        { added: [], removed: ['old.key', 3] },
        {},
      ),
    ).toBe("alterou as permissões de um papel: removeu 'old.key'");
    expect(renderAudit('role.permissions_changed', { added: 'x' }, {})).toBe(
      'alterou as permissões de um papel',
    );
    const catalogSentences: [AuditAction, string][] = [
      ['catalog.product_created', 'criou um produto'],
      ['catalog.product_duplicated', 'duplicou um produto'],
      ['catalog.product_updated', 'alterou um produto'],
      ['catalog.product_status_changed', 'ativou um produto'],
      ['catalog.product_deleted', 'excluiu um rascunho de produto'],
      ['catalog.variant_saved', 'salvou uma variante de um produto'],
      ['catalog.variant_deactivated', 'desativou uma variante de um produto'],
      ['catalog.variant_removed', 'excluiu uma variante de um produto'],
      ['catalog.image_added', 'adicionou uma imagem a um produto'],
      ['catalog.image_updated', 'alterou uma imagem de um produto'],
      ['catalog.image_removed', 'removeu uma imagem de um produto'],
      ['catalog.kit_component_saved', 'salvou um componente de um kit'],
      ['catalog.kit_component_removed', 'removeu um componente de um kit'],
      ['catalog.category_saved', 'salvou uma categoria'],
      ['catalog.category_deleted', 'excluiu uma categoria'],
      ['catalog.brand_saved', 'salvou uma marca'],
      ['catalog.brand_deleted', 'excluiu uma marca'],
    ];
    for (const [action, sentence] of catalogSentences) {
      expect(renderAudit(action, metadata[action], {})).toBe(sentence);
    }
    expect(
      renderAudit(
        'catalog.product_status_changed',
        { from: 'active', to: 'archived' },
        {},
      ),
    ).toBe('arquivou um produto');
    expect(
      renderAudit(
        'catalog.product_status_changed',
        { from: 'archived', to: 'active' },
        {},
      ),
    ).toBe('restaurou um produto');
    // A draft that was never active, archived because stock points at it.
    for (const [change, text] of [
      [{ from: 'draft', to: 'archived' }, 'arquivou um produto'],
      [{ from: 'archived', to: 'draft' }, 'restaurou um produto'],
    ] as const) {
      expect(
        parseAuditMetadata('catalog.product_status_changed', change),
      ).toEqual(change);
      expect(renderAudit('catalog.product_status_changed', change, {})).toBe(
        text,
      );
    }
    expect(
      renderAudit(
        'catalog.variant_price_changed',
        metadata['catalog.variant_price_changed'],
        {},
      ),
    ).toMatch(/^mudou o preço de uma variante de R\$\s10,00 para R\$\s12,90$/);
    expect(renderAudit('catalog.variant_price_changed', {}, {})).toBe(
      'mudou o preço de uma variante de  para ',
    );
    expect(
      renderAudit(
        'inventory.movement_recorded',
        metadata['inventory.movement_recorded'],
        {},
      ),
    ).toBe('registrou uma entrada de 5 unidades no estoque: Saldo inicial');
    expect(
      renderAudit(
        'inventory.movement_recorded',
        { quantity: -1, reason: 'perda' },
        {},
      ),
    ).toBe('registrou uma saída de 1 unidade no estoque: Perda ou avaria');
    expect(renderAudit('inventory.movement_recorded', {}, {})).toBe(
      'registrou um movimento de estoque',
    );
    expect(renderAudit('inventory.movement_reversed', {}, {})).toBe(
      'estornou um movimento de estoque',
    );
    const purchasing = Object.keys(auditCatalog)
      .filter((action) => action.startsWith('purchasing.'))
      .map((action) =>
        renderAudit(action as AuditAction, metadata[action as AuditAction], {}),
      );
    expect(purchasing).toEqual([
      'criou um rascunho de compra',
      'alterou um rascunho de compra',
      'excluiu um rascunho de compra',
      'duplicou uma compra',
      'recebeu uma compra de 12 unidades',
      'cancelou uma compra recebida de 1 unidade',
      'salvou um fornecedor',
      'excluiu um fornecedor',
    ]);
    expect(renderAudit('purchasing.purchase_received', {}, {})).toBe(
      'recebeu uma compra',
    );
    expect(renderKnownAudit('seed.fixed', {}, {})).toBe('registrou um evento');
    expect(renderKnownAudit('user.deleted', {}, {})).toBe('excluiu um usuário');
    expect(
      shownPerson({ displayName: ' Ana ', fullName: null, anonymizedAt: null }),
    ).toBe('Ana');
    expect(
      shownPerson({ displayName: ' ', fullName: 'Silva', anonymizedAt: null }),
    ).toBe('Silva');
    expect(
      shownPerson({ displayName: null, fullName: ' ', anonymizedAt: null }),
    ).toBe('Usuário removido');
    expect(
      shownPerson({ displayName: 'Ana', fullName: null, anonymizedAt: 'x' }),
    ).toBe('Usuário removido');
    expect(shownPerson(null)).toBe('Usuário removido');
  });
});
