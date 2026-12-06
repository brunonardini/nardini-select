'use client';

import { Field } from '@base-ui/react/field';
import type { ComponentProps } from 'react';

import { FieldMessages } from '@/components/text-field/field-messages';

type Props = Omit<ComponentProps<'textarea'>, 'className'> & {
  label: string;
  error?: string;
  description?: string;
  /** Why the field is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
};

/**
 * Labeled multi-line text. It starts at three lines, fills its container
 * and grows with the text.
 */
export function TextAreaField({
  label,
  error,
  description,
  disabledReason,
  disabled,
  rows = 3,
  ...props
}: Props) {
  return (
    <Field.Root
      className="text-field"
      invalid={Boolean(error)}
      disabled={disabled}
    >
      <Field.Label className="text-field-label">{label}</Field.Label>
      <Field.Control
        render={<textarea rows={rows} {...props} />}
        className="text-field-control text-area-control"
        aria-invalid={error ? true : undefined}
      />
      <FieldMessages
        description={description}
        disabledReason={disabled ? disabledReason : undefined}
        error={error}
      />
    </Field.Root>
  );
}
