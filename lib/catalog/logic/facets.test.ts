import { describe, expect, it } from 'vitest';

import {
  checkFacets,
  FACETS,
  facetLabel,
  facetsFor,
  keepFacetsFor,
} from './facets';

describe('facets', () => {
  it('offers each type its facets', () => {
    expect(facetsFor('brinquedo').map((facet) => facet.key)).toEqual([
      'porte',
      'fase_vida',
      'uso',
      'mastigacao',
    ]);
    expect(facetsFor('alimento').map((facet) => facet.key)).toContain(
      'tipo_alimento',
    );
    expect(facetsFor('bem-estar').map((facet) => facet.key)).toContain(
      'indicacao',
    );
    expect(facetLabel('porte')).toBe('Porte');
    expect(facetLabel('raca')).toBe('raca');
  });

  it('keeps unique keys and values', () => {
    const keys = FACETS.map((facet) => facet.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const facet of FACETS) {
      const values = facet.values.map((value) => value.key);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('returns a valid selection in catalog order and skips empty facets', () => {
    expect(
      checkFacets('brinquedo', {
        porte: ['grande', 'mini'],
        uso: [],
        mastigacao: ['forte'],
      }),
    ).toEqual({
      ok: true,
      facets: { porte: ['mini', 'grande'], mastigacao: ['forte'] },
    });
  });

  it('refuses facets of another type, unknown values, two single values and mixed exclusive values', () => {
    expect(
      checkFacets('higiene', {
        mastigacao: ['leve'],
        uso: ['voar'],
        porte: ['todos', 'mini'],
      }),
    ).toEqual({
      ok: false,
      errors: {
        'facets.mastigacao': 'Esta indicação não vale para o tipo.',
        'facets.uso': 'Escolha valores da lista.',
        'facets.porte':
          'Escolha “Todos os portes” ou valores específicos, não os dois.',
      },
    });
    expect(
      checkFacets('alimento', { tipo_alimento: ['petisco', 'mastigavel'] }),
    ).toEqual({
      ok: false,
      errors: { 'facets.tipo_alimento': 'Escolha só um valor.' },
    });
    expect(checkFacets('alimento', { fase_vida: ['todas'] })).toEqual({
      ok: true,
      facets: { fase_vida: ['todas'] },
    });
  });

  it('drops the facets a new type does not use', () => {
    expect(
      keepFacetsFor('higiene', { porte: ['mini'], mastigacao: ['leve'] }),
    ).toEqual({ porte: ['mini'] });
  });
});
