/** GTIN-8, 12, 13 or 14 with a valid check digit. */
export function isGtin(value: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop() as number;
  const sum = digits
    .reverse()
    .reduce(
      (total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1),
      0,
    );
  return (10 - (sum % 10)) % 10 === check;
}

/** Digits only, so a code typed with spaces or hyphens still matches. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** SKUs are stored in uppercase. */
export function normalizeSku(value: string): string {
  return value.trim().toUpperCase();
}

export function isSku(value: string): boolean {
  return /^[A-Z0-9][A-Z0-9._-]{0,39}$/.test(value);
}
