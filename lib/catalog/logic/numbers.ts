/**
 * Reads a number typed in pt-BR (“4,5” or “4.5”). Returns null for an
 * empty field and undefined for anything that is not a plain number with
 * at most `decimals` places.
 */
export function parseDecimal(
  raw: string,
  decimals: number,
): number | null | undefined {
  const text = raw.trim().replace(',', '.');
  if (!text) return null;
  const pattern =
    decimals > 0 ? new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`) : /^\d+$/;
  if (!pattern.test(text)) return undefined;
  return Number(text);
}

/** pt-BR text for a stored number, or an empty field. */
export function decimalText(value: number | string | null): string {
  if (value === null || value === '') return '';
  return String(Number(value)).replace('.', ',');
}

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatPrice(cents: number): string {
  return brl.format(cents / 100);
}

/** “R$ 10,00”, “R$ 10,00 a R$ 20,00”, or “Sem preço”. */
export function priceRange(min: number | null, max: number | null): string {
  if (min === null || max === null) return 'Sem preço';
  if (min === max) return formatPrice(min);
  return `${formatPrice(min)} a ${formatPrice(max)}`;
}

export function variantCountText(count: number): string {
  if (count === 0) return 'Nenhuma variante';
  return count === 1 ? '1 variante' : `${count} variantes`;
}
