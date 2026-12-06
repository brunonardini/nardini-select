import type { KeyboardEvent } from 'react';

const FOCUSABLE =
  'input:not([type="hidden"]), select, textarea, button, [tabindex]';

/** Inputs whose Enter keeps its native meaning. */
const NATIVE = new Set([
  'checkbox',
  'radio',
  'submit',
  'button',
  'reset',
  'file',
]);

/**
 * Form `onKeyDown` handler: Enter in a text input moves focus to the next
 * field, as Tab does, instead of submitting. Enter on a button (the save
 * button included) and in a text area keeps its usual behavior.
 */
export function enterToNextField(event: KeyboardEvent<HTMLFormElement>) {
  const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
  if (key !== 'Enter' || shiftKey || altKey || ctrlKey || metaKey) return;
  if (event.nativeEvent.isComposing) return;
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || NATIVE.has(target.type)) return;
  event.preventDefault();
  const fields = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE),
  ).filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(':disabled') &&
      !element.closest('[hidden], [inert]'),
  );
  fields[fields.indexOf(target) + 1]?.focus();
}
