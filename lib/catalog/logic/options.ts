import { fold, tidy } from './text';
import { hasLabel, type ProductType } from './types';

const OPTION_NAME_MAX = 40;
export const OPTION_VALUE_MAX = 60;

/** Food and well-being vary only by size and package. */
const LABEL_OPTIONS = ['Tamanho', 'Embalagem'];

export function maxOptions(type: ProductType): number {
  return hasLabel(type) ? 2 : 3;
}

/** A “Tamanho” option means each variant fits a dog weight range. */
export function isSizeOption(name: string): boolean {
  return fold(tidy(name)) === 'tamanho';
}

export type OptionInput = { id: string | null; name: string };

/**
 * Checks the option names for a type. `inUse` holds ids of options that
 * variants already use: those cannot be removed.
 */
export function checkOptions(
  type: ProductType,
  previous: readonly { id: string; name: string }[],
  submitted: readonly OptionInput[],
  inUse: ReadonlySet<string>,
):
  | { ok: true; options: OptionInput[] }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const options = submitted.map((option) => ({
    id: option.id,
    name: tidy(option.name),
  }));
  const limit = maxOptions(type);
  if (options.length > limit) {
    errors.options = `Use até ${limit} opções para este tipo.`;
  }
  const seen = new Set<string>();
  options.forEach((option, index) => {
    const key = `options.${index}`;
    const folded = fold(option.name);
    if (!option.name || option.name.length > OPTION_NAME_MAX) {
      errors[key] = `Informe um nome de até ${OPTION_NAME_MAX} caracteres.`;
    } else if (seen.has(folded)) {
      errors[key] = 'Esta opção já existe.';
    } else if (hasLabel(type) && folded === 'sabor') {
      errors[key] =
        'Cada sabor é outro produto, porque o rótulo muda. Use Tamanho ou Embalagem.';
    } else if (
      hasLabel(type) &&
      !LABEL_OPTIONS.some((name) => fold(name) === folded)
    ) {
      errors[key] = 'Neste tipo, as opções são só Tamanho e Embalagem.';
    } else if (option.id && !previous.some((item) => item.id === option.id)) {
      errors[key] = 'Opção não encontrada. Recarregue a página.';
    }
    seen.add(folded);
  });
  for (const option of previous) {
    const kept = options.some((item) => item.id === option.id);
    if (!kept && inUse.has(option.id)) {
      errors.options = `A opção ${option.name} está em uso pelas variantes. Exclua ou altere as variantes antes.`;
    }
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, options };
}
