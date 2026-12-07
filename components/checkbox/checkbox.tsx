'use client';

import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { useId, type ComponentProps } from 'react';

type Props = {
  label: string;
  className?: string;
  /** Keeps the label as the accessible name without showing it. */
  labelHidden?: boolean;
} & Omit<ComponentProps<typeof BaseCheckbox.Root>, 'className' | 'id'>;

/**
 * The mark inside a checkbox, following Base UI's pattern: rendered only
 * while ticked (a check) or mixed (a bar). Pair it with a
 * `checkbox-control` root, which turns Café when filled.
 */
export function CheckboxIndicator() {
  return (
    <BaseCheckbox.Indicator className="checkbox-indicator">
      <svg
        className="checkbox-check"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path d="m2.5 8.5 4 4 7-9" />
      </svg>
      <svg
        className="checkbox-dash"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path d="M3.5 8h9" />
      </svg>
    </BaseCheckbox.Indicator>
  );
}

/** Brand checkbox. Base UI keeps the native input in the form. */
export function Checkbox({
  label,
  className,
  labelHidden = false,
  ...props
}: Props) {
  const id = useId();
  const classes = ['checkbox', className].filter(Boolean).join(' ');

  return (
    <label className={classes} htmlFor={id}>
      <BaseCheckbox.Root id={id} className="checkbox-control" {...props}>
        <CheckboxIndicator />
      </BaseCheckbox.Root>
      <span className={labelHidden ? 'sr-only' : undefined}>{label}</span>
    </label>
  );
}
