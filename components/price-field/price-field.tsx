'use client';

import { Field } from '@base-ui/react/field';
import { NumberField } from '@base-ui/react/number-field';
import { useState } from 'react';

import { FieldMessages } from '@/components/text-field/field-messages';

/** Largest price by default: R$ 100.000,00. */
const MAX_CENTS = 10_000_000;

type Props = {
  label: string;
  /** The form receives the price in centavos under this name. */
  name: string;
  /** Controlled price in centavos. Use `defaultValue` for an uncontrolled field. */
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (cents: number | null) => void;
  id?: string;
  description?: string;
  disabled?: boolean;
  /** Why the field is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
  error?: string;
  required?: boolean;
  /** Lowest amount in centavos. Pass 0 for a cost or a discount. */
  minCents?: number;
  /** Highest amount in centavos. */
  maxCents?: number;
};

function toCents(reais: number | null): number | null {
  if (reais === null || Number.isNaN(reais)) return null;
  return Math.round(reais * 100);
}

function toReais(cents: number | null | undefined): number | null {
  return cents === null || cents === undefined ? null : cents / 100;
}

/**
 * Price in reais, typed and shown in pt-BR (R$ 1.234,56). The form
 * receives whole centavos, so no decimal ever leaves the browser.
 */
export function PriceField({
  label,
  name,
  value,
  defaultValue = null,
  onValueChange,
  id,
  description,
  disabled = false,
  disabledReason,
  error,
  required = false,
  minCents = 1,
  maxCents = MAX_CENTS,
}: Props) {
  const [own, setOwn] = useState<number | null>(defaultValue);
  const cents = value === undefined ? own : value;

  return (
    <Field.Root
      className="text-field"
      invalid={Boolean(error)}
      disabled={disabled}
    >
      <Field.Label className="text-field-label">{label}</Field.Label>
      <NumberField.Root
        id={id}
        className="price-field"
        locale="pt-BR"
        format={{ style: 'currency', currency: 'BRL' }}
        min={minCents / 100}
        max={maxCents / 100}
        step={0.01}
        smallStep={0.01}
        largeStep={1}
        required={required}
        disabled={disabled}
        value={toReais(cents)}
        onValueChange={(next) => {
          const parsed = toCents(next);
          if (value === undefined) setOwn(parsed);
          onValueChange?.(parsed);
        }}
      >
        <NumberField.Input
          className="text-field-control price-field-input"
          inputMode="decimal"
          aria-invalid={error ? true : undefined}
        />
      </NumberField.Root>
      <input type="hidden" name={name} value={cents ?? ''} />
      <FieldMessages
        description={description}
        disabledReason={disabled ? disabledReason : undefined}
        error={error}
      />
    </Field.Root>
  );
}
