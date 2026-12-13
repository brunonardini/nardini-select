'use client';

import { Combobox } from '@base-ui/react/combobox';
import { Field } from '@base-ui/react/field';
import type { KeyboardEvent } from 'react';

import { Icon } from '@/components/icon/icon';
import { FieldMessages } from '@/components/text-field/field-messages';

type Option = { value: string; label: string };

type Props = {
  label: string;
  /** The form receives the chosen option's value under this name. */
  name: string;
  /** Value of the option chosen at first. Empty when there is none. */
  defaultValue?: string;
  options: readonly Option[];
  placeholder?: string;
  /** Lets the summary of form errors link to the input. */
  id?: string;
  error?: string;
  description?: string;
  disabled?: boolean;
  /** Why the field is disabled. Shown only while `disabled` is set. */
  disabledReason?: string;
  /** Called with the chosen value, or an empty string when it is cleared. */
  onValueChange?: (value: string) => void;
};

/**
 * Enter on a highlighted option chooses it. The event stops here, so the
 * form's `enterToNextField` does not also leave the field.
 */
function keepEnterForOption(event: KeyboardEvent<HTMLInputElement>) {
  if (
    event.key === 'Enter' &&
    event.currentTarget.hasAttribute('aria-activedescendant')
  ) {
    event.stopPropagation();
  }
}

/**
 * Single choice from a long list, found by typing part of its label. Use
 * `SelectField` for a list short enough to read at once.
 */
export function ComboboxField({
  label,
  name,
  defaultValue = '',
  options,
  placeholder = 'Digite para buscar',
  id,
  error,
  description,
  disabled = false,
  disabledReason,
  onValueChange,
}: Props) {
  return (
    <Field.Root
      className="text-field"
      invalid={Boolean(error)}
      disabled={disabled}
    >
      <Combobox.Root<Option>
        name={name}
        items={options}
        defaultValue={
          options.find((option) => option.value === defaultValue) ?? null
        }
        isItemEqualToValue={(item, value) => item.value === value.value}
        onValueChange={(option) => onValueChange?.(option?.value ?? '')}
        disabled={disabled}
        autoHighlight
      >
        <Field.Label className="text-field-label">{label}</Field.Label>
        <Combobox.InputGroup className="text-field-input combobox-input">
          <Combobox.Input
            id={id}
            className="text-field-control"
            placeholder={placeholder}
            onKeyDown={keepEnterForOption}
          />
          <Combobox.Trigger
            className="combobox-trigger"
            aria-label="Mostrar opções"
            tabIndex={-1}
          >
            <Icon name="chevron" className="select-chevron" />
          </Combobox.Trigger>
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner className="select-positioner" sideOffset={8}>
            {/* The list opens outside <main>; the region keeps it in a landmark. */}
            <Combobox.Popup
              className="select-popup combobox-popup"
              role="region"
              aria-label={`Opções de ${label}`}
            >
              <Combobox.Empty>
                <p className="combobox-empty">Nenhum resultado encontrado</p>
              </Combobox.Empty>
              <Combobox.List>
                {(option: Option) => (
                  <Combobox.Item
                    key={option.value}
                    value={option}
                    className="select-item combobox-item"
                  >
                    {option.label}
                    <Combobox.ItemIndicator className="combobox-indicator">
                      <Icon name="check" className="select-chevron" />
                    </Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      <FieldMessages
        description={description}
        disabledReason={disabled ? disabledReason : undefined}
        error={error}
      />
    </Field.Root>
  );
}
