/**
 * Keeps what can be part of a pt-BR number with at most `decimals`
 * places. A typed point becomes the decimal comma; with a comma present,
 * points are thousands separators and are dropped. The server still
 * checks the range.
 */
export function maskDecimal(raw: string, decimals: number): string {
  let text = raw.replace(/[^\d.,]/g, '');
  if (decimals > 0 && !text.includes(',')) text = text.replace('.', ',');
  const [whole = '', ...rest] = text.replace(/\./g, '').split(',');
  if (decimals === 0 || rest.length === 0) return whole;
  return `${whole || '0'},${rest.join('').slice(0, decimals)}`;
}
