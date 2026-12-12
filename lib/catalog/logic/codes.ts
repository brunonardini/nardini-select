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

/** Digits only, so “12.345.678/0001-95” and “12345678000195” match. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

function cnpjDigit(digits: readonly number[]): number {
  const weights =
    digits.length === 12
      ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = digits.reduce(
    (total, digit, index) => total + digit * weights[index]!,
    0,
  );
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** Fourteen digits with both check digits right, and not all equal. */
export function isCnpj(value: string): boolean {
  if (!/^\d{14}$/.test(value) || /^(\d)\1{13}$/.test(value)) return false;
  const digits = [...value].map(Number);
  const first = cnpjDigit(digits.slice(0, 12));
  const second = cnpjDigit([...digits.slice(0, 12), first]);
  return digits[12] === first && digits[13] === second;
}

/** “12.345.678/0001-95” for display. */
export function formatCnpj(digits: string): string {
  return digits.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    '$1.$2.$3/$4-$5',
  );
}

/** SKUs are stored in uppercase. */
export function normalizeSku(value: string): string {
  return value.trim().toUpperCase();
}

export function isSku(value: string): boolean {
  return /^[A-Z0-9][A-Z0-9._-]{0,39}$/.test(value);
}
