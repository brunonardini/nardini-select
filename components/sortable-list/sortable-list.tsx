'use client';

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';

import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';

import styles from './sortable-list.module.css';

type Item = { id: string };

const INSTRUCTIONS =
  'Para reordenar, pressione Espaço ou Enter para pegar o item, use as setas para mover e Espaço ou Enter para soltar. Esc cancela.';

/** The pointer decides the target; the keyboard has no pointer and falls back. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : closestCenter(args);
};

const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** Screen-reader copy for one group. An unknown id has no name. */
export function sortableAnnouncements<T extends Item>(
  items: readonly T[],
  itemName: (item: T) => string,
): Announcements {
  const ids = items.map((item) => item.id);
  const total = items.length;
  const position = (key: UniqueIdentifier) => ids.indexOf(String(key)) + 1;
  const name = (key: UniqueIdentifier) => {
    const item = items.find((entry) => entry.id === String(key));
    return item ? itemName(item) : '';
  };
  return {
    onDragStart: ({ active }) =>
      `${name(active.id)} pega. Posição ${position(active.id)} de ${total}.`,
    onDragOver: ({ over }) =>
      over ? `Posição ${position(over.id)} de ${total}.` : 'Fora da lista.',
    onDragEnd: ({ active, over }) =>
      over
        ? `${name(active.id)} solta na posição ${position(over.id)} de ${total}.`
        : `${name(active.id)} solta fora da lista. Nada mudou.`,
    onDragCancel: ({ active }) =>
      `Movimento cancelado. ${name(active.id)} voltou para a posição ${position(active.id)}.`,
  };
}

/**
 * One ordered group of siblings. Rows move by a drag handle (pointer,
 * touch or keyboard) and never leave the group. `onMove` receives the
 * zero-based position after the move; without it the list is read-only.
 * An item may render another SortableList inside it for its children.
 */
export function SortableList<T extends Item>({
  id,
  label,
  items,
  itemName,
  renderItem,
  onMove,
  busy = false,
  className,
}: {
  /** Stable id so server and client markup match. */
  id: string;
  label: string;
  items: readonly T[];
  itemName: (item: T) => string;
  renderItem: (item: T, handle: ReactNode) => ReactNode;
  onMove?: (id: string, position: number) => void;
  busy?: boolean;
  className?: string;
}) {
  const [announcer, setAnnouncer] = useState<HTMLDivElement | null>(null);
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const moved = useRef<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const ids = items.map((item) => item.id);
  const announcements = sortableAnnouncements(items, itemName);

  // Reordering moves DOM nodes, which can drop focus; give it back.
  useLayoutEffect(() => {
    const key = moved.current;
    if (!key) return;
    moved.current = null;
    const handle = handles.current.get(key);
    if (handle && document.activeElement !== handle) handle.focus();
  }, [items]);

  function end({ active, over }: DragEndEvent) {
    if (!onMove || !over || active.id === over.id) return;
    moved.current = String(active.id);
    onMove(String(active.id), ids.indexOf(String(over.id)));
  }

  return (
    <div className={className}>
      <div ref={setAnnouncer} />
      <DndContext
        id={id}
        sensors={sensors}
        collisionDetection={collision}
        modifiers={[vertical]}
        onDragEnd={end}
        accessibility={{
          container: announcer ?? undefined,
          announcements,
          screenReaderInstructions: { draggable: INSTRUCTIONS },
        }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className={styles.list} aria-label={label}>
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                name={itemName(item)}
                sortable={Boolean(onMove)}
                busy={busy}
                handles={handles}
                renderItem={renderItem}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function Row<T extends Item>({
  item,
  name,
  sortable,
  busy,
  handles,
  renderItem,
}: {
  item: T;
  name: string;
  sortable: boolean;
  busy: boolean;
  handles: RefObject<Map<string, HTMLButtonElement>>;
  renderItem: (item: T, handle: ReactNode) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !sortable || busy,
    attributes: { roleDescription: 'item reordenável' },
    transition: { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  });
  const handle = sortable ? (
    <IconButton
      {...attributes}
      {...listeners}
      ref={(element: HTMLButtonElement | null) => {
        setActivatorNodeRef(element);
        if (element) handles.current.set(item.id, element);
        else handles.current.delete(item.id);
      }}
      variant="secondary"
      className={styles.handle}
      aria-label={`Reordenar ${name}`}
      aria-disabled={busy || undefined}
      icon={<Icon name="grip" />}
    />
  ) : null;
  return (
    <li
      ref={setNodeRef}
      className={styles.item}
      data-sortable-id={item.id}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {renderItem(item, handle)}
    </li>
  );
}
