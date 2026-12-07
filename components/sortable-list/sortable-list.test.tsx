import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SortableList, sortableAnnouncements } from './sortable-list';

const items = [
  { id: 'a', name: 'Alimentação' },
  { id: 'b', name: 'Passeio' },
];

function renderList(props: {
  onMove?: (id: string, position: number) => void;
  busy?: boolean;
}) {
  return render(
    <main>
      <SortableList
        id="test"
        label="Categorias principais"
        items={items}
        itemName={(item) => item.name}
        renderItem={(item, handle) => (
          <div>
            {handle}
            <span>{item.name}</span>
          </div>
        )}
        {...props}
      />
    </main>,
  );
}

const rect = (x: number, y: number, width: number, height: number) =>
  ({
    x,
    y,
    top: y,
    left: x,
    bottom: y + height,
    right: x + width,
    width,
    height,
    toJSON() {
      return {};
    },
  }) as DOMRect;

describe('SortableList', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('renders a named list with a handle per item and pt-BR instructions', () => {
    renderList({ onMove: vi.fn() });
    expect(
      screen.getByRole('list', { name: 'Categorias principais' }),
    ).toBeInTheDocument();
    const handle = screen.getByRole('button', { name: 'Reordenar Passeio' });
    expect(handle).toHaveAttribute('aria-roledescription', 'item reordenável');
    const description = document.getElementById(
      handle.getAttribute('aria-describedby') as string,
    );
    expect(description).toHaveTextContent(/Espaço ou Enter para pegar/);
    expect(screen.getByRole('main')).toContainElement(description);
  });

  it('has no handles without onMove', () => {
    renderList({});
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('keeps busy handles focusable and marked disabled', () => {
    renderList({ onMove: vi.fn(), busy: true });
    const handle = screen.getByRole('button', {
      name: 'Reordenar Alimentação',
    });
    expect(handle).toHaveAttribute('aria-disabled', 'true');
    expect(handle).not.toBeDisabled();
  });

  const press = (element: HTMLElement, code: string, key = code) =>
    act(async () => {
      fireEvent.keyDown(element, { code, key });
      // The keyboard sensor starts listening on the next task.
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

  it('announces a cancel and saves nothing', async () => {
    const onMove = vi.fn();
    renderList({ onMove });
    const handle = screen.getByRole('button', { name: 'Reordenar Passeio' });
    handle.focus();
    await press(handle, 'Space', ' ');
    expect(handle).toHaveAttribute('aria-pressed', 'true');
    await press(handle, 'Escape');
    expect(
      await screen.findByText(
        'Movimento cancelado. Passeio voltou para a posição 2.',
      ),
    ).toBeInTheDocument();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('sends nothing for a drop in place', async () => {
    const onMove = vi.fn();
    renderList({ onMove });
    const handle = screen.getByRole('button', {
      name: 'Reordenar Alimentação',
    });
    handle.focus();
    await press(handle, 'Space', ' ');
    await press(handle, 'Space', ' ');
    expect(
      await screen.findByText('Alimentação solta na posição 1 de 2.'),
    ).toBeInTheDocument();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('reports the new position and keeps focus on the moved handle', async () => {
    function Harness() {
      const [list, setList] = useState(items);
      return (
        <SortableList
          id="harness"
          label="Categorias principais"
          items={list}
          itemName={(item) => item.name}
          renderItem={(item, handle) => <div>{handle}</div>}
          onMove={(id, position) => {
            onMove(id, position);
            setList((current) => {
              const rest = current.filter((item) => item.id !== id);
              rest.splice(
                position,
                0,
                current.find((item) => item.id === id)!,
              );
              return rest;
            });
          }}
        />
      );
    }
    const onMove = vi.fn();
    render(<Harness />);
    const handle = screen.getByRole('button', { name: 'Reordenar Passeio' });
    handle.focus();
    await press(handle, 'Space', ' ');
    await press(handle, 'ArrowUp');
    await press(handle, 'Space', ' ');
    expect(onMove).toHaveBeenCalledWith('b', 0);
    expect(screen.getAllByRole('button')[0]).toBe(handle);
    expect(handle).toHaveFocus();
  });

  it('moves with the pointer when it is inside a row', async () => {
    const boxes = new Map([
      ['a', rect(0, 0, 200, 40)],
      ['b', rect(0, 40, 200, 40)],
    ]);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const id = this.getAttribute('data-sortable-id');
        return (id && boxes.get(id)) || rect(0, 0, 0, 0);
      },
    );
    const onMove = vi.fn();
    renderList({ onMove });
    const handle = screen.getByRole('button', {
      name: 'Reordenar Alimentação',
    });
    const pointer = {
      button: 0,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'mouse',
    };
    fireEvent.pointerDown(handle, { ...pointer, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(document, { ...pointer, clientX: 20, clientY: 20 });
    fireEvent.pointerMove(document, { ...pointer, clientX: 20, clientY: 60 });
    fireEvent.pointerUp(document, { ...pointer, clientX: 20, clientY: 60 });
    expect(onMove).toHaveBeenCalledWith('a', 1);
    expect(
      await screen.findByText('Alimentação solta na posição 2 de 2.'),
    ).toBeInTheDocument();
  });

  it('describes a drag that leaves the list or loses its row', () => {
    const messages = sortableAnnouncements(items, (item) => item.name);
    const active = { id: 'b' } as never;
    expect(messages.onDragOver({ active, over: null })).toBe('Fora da lista.');
    expect(messages.onDragEnd({ active, over: null })).toBe(
      'Passeio solta fora da lista. Nada mudou.',
    );
    expect(messages.onDragStart({ active: { id: 'missing' } as never })).toBe(
      ' pega. Posição 0 de 2.',
    );
    expect(
      messages.onDragCancel({
        active: { id: 'missing' } as never,
        over: null,
      }),
    ).toBe('Movimento cancelado.  voltou para a posição 0.');
  });

  it('gives focus back when the move blurs the handle', async () => {
    function Harness() {
      const [list, setList] = useState(items);
      return (
        <SortableList
          id="focus"
          label="Categorias principais"
          items={list}
          itemName={(item) => item.name}
          renderItem={(item, handle) => <div>{handle}</div>}
          onMove={(id, position) => {
            (document.activeElement as HTMLElement | null)?.blur();
            setList((current) => {
              const next = current.filter((item) => item.id !== id);
              const moved = current.find((item) => item.id === id);
              if (!moved) return current;
              next.splice(position, 0, moved);
              return next;
            });
          }}
        />
      );
    }
    render(<Harness />);
    const handle = screen.getByRole('button', { name: 'Reordenar Passeio' });
    const focus = vi.spyOn(handle, 'focus');
    handle.focus();
    await press(handle, 'Space', ' ');
    await press(handle, 'ArrowUp');
    await press(handle, 'Space', ' ');
    expect(focus).toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Reordenar Passeio' }),
    ).toHaveFocus();
  });
});
