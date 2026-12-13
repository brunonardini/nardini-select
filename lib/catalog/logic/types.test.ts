import { describe, expect, it } from 'vitest';

import {
  classificationsFor,
  hasComponents,
  hasFit,
  hasLabel,
  isProductType,
  statusLabel,
  typeEditHint,
  typeLabel,
} from './types';

describe('product types', () => {
  it('knows the types and their labels', () => {
    expect(isProductType('alimento')).toBe(true);
    expect(isProductType('kit')).toBe(true);
    expect(isProductType('medicamento')).toBe(false);
    expect(typeLabel('vestivel')).toBe('Vestível');
    expect(typeLabel('outra-coisa')).toBe('outra-coisa');
  });

  it('marks which types carry label data, body measurements and components', () => {
    expect(hasLabel('alimento')).toBe(true);
    expect(hasLabel('bem-estar')).toBe(true);
    expect(hasLabel('brinquedo')).toBe(false);
    expect(hasFit('vestivel')).toBe(true);
    expect(hasFit('higiene')).toBe(false);
    expect(hasComponents('kit')).toBe(true);
    expect(hasComponents('outro')).toBe(false);
  });

  it('lists the classifications per type', () => {
    expect(classificationsFor('alimento').map((item) => item.value)).toEqual([
      'completo',
      'complementar',
      'petisco',
    ]);
    expect(classificationsFor('bem-estar').map((item) => item.value)).toEqual([
      'suplemento',
      'floral',
    ]);
    expect(classificationsFor('outro')).toEqual([]);
  });

  it('labels the status', () => {
    expect(statusLabel('draft')).toBe('Rascunho');
    expect(statusLabel('active')).toBe('Ativo');
    expect(statusLabel('archived')).toBe('Arquivado');
    expect(statusLabel('other')).toBe('other');
  });
});

describe('typeEditHint', () => {
  const draft = {
    status: 'draft',
    activatedAt: null,
    inUse: false,
    canEdit: true,
    canPublish: true,
  };
  const fixed = 'O tipo não muda depois do cadastro.';

  it.each([
    [{}, 'Se estiver errado, exclua o rascunho e cadastre de novo.'],
    [
      { inUse: true },
      'Se estiver errado, arquive o rascunho e cadastre de novo.',
    ],
    [
      { canPublish: false },
      'Se estiver errado, cadastre de novo e peça a quem publica para excluir este rascunho.',
    ],
    [
      { canPublish: false, inUse: true },
      'Se estiver errado, cadastre de novo e peça a quem publica para arquivar este rascunho.',
    ],
  ])('says how to correct a draft: %o', (changes, text) => {
    expect(typeEditHint({ ...draft, ...changes })).toBe(`${fixed} ${text}`);
  });

  it.each([
    { canEdit: false },
    { status: 'active', activatedAt: '2026-12-01' },
    { status: 'archived', activatedAt: '2026-12-01' },
    { status: 'archived' },
    { activatedAt: '2026-12-01' },
  ])('only says it is fixed: %o', (changes) => {
    expect(typeEditHint({ ...draft, ...changes })).toBe(fixed);
  });
});
