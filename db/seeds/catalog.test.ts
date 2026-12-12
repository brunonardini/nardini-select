import { describe, expect, it } from 'vitest';

import { checkFacets } from '@/lib/catalog/logic/facets';
import { checkOptions } from '@/lib/catalog/logic/options';
import { isSku } from '@/lib/catalog/logic/codes';
import { isSlug } from '@/lib/catalog/logic/text';
import { classificationsFor, isProductType } from '@/lib/catalog/logic/types';

import { SEED_BRANDS, SEED_PRODUCTS } from './catalog';

describe('catalog seed', () => {
  it('uses only facet values, options and codes the catalog accepts', () => {
    for (const product of SEED_PRODUCTS) {
      expect(isProductType(product.type), product.slug).toBe(true);
      if (!isProductType(product.type)) continue;
      expect(isSlug(product.slug), product.slug).toBe(true);
      expect(SEED_BRANDS).toContain(product.brand);
      expect(checkFacets(product.type, product.facets).ok, product.slug).toBe(
        true,
      );
      expect(
        checkOptions(
          product.type,
          [],
          product.options.map((name) => ({ id: null, name })),
          new Set(),
        ).ok,
        product.slug,
      ).toBe(true);
      if (product.label) {
        expect(
          classificationsFor(product.type).map((item) => item.value),
        ).toContain(product.label.classification);
      }
      for (const variant of product.variants) {
        expect(isSku(variant.sku), variant.sku).toBe(true);
        expect(variant.values).toHaveLength(product.options.length);
      }
    }
  });

  it('builds the kit from variants seeded before it', () => {
    const index = SEED_PRODUCTS.findIndex((product) => product.components);
    const skus = SEED_PRODUCTS.slice(0, index).flatMap((product) =>
      product.variants.map((variant) => variant.sku),
    );
    for (const [sku] of SEED_PRODUCTS[index]!.components ?? []) {
      expect(skus).toContain(sku);
    }
  });

  it('seeds one product of each type', () => {
    expect(new Set(SEED_PRODUCTS.map((product) => product.type)).size).toBe(9);
  });
});
