import { AppLink } from '@/components/app-link/app-link';
import { Icon } from '@/components/icon/icon';

type ChecklistItem = {
  key: string;
  label: string;
  /** Where the missing data is entered, usually `#field-id`. */
  href: string;
};

type Props = {
  title: string;
  items: readonly ChecklistItem[];
  /** Shown when nothing is pending. */
  doneText: string;
  description?: string;
};

/**
 * Pending items before an action is allowed, each a link to the field
 * that resolves it. An empty list says so in words.
 */
export function ChecklistPanel({ title, items, doneText, description }: Props) {
  const pending = items.length > 0;
  return (
    <section
      className="checklist-panel"
      data-pending={pending ? '' : undefined}
      aria-label={title}
    >
      <h2 className="checklist-panel-title">
        <Icon name={pending ? 'warning' : 'check'} />
        {title}
      </h2>
      {description ? (
        <p className="checklist-panel-description">{description}</p>
      ) : null}
      {pending ? (
        <ul className="checklist-panel-list">
          {items.map((item) => (
            <li key={item.key}>
              <AppLink href={item.href}>{item.label}</AppLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="checklist-panel-done">{doneText}</p>
      )}
    </section>
  );
}
