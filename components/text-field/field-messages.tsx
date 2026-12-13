'use client';

import { Field } from '@base-ui/react/field';
import type { ReactNode } from 'react';

import { Icon } from '@/components/icon/icon';

/**
 * Description, disabled reason and error lines shared by form fields.
 * Base UI links each line to the control through `aria-describedby`.
 * An error wins over a disabled reason. The lines share one wrapper, so a
 * form grid keeps them in one row.
 */
export function FieldMessages({
  description,
  disabledReason,
  error,
}: {
  /** Text, or paragraphs and lists for longer help. */
  description?: ReactNode;
  disabledReason?: string;
  error?: string;
}) {
  if (!description && !disabledReason && !error) return null;
  return (
    <div className="text-field-messages">
      {description ? (
        typeof description === 'string' ? (
          <Field.Description className="text-field-description">
            {description}
          </Field.Description>
        ) : (
          <Field.Description
            render={<div />}
            className="text-field-description text-field-description-rich"
          >
            {description}
          </Field.Description>
        )
      ) : null}
      {disabledReason && !error ? (
        <Field.Description className="text-field-description text-field-reason">
          <Icon name="lock" className="text-field-message-icon" />
          {disabledReason}
        </Field.Description>
      ) : null}
      {error ? (
        <Field.Error className="text-field-error" match>
          <Icon name="error" className="text-field-message-icon" />
          {error}
        </Field.Error>
      ) : null}
    </div>
  );
}
