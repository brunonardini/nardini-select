import type { Kysely, Transaction } from 'kysely';

import { searchText } from '../../lib/catalog/logic/text.ts';
import type { DB } from '../schema';

import { CATEGORY_IDS } from './ids.ts';

type Database = Kysely<DB> | Transaction<DB>;

const CREATED_AT = '2026-06-01T12:00:00.000Z';

type SeedVariant = {
  values: string[];
  sku: string;
  priceCents: number;
  dogWeight?: [number, number];
  netContent?: [number, 'g' | 'ml'];
  fit?: { neck: [number, number]; chest: [number, number] };
};

type SeedProduct = {
  slug: string;
  name: string;
  brand: string;
  category: keyof typeof CATEGORY_IDS;
  type: string;
  curatorNote: string;
  facets: Record<string, string[]>;
  options: string[];
  variants: SeedVariant[];
  label?: { classification: string; composition: string };
  personalization?: { label: string; maxLength: number };
  /** Kits only: SKUs of earlier products and their quantities. */
  components?: [sku: string, quantity: number][];
};

/** Fictional brands, so no real company appears in seed data. */
export const SEED_BRANDS = [
  'Campo Manso',
  'Mordida Firme',
  'Trilha Curta',
  'Ateliê Focinho',
] as const;

/** One draft per product type, without images. */
export const SEED_PRODUCTS: readonly SeedProduct[] = [
  {
    slug: 'bifinho-de-frango-desidratado',
    name: 'Bifinho de frango desidratado',
    brand: 'Campo Manso',
    category: 'petiscos-naturais',
    type: 'alimento',
    curatorNote: 'Um ingrediente só, desidratado em baixa temperatura.',
    facets: {
      porte: ['todos'],
      fase_vida: ['adulto', 'senior'],
      uso: ['adestramento'],
      tipo_alimento: ['petisco'],
      indicacao: ['monoproteica'],
    },
    options: ['Embalagem'],
    variants: [
      {
        values: ['100 g'],
        sku: 'SEED-BF-100',
        priceCents: 2990,
        netContent: [100, 'g'],
      },
      {
        values: ['250 g'],
        sku: 'SEED-BF-250',
        priceCents: 6490,
        netContent: [250, 'g'],
      },
    ],
    label: { classification: 'petisco', composition: 'Peito de frango.' },
  },
  {
    slug: 'floral-calma-para-viagens',
    name: 'Floral calma para viagens',
    brand: 'Campo Manso',
    category: 'suplementos-e-bem-estar',
    type: 'bem-estar',
    curatorNote: 'Fórmula simples, sem álcool, fácil de dosar.',
    facets: { fase_vida: ['todas'], indicacao: ['calma'] },
    options: [],
    variants: [
      {
        values: [],
        sku: 'SEED-FL-30',
        priceCents: 4500,
        netContent: [30, 'ml'],
      },
    ],
    label: {
      classification: 'floral',
      composition: 'Essências florais e água.',
    },
  },
  {
    slug: 'peitoral-h-acolchoado',
    name: 'Peitoral H acolchoado',
    brand: 'Trilha Curta',
    category: 'passeio',
    type: 'vestivel',
    curatorNote: 'Não aperta o pescoço e ajusta em quatro pontos.',
    facets: { porte: ['pequeno', 'medio'], uso: ['passeio'] },
    options: ['Tamanho', 'Cor'],
    variants: [
      {
        values: ['P', 'Caramelo'],
        sku: 'SEED-PH-P-CAR',
        priceCents: 11990,
        dogWeight: [5, 10],
        fit: { neck: [25, 35], chest: [40, 50] },
      },
      {
        values: ['M', 'Caramelo'],
        sku: 'SEED-PH-M-CAR',
        priceCents: 12990,
        dogWeight: [10, 25],
        fit: { neck: [35, 45], chest: [50, 65] },
      },
    ],
  },
  {
    slug: 'bola-macica-de-borracha-natural',
    name: 'Bola maciça de borracha natural',
    brand: 'Mordida Firme',
    category: 'brinquedos',
    type: 'brinquedo',
    curatorNote: 'Aguenta mordida forte e quica de um jeito imprevisível.',
    facets: {
      porte: ['medio', 'grande'],
      uso: ['mastigacao'],
      mastigacao: ['forte'],
    },
    options: ['Tamanho'],
    variants: [
      {
        values: ['M'],
        sku: 'SEED-BOLA-M',
        priceCents: 5990,
        dogWeight: [10, 25],
      },
      {
        values: ['G'],
        sku: 'SEED-BOLA-G',
        priceCents: 7490,
        dogWeight: [25, 45],
      },
    ],
  },
  {
    slug: 'clicker-de-adestramento',
    name: 'Clicker de adestramento',
    brand: 'Trilha Curta',
    category: 'materiais-de-adestramento',
    type: 'adestramento',
    curatorNote: 'Som firme e botão macio, bom para sessões longas.',
    facets: { uso: ['adestramento'] },
    options: [],
    variants: [{ values: [], sku: 'SEED-CLICK', priceCents: 2490 }],
  },
  {
    slug: 'comedouro-de-ceramica-com-nome',
    name: 'Comedouro de cerâmica com nome',
    brand: 'Ateliê Focinho',
    category: 'comedouros-e-acessorios',
    type: 'acessorio',
    curatorNote: 'Feito à mão, com o nome do cão gravado antes da queima.',
    facets: { uso: ['alimentacao'] },
    options: [],
    variants: [{ values: [], sku: 'SEED-COM-NOME', priceCents: 15900 }],
    personalization: { label: 'Nome para gravar', maxLength: 12 },
  },
  {
    slug: 'shampoo-neutro-para-filhotes',
    name: 'Shampoo neutro para filhotes',
    brand: 'Campo Manso',
    category: 'higiene-e-cuidados',
    type: 'higiene',
    curatorNote: 'Sem perfume forte e com enxágue fácil.',
    facets: { uso: ['higiene'], fase_vida: ['filhote'] },
    options: [],
    variants: [
      {
        values: [],
        sku: 'SEED-SHAMPOO',
        priceCents: 3990,
        netContent: [500, 'ml'],
      },
    ],
  },
  {
    slug: 'bolsa-de-passeio',
    name: 'Bolsa de passeio',
    brand: 'Trilha Curta',
    category: 'passeio',
    type: 'outro',
    curatorNote: 'Leva saquinhos, petiscos e a chave sem pesar.',
    facets: { uso: ['passeio'] },
    options: [],
    variants: [{ values: [], sku: 'SEED-BOLSA', priceCents: 8990 }],
  },
  {
    slug: 'kit-primeiro-passeio',
    name: 'Kit primeiro passeio',
    brand: 'Trilha Curta',
    category: 'passeio',
    type: 'kit',
    curatorNote: 'O que levar nas primeiras saídas, já separado.',
    facets: {},
    options: [],
    variants: [{ values: [], sku: 'SEED-KIT-PASSEIO', priceCents: 13990 }],
    components: [
      ['SEED-BOLSA', 1],
      ['SEED-CLICK', 1],
      ['SEED-BF-100', 2],
    ],
  },
];

export async function seedCatalog(db: Database): Promise<void> {
  const brands = await db
    .insertInto('brands')
    .values(
      SEED_BRANDS.map((name) => ({
        name,
        slug: name
          .normalize('NFD')
          .replace(/\p{M}/gu, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
        created_at: CREATED_AT,
        updated_at: CREATED_AT,
      })),
    )
    .returning(['id', 'name'])
    .execute();
  const brandId = new Map(brands.map((row) => [row.name, row.id]));

  const variantIds = new Map<string, string>();
  for (const seed of SEED_PRODUCTS) {
    const made = Boolean(seed.personalization);
    const product = await db
      .insertInto('products')
      .values({
        slug: seed.slug,
        name: seed.name,
        brand_id: brandId.get(seed.brand) as string,
        category_id: CATEGORY_IDS[seed.category],
        product_type: seed.type,
        status: 'draft',
        curator_note: seed.curatorNote,
        made_to_order: made,
        lead_time_days: made ? 10 : null,
        returnable: !made,
        search_text: searchText({
          name: seed.name,
          brand: seed.brand,
          skus: seed.variants.map((variant) => variant.sku),
        }),
        created_at: CREATED_AT,
        updated_at: CREATED_AT,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    const productId = product.id;

    const facets = Object.entries(seed.facets).flatMap(([key, values]) =>
      values.map((value) => ({
        product_id: productId,
        facet_key: key,
        value_key: value,
      })),
    );
    if (facets.length > 0)
      await db.insertInto('product_facets').values(facets).execute();

    if (seed.label) {
      await db
        .insertInto('label_details')
        .values({
          product_id: productId,
          classification: seed.label.classification,
          composition: seed.label.composition,
        })
        .execute();
    }
    if (seed.personalization) {
      await db
        .insertInto('personalization_fields')
        .values({
          product_id: productId,
          label: seed.personalization.label,
          max_length: seed.personalization.maxLength,
          required: true,
          position: 1,
        })
        .execute();
    }

    const options: { id: string; values: Map<string, string> }[] = [];
    for (const [index, name] of seed.options.entries()) {
      const option = await db
        .insertInto('product_options')
        .values({ product_id: productId, name, position: index + 1 })
        .returning('id')
        .executeTakeFirstOrThrow();
      options.push({ id: option.id, values: new Map() });
    }

    for (const [position, variant] of seed.variants.entries()) {
      const row = await db
        .insertInto('product_variants')
        .values({
          product_id: productId,
          sku: variant.sku,
          price_cents: variant.priceCents,
          net_content: variant.netContent?.[0] ?? null,
          net_content_unit: variant.netContent?.[1] ?? null,
          dog_weight_min_kg: variant.dogWeight?.[0] ?? null,
          dog_weight_max_kg: variant.dogWeight?.[1] ?? null,
          shipping_weight_g: 300,
          box_length_mm: 200,
          box_width_mm: 150,
          box_height_mm: 80,
          position: position + 1,
          created_at: CREATED_AT,
          updated_at: CREATED_AT,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      variantIds.set(variant.sku, row.id);
      for (const [index, value] of variant.values.entries()) {
        const option = options[index];
        if (!option)
          throw new Error(`${variant.sku} has an extra option value.`);
        let valueId = option.values.get(value);
        if (!valueId) {
          const inserted = await db
            .insertInto('product_option_values')
            .values({
              option_id: option.id,
              product_id: productId,
              value,
              position: option.values.size + 1,
            })
            .returning('id')
            .executeTakeFirstOrThrow();
          valueId = inserted.id;
          option.values.set(value, valueId);
        }
        await db
          .insertInto('variant_option_values')
          .values({
            variant_id: row.id,
            option_id: option.id,
            option_value_id: valueId,
            product_id: productId,
          })
          .execute();
      }
      if (variant.fit) {
        await db
          .insertInto('variant_fit')
          .values({
            variant_id: row.id,
            neck_min_cm: variant.fit.neck[0],
            neck_max_cm: variant.fit.neck[1],
            chest_min_cm: variant.fit.chest[0],
            chest_max_cm: variant.fit.chest[1],
          })
          .execute();
      }
    }

    if (seed.components) {
      await db
        .insertInto('kit_components')
        .values(
          seed.components.map(([sku, quantity]) => ({
            kit_product_id: productId,
            variant_id: variantIds.get(sku) as string,
            quantity,
          })),
        )
        .execute();
    }
  }
}
