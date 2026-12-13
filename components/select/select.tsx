'use client';

import { Field } from '@base-ui/react/field';
import type { ReactNode } from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';

import { Icon } from '@/components/icon/icon';
import { FieldMessages } from '@/components/text-field/field-messages';

type Option = { value: string; label: string };

/** Publishes a chosen value. Base UI sends null when the selection is cleared. */
export function publishSelectedValue(
  value: unknown,
  onValueChange?: (value: string) => void,
) {
  if (typeof value === 'string') onValueChange?.(value);
}

type Props = {
  label: string;
  name: string;
  defaultValue: string;
  options: Option[];
  placeholder?: string;
  /** Lets the summary of form errors link to the trigger. */
  id?: string;
  error?: string;
  /** Text, or paragraphs and lists for longer help. */
  description?: ReactNode;
  disabled?: boolean;
  /** Why the field is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
  /** Called with the chosen value, for choices that apply at once. */
  onValueChange?: (value: string) => void;
  /**
   * An IconButton beside the trigger (for example, create a related
   * record). It stays aligned with the trigger whatever the messages below.
   */
  action?: ReactNode;
};

/** Single-choice field that submits its value with the surrounding form. */
export function SelectField({
  label,
  name,
  defaultValue,
  options,
  placeholder = 'Selecione',
  id,
  error,
  description,
  disabled = false,
  disabledReason,
  onValueChange,
  action,
}: Props) {
  return (
    <Field.Root
      className="text-field"
      invalid={Boolean(error)}
      disabled={disabled}
    >
      <BaseSelect.Root
        name={name}
        defaultValue={defaultValue}
        items={options}
        disabled={disabled}
        onValueChange={(value) => {
          publishSelectedValue(value, onValueChange);
        }}
      >
        <BaseSelect.Label className="text-field-label">
          {label}
        </BaseSelect.Label>
        <div className="text-field-row">
          <BaseSelect.Trigger
            className="select-trigger"
            id={id}
            aria-invalid={error ? true : undefined}
          >
            <BaseSelect.Value placeholder={placeholder} />
            <Icon name="chevron" className="select-chevron" />
          </BaseSelect.Trigger>
          {action}
        </div>
        <BaseSelect.Portal>
          <BaseSelect.Positioner className="select-positioner" sideOffset={4}>
            <BaseSelect.Popup className="select-popup">
              <BaseSelect.List>
                {options.map((option) => (
                  <BaseSelect.Item
                    key={option.value}
                    value={option.value}
                    className="select-item"
                  >
                    <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
      <FieldMessages
        description={description}
        disabledReason={disabled ? disabledReason : undefined}
        error={error}
      />
    </Field.Root>
  );
}
