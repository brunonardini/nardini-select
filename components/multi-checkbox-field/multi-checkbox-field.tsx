'use client';

import { Checkbox } from '@base-ui/react/checkbox';
import { CheckboxGroup } from '@base-ui/react/checkbox-group';
import { Field } from '@base-ui/react/field';
import { Fieldset } from '@base-ui/react/fieldset';

import { CheckboxIndicator } from '@/components/checkbox/checkbox';
import { FieldMessages } from '@/components/text-field/field-messages';

type MultiCheckboxOption = {
  value: string;
  label: string;
  description?: string;
};

type Props = {
  legend: string;
  /** Each ticked option is submitted under this name. */
  name: string;
  options: readonly MultiCheckboxOption[];
  /** Controlled selection. Use `defaultValue` for an uncontrolled group. */
  value?: readonly string[];
  defaultValue?: readonly string[];
  onValueChange?: (value: string[]) => void;
  description?: string;
  disabled?: boolean;
  /** Why the group is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
  error?: string;
};

/**
 * A labeled group of checkboxes that submits every ticked value under one
 * name. The legend names the group; each option has its own label and,
 * optionally, a description.
 */
export function MultiCheckboxField({
  legend,
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  description,
  disabled = false,
  disabledReason,
  error,
}: Props) {
  return (
    <Field.Root
      className="text-field multi-checkbox-field"
      invalid={Boolean(error)}
      disabled={disabled}
    >
      <Fieldset.Root
        className="multi-checkbox-group"
        render={
          <CheckboxGroup
            value={value ? [...value] : undefined}
            defaultValue={defaultValue ? [...defaultValue] : undefined}
            onValueChange={onValueChange}
            disabled={disabled}
          />
        }
      >
        <Fieldset.Legend className="text-field-label">{legend}</Fieldset.Legend>
        {options.map((option) => (
          <Field.Item key={option.value} className="multi-checkbox-item">
            <Checkbox.Root
              name={name}
              value={option.value}
              className="checkbox-control"
            >
              <CheckboxIndicator />
            </Checkbox.Root>
            <Field.Label className="multi-checkbox-label">
              {option.label}
            </Field.Label>
            {option.description ? (
              <Field.Description className="text-field-description multi-checkbox-description">
                {option.description}
              </Field.Description>
            ) : null}
          </Field.Item>
        ))}
      </Fieldset.Root>
      <FieldMessages
        description={description}
        disabledReason={disabled ? disabledReason : undefined}
        error={error}
      />
    </Field.Root>
  );
}
