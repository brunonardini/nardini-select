'use client';

import type { ChangeEvent } from 'react';

import { TextField } from '@/components/text-field/text-field';

import { maskDecimal } from './mask';

type Props = {
  label: string;
  /** Shown inside the field and read after the label. */
  unit?: string;
  /** Text in pt-BR, such as “4,5”. Empty when there is no value. */
  value: string;
  onValueChange: (value: string) => void;
  /** Decimal places the field accepts. */
  decimals?: number;
  id?: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  /** Why the field is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
};

/**
 * Measure typed in pt-BR with a fixed unit, such as 4,5 kg. It accepts
 * only digits and, with `decimals`, one comma. The value leaves without
 * the unit. Use `PriceField` for money.
 */
export function MeasureField({
  value,
  onValueChange,
  decimals = 0,
  ...props
}: Props) {
  function change(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const raw = input.value;
    const masked = maskDecimal(raw, decimals);
    if (masked !== raw) {
      // Written here so the caret stays where the person is typing.
      // A text input always has a selection.
      const before = raw.slice(0, input.selectionStart!);
      const caret = maskDecimal(before, decimals).length;
      input.value = masked;
      input.setSelectionRange(caret, caret);
    }
    onValueChange(masked);
  }

  return (
    <TextField
      {...props}
      value={value}
      onChange={change}
      onBlur={() => {
        if (value.endsWith(',')) onValueChange(value.slice(0, -1));
      }}
      inputMode={decimals > 0 ? 'decimal' : 'numeric'}
      autoComplete="off"
    />
  );
}
