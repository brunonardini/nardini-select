'use client';

import { Field } from '@base-ui/react/field';
import type { ComponentProps, ReactNode } from 'react';

import { FieldMessages } from './field-messages';

type Props = Omit<ComponentProps<'input'>, 'className'> & {
  label: string;
  error?: string;
  description?: string;
  /** Why the field is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
  /**
   * Unit of the value (“cm”), shown inside the input on the right. The
   * accessible name reads it after the label: “Largura (cm)”.
   */
  unit?: string;
  /** Decorative icon displayed inside the input on the left. */
  leadingIcon?: ReactNode;
  /**
   * An IconButton beside the input (remove the row, create a related
   * record). It stays aligned with the input whatever the messages below.
   */
  action?: ReactNode;
};

/**
 * Labeled text input that fills its container. The server owns the
 * validation message.
 */
export function TextField({
  label,
  error,
  description,
  disabledReason,
  unit,
  leadingIcon,
  action,
  disabled,
  ...props
}: Props) {
  return (
    <Field.Root
      className="text-field"
      invalid={Boolean(error)}
      disabled={disabled}
    >
      <Field.Label className="text-field-label">
        {label}
        {unit ? (
          <>
            {' '}
            <span className="sr-only">({unit})</span>
          </>
        ) : null}
      </Field.Label>
      <div className="text-field-row">
        <div className="text-field-input">
          {leadingIcon ? (
            <span className="text-field-leading-icon" aria-hidden="true">
              {leadingIcon}
            </span>
          ) : null}
          <Field.Control
            className="text-field-control"
            aria-invalid={error ? true : undefined}
            {...props}
          />
          {unit ? (
            <span className="text-field-unit" aria-hidden="true">
              {unit}
            </span>
          ) : null}
        </div>
        {action}
      </div>
      <FieldMessages
        description={description}
        disabledReason={disabled ? disabledReason : undefined}
        error={error}
      />
    </Field.Root>
  );
}
