import { describe, expect, it } from 'vitest';

import {
  checkKitComponent,
  componentAvailable,
  componentTitle,
  kitComponentSchema,
  unitCountText,
  usedByKitsMessage,
} from './kits';

const BALL = 'a1d70000-0000-4000-8000-000000000001';
const LEASH = 'a1d70000-0000-4000-8000-000000000002';

const input = { variantId: BALL, quantity: ' 2 ', isNew: true };
const context = {
  productType: 'kit',
  components: [LEASH],
  variant: {
    productType: 'brinquedo',
    productStatus: 'active',
    variantActive: true,
  },
};

const errors = (
  changes: Partial<typeof input>,
  stored: Partial<Parameters<typeof checkKitComponent>[1]> = {},
) => {
  const result = checkKitComponent(
    { ...input, ...changes },
    { ...context, ...stored },
  );
  return result.ok ? null : result.errors;
};

describe('kit components', () => {
  it('accepts an empty variant in the structure, never a malformed one', () => {
    const base = { productId: BALL, version: 1, quantity: '1', isNew: true };
    expect(
      kitComponentSchema.safeParse({ ...base, variantId: '' }).success,
    ).toBe(true);
    expect(
      kitComponentSchema.safeParse({ ...base, variantId: 'x' }).success,
    ).toBe(false);
  });

  it('adds an active variant with its quantity', () => {
    expect(checkKitComponent(input, context)).toEqual({
      ok: true,
      quantity: 2,
    });
  });

  it('changes the quantity of a component that left the shop', () => {
    expect(
      checkKitComponent(
        { ...input, variantId: LEASH, isNew: false },
        { ...context, variant: null },
      ),
    ).toEqual({ ok: true, quantity: 2 });
    expect(errors({ isNew: false })).toEqual({
      form: 'Componente não encontrado. Recarregue a página.',
    });
  });

  it('refuses a component outside a kit', () => {
    expect(errors({}, { productType: 'outro' })).toEqual({
      form: 'Só um produto do tipo Kit tem componentes.',
    });
  });

  it('refuses a missing, inactive, nested or repeated component', () => {
    expect(errors({ variantId: '', quantity: '' }, { variant: null })).toEqual({
      variantId: 'Escolha um produto da lista.',
      quantity: 'Informe de 1 a 100 unidades.',
    });
    for (const change of [
      { variantActive: false },
      { productStatus: 'draft' },
      { productStatus: 'archived' },
    ]) {
      expect(
        errors({}, { variant: { ...context.variant, ...change } }),
      ).toEqual({
        variantId: 'Escolha uma variante ativa de um produto ativo.',
      });
    }
    expect(
      errors({}, { variant: { ...context.variant, productType: 'kit' } }),
    ).toEqual({ variantId: 'Um kit não entra em outro kit.' });
    expect(errors({}, { components: [BALL] })).toEqual({
      variantId: 'Este componente já está no kit. Edite a quantidade.',
    });
  });

  it('limits the components and the quantity', () => {
    expect(
      errors(
        {},
        { components: Array.from({ length: 20 }, (_, index) => `v${index}`) },
      ),
    ).toEqual({ form: 'Um kit tem no máximo 20 componentes.' });
    for (const quantity of ['0', '101', '1,5', 'dois']) {
      expect(errors({ quantity })).toEqual({
        quantity: 'Informe de 1 a 100 unidades.',
      });
    }
  });

  it('names components, units and the kits that hold a product', () => {
    expect(componentTitle('Guia', [])).toBe('Guia');
    expect(componentTitle('Bola', [{ name: 'Tamanho', value: 'M' }])).toBe(
      'Bola · Tamanho: M',
    );
    expect(unitCountText(1)).toBe('1 unidade');
    expect(unitCountText(3)).toBe('3 unidades');
    expect(
      componentAvailable({ variantActive: true, productStatus: 'active' }),
    ).toBe(true);
    expect(usedByKitsMessage('variant', ['Kit A', 'Kit B'])).toBe(
      'Esta variante faz parte dos kits ativos “Kit A”, “Kit B”. Altere ou arquive os kits antes.',
    );
  });
});
