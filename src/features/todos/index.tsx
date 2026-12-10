import { useRef, useState } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { CollapseToggle } from '../../canvas/CollapseToggle';
import { SideHandles } from '../../canvas/SideHandles';
import { useBoardStore } from '../../store/boardStore';
import { useIsOverflowing } from '../../ui/useIsOverflowing';
import type { Feature } from '../types';
import {
  addItem,
  countDone,
  readItems,
  removeItem,
  toggleItem,
  toMarkdown,
  updateItemText,
  type TodoItem,
} from './todoList';

type TodoNode = Node<{ title?: string; items?: unknown; text?: string; color?: string; collapsed?: boolean }, 'todo'>;

/**
 * Takes one undo step on the first change after a field gets focus, so typing a whole
 * item is one step. Checkpointing on focus instead would add an empty step every time
 * the focus moves to a new item, and Ctrl+Z would seem to do nothing.
 */
function useEditCheckpoint() {
  const checkpoint = useBoardStore((s) => s.checkpoint);
  const hasEdited = useRef(false);
  return {
    onFocus: () => (hasEdited.current = false),
    beforeEdit: () => {
      if (!hasEdited.current) checkpoint();
      hasEdited.current = true;
    },
  };
}

function TodoCard({ id, data, selected }: NodeProps<TodoNode>) {
  const updateCard = useBoardStore((s) => s.updateCard);
  const checkpoint = useBoardStore((s) => s.checkpoint);
  const fitGroups = useBoardStore((s) => s.fitGroups);
  const edit = useEditCheckpoint();
  const title = data.title ?? '';
  const items = readItems(data.items);
  const [listRef, isOverflowing] = useIsOverflowing<HTMLUListElement>(items.length);
  // The item whose input should take focus on its next render: a newly added item, or
  // the one above an item removed with Backspace.
  const [focusId, setFocusId] = useState<string | null>(null);

  // `text` is always written with the items so the file's Markdown never goes stale.
  function save(nextTitle: string, nextItems: TodoItem[]) {
    updateCard(id, { title: nextTitle, items: nextItems, text: toMarkdown(nextTitle, nextItems) });
  }

  function add(afterId?: string) {
    checkpoint();
    const item: TodoItem = { id: crypto.randomUUID(), text: '', isDone: false };
    save(title, addItem(items, item, afterId));
    setFocusId(item.id);
  }

  const done = countDone(items);

  return (
    <div className="card todo-card" style={data.color ? { borderColor: data.color } : undefined}>
      <NodeResizer isVisible={selected} minWidth={160} minHeight={80} onResizeStart={checkpoint} onResizeEnd={fitGroups} />
      <SideHandles />
      <div className="todo-header">
        <input
          className="todo-title nodrag"
          value={title}
          placeholder="Todo list"
          aria-label="Todo list title"
          onFocus={edit.onFocus}
          onChange={(e) => {
            edit.beforeEdit();
            save(e.target.value, items);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add(undefined);
          }}
        />
        {items.length > 0 ? (
          <span className={done === items.length ? 'todo-progress todo-progress--complete' : 'todo-progress'}>
            {done}/{items.length}
          </span>
        ) : null}
        <CollapseToggle id={id} isCollapsed={data.collapsed === true} />
      </div>
      <ul ref={listRef} className={isOverflowing ? 'todo-items nowheel' : 'todo-items'}>
        {items.map((item, index) => (
          <li key={item.id} className={item.isDone ? 'todo-item todo-item--done' : 'todo-item'}>
            <input
              type="checkbox"
              className="todo-check nodrag"
              checked={item.isDone}
              aria-label={item.text ? `Done: ${item.text}` : 'Done'}
              onChange={() => {
                checkpoint();
                save(title, toggleItem(items, item.id));
              }}
            />
            <input
              className="todo-text nodrag"
              value={item.text}
              placeholder="To do"
              aria-label="Item"
              autoFocus={item.id === focusId}
              onFocus={edit.onFocus}
              onChange={(e) => {
                edit.beforeEdit();
                save(title, updateItemText(items, item.id, e.target.value));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add(item.id);
                } else if (e.key === 'Backspace' && item.text === '') {
                  // Lets the user undo an Enter pressed by mistake without the mouse.
                  e.preventDefault();
                  checkpoint();
                  save(title, removeItem(items, item.id));
                  setFocusId(items[index - 1]?.id ?? null);
                }
              }}
            />
            <button
              type="button"
              className="todo-remove nodrag"
              title="Remove item"
              aria-label="Remove item"
              onClick={() => {
                checkpoint();
                save(title, removeItem(items, item.id));
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="todo-add nodrag" onClick={() => add(undefined)}>
        + Add item
      </button>
    </div>
  );
}

export const todos: Feature = {
  id: 'todos',
  nodeTypes: { todo: TodoCard },
  commands: [
    {
      id: 'todos.create',
      label: 'New todo list',
      shortcut: 'T',
      run: (ctx) =>
        ctx.addCard({
          type: 'todo',
          position: ctx.cursorPosition(),
          width: 280,
          height: 200,
          data: { title: '', items: [], text: '' },
        }),
    },
  ],
};
