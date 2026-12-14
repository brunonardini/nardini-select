'use client';

import { useState, type ReactNode } from 'react';

import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';
import { SelectField } from '@/components/select/select';

export type RecordChoiceProps = {
  id: string;
  name: string;
  defaultValue: string;
  onValueChange?: (value: string) => void;
  error?: string;
  disabled?: boolean;
  disabledReason?: string;
  /** Shows the button that creates a new record in a dialog. */
  canCreate: boolean;
};

/**
 * A select with a button that creates a record in place. The new record
 * joins the options and becomes the choice.
 */
export function RecordChoice<T extends { id: string; name: string }>({
  label,
  createLabel,
  options,
  optionLabel,
  dialog,
  ...props
}: RecordChoiceProps & {
  label: string;
  createLabel: string;
  options: T[];
  optionLabel: (option: T) => string;
  dialog: (close: () => void, saved: (option: T) => void) => ReactNode;
}) {
  const [list, setList] = useState(options);
  const [value, setValue] = useState(props.defaultValue);
  const [key, setKey] = useState(0);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <SelectField
        key={key}
        id={props.id}
        label={label}
        name={props.name}
        defaultValue={value}
        options={list.map((option) => ({
          value: option.id,
          label: optionLabel(option),
        }))}
        onValueChange={(next) => {
          setValue(next);
          props.onValueChange?.(next);
        }}
        error={props.error}
        disabled={props.disabled}
        disabledReason={props.disabledReason}
        action={
          props.canCreate ? (
            <IconButton
              aria-label={createLabel}
              title={createLabel}
              icon={<Icon name="plus" />}
              onClick={() => setCreating(true)}
            />
          ) : undefined
        }
      />
      {creating
        ? dialog(
            () => setCreating(false),
            (option) => {
              setCreating(false);
              setList((current) => [...current, option]);
              setValue(option.id);
              setKey((current) => current + 1);
              props.onValueChange?.(option.id);
            },
          )
        : null}
    </>
  );
}
