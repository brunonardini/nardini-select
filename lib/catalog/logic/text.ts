/** Lowercase text without accents, for case- and accent-insensitive matching. */
export function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR');
}

/** Trims and collapses inner whitespace. */
export function tidy(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

const SLUG_MAX = 80;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Product addresses the backoffice uses for its own pages. */
export const RESERVED_SLUGS: readonly string[] = [
  'novo',
  'categorias',
  'marcas',
  'imagens',
];

/** Lowercase, no accents, `[a-z0-9-]`, at most 80 characters. */
export function slugify(value: string, fallback = 'item'): string {
  const slug = fold(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '');
  return slug || fallback;
}

export function isSlug(value: string): boolean {
  return value.length <= SLUG_MAX && SLUG.test(value);
}

/**
 * The base slug, or the first free `-2`, `-3`… variant. The suffix fits
 * inside the length limit, and reserved words are never returned.
 */
export function uniqueSlug(
  base: string,
  taken: ReadonlySet<string>,
  reserved: readonly string[] = [],
): string {
  const free = (slug: string) => !taken.has(slug) && !reserved.includes(slug);
  if (free(base)) return base;
  for (let suffix = 2; ; suffix += 1) {
    const tail = `-${suffix}`;
    const head = base.slice(0, SLUG_MAX - tail.length).replace(/-+$/, '');
    const slug = `${head}${tail}`;
    if (free(slug)) return slug;
  }
}

/** Name, brand and SKUs, folded, so the listing search needs no extension. */
export function searchText(input: {
  name: string;
  brand: string;
  skus: readonly (string | null)[];
}): string {
  return fold(
    [input.name, input.brand, ...input.skus.filter(Boolean)].join(' '),
  ).replace(/\s+/g, ' ');
}
