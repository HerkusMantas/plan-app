import { describe, expect, it } from 'vitest';
import type { Node } from '@xyflow/react';
import { fromJsonCanvas, toJsonCanvas } from '../src/format/jsonCanvas';
import {
  addItem,
  countDone,
  readItems,
  removeItem,
  toggleItem,
  toMarkdown,
  updateItemText,
  type TodoItem,
} from '../src/features/todos/todoList';

const items: TodoItem[] = [
  { id: 'a', text: 'Write tests', isDone: true },
  { id: 'b', text: 'Write code', isDone: false },
];

describe('todo list', () => {
  it('adds an item after a given item, or at the end', () => {
    const atEnd = addItem(items, { id: 'c', text: '', isDone: false });
    expect(atEnd.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    const afterFirst = addItem(items, { id: 'c', text: '', isDone: false }, 'a');
    expect(afterFirst.map((i) => i.id)).toEqual(['a', 'c', 'b']);
  });

  it('toggles, edits and removes one item without touching the others', () => {
    expect(toggleItem(items, 'b').map((i) => i.isDone)).toEqual([true, true]);
    expect(updateItemText(items, 'a', 'Tests').map((i) => i.text)).toEqual(['Tests', 'Write code']);
    expect(removeItem(items, 'a').map((i) => i.id)).toEqual(['b']);
    // Inputs are never mutated: the undo history keeps references to them.
    expect(items[1]?.isDone).toBe(false);
  });

  it('counts finished items', () => {
    expect(countDone(items)).toBe(1);
    expect(countDone([])).toBe(0);
  });

  it('renders a Markdown task list for apps that only read the card text', () => {
    expect(toMarkdown('Release', items)).toBe('## Release\n\n- [x] Write tests\n- [ ] Write code');
    expect(toMarkdown('', items)).toBe('- [x] Write tests\n- [ ] Write code');
    expect(toMarkdown('Empty', [])).toBe('## Empty');
  });

  it('keeps line breaks in item text from breaking the Markdown list', () => {
    expect(toMarkdown('', [{ id: 'a', text: 'one\ntwo', isDone: false }])).toBe('- [ ] one two');
  });

  it('reads items from a hand-edited file, skipping broken ones', () => {
    expect(readItems(undefined)).toEqual([]);
    expect(readItems('nope')).toEqual([]);
    expect(readItems([items[0], { id: 'x' }, null, { id: 'y', text: 'ok', isDone: 'yes' }])).toEqual([
      items[0],
      { id: 'y', text: 'ok', isDone: false },
    ]);
  });

  it('survives a round trip through a .canvas file', () => {
    const node: Node = {
      id: 't',
      type: 'todo',
      position: { x: 0, y: 0 },
      width: 280,
      height: 200,
      data: { title: 'Release', items, text: toMarkdown('Release', items) },
    };
    const doc = toJsonCanvas([node], []);
    expect(doc.nodes?.[0]).toMatchObject({ type: 'text', text: '## Release\n\n- [x] Write tests\n- [ ] Write code' });
    expect(fromJsonCanvas(doc).nodes[0]).toMatchObject({ type: 'todo', data: { title: 'Release', items } });
  });
});
