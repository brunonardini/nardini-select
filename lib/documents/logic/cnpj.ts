/**
 * The stored form of a CNPJ: uppercase, without the punctuation people
 * type. Other characters stay, so `isCnpj` refuses them.
 */
export function normalizeCnpj(value: string): string {
  return value.replace(/[\s./-]/g, '').toUpperCase();
}

/**
 * A character is worth its ASCII code minus 48: digits keep their value
 * and letters start at 17. Digits-only numbers give the same result as
 * before letters existed.
 */
function cnpjDigit(characters: string): number {
  // Weights run from 2 to 9, right to left, and start over.
  const sum = [...characters]
    .reverse()
    .reduce(
      (total, character, index) =>
        total + (character.charCodeAt(0) - 48) * (2 + (index % 8)),
      0,
    );
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/**
 * A normalized CNPJ: twelve letters or digits, then two check digits that
 * match. Receita Federal issues numbers with letters since July 2026. One
 * digit repeated fourteen times passes the sum but is never issued.
 */
export function isCnpj(value: string): boolean {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(value) || /^(\d)\1{13}$/.test(value)) {
    return false;
  }
  const base = value.slice(0, 12);
  const first = cnpjDigit(base);
  return value.endsWith(`${first}${cnpjDigit(`${base}${first}`)}`);
}

/** “12.345.678/0001-95” for display, from a normalized CNPJ. */
export function formatCnpj(value: string): string {
  return value.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5');
}
