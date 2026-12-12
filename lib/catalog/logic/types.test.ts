import { describe, expect, it } from 'vitest';

import {
  classificationsFor,
  hasComponents,
  hasFit,
  hasLabel,
  isProductType,
  statusLabel,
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
