import 'server-only';

/** What every purchasing action returns to its form. */
export type PurchasingResult<T = object> =
  ({ ok: true } & T) | { ok: false; errors: Record<string, string> };

export function refusal(
  key: string,
  message: string,
): { ok: false; errors: Record<string, string> } {
  return { ok: false, errors: { [key]: message } };
}
