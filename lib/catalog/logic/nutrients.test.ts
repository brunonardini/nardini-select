import { describe, expect, it } from 'vitest';

import { NUTRIENT_KEYS, NUTRIENTS, nutrientFieldLabel } from './nutrients';

describe('nutrients', () => {
  it('has unique keys and writes the field label', () => {
    expect(new Set(NUTRIENT_KEYS).size).toBe(NUTRIENTS.length);
    expect(nutrientFieldLabel(NUTRIENTS[0])).toBe('Umidade (máx.), g/kg');
    expect(nutrientFieldLabel(NUTRIENTS[1])).toBe(
      'Proteína bruta (mín.), g/kg',
    );
  });
});
