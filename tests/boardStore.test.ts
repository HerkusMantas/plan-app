import { beforeEach, describe, expect, it } from 'vitest';
import { NodeChangeset, type Node } from '@xyflow/react';
import { useBoardStore } from '../src/store/boardStore';

const card = (id: string): Node => ({ id, type: 'text', position: { x: 0, y: 0 }, data: { text: id } });

describe('board store', () => {
  beforeEach(() => useBoardStore.getState().openBoard('test', [], []));

  it('undoes and redoes adding a node', () => {
    const s = useBoardStore.getState;
    s().addCard(card('a'));
    expect(s().nodes).toHaveLength(1);
    s().undo();
    expect(s().nodes).toHaveLength(0);
    s().redo();
    expect(s().nodes.map((n) => n.id)).toEqual(['a']);
  });

  it('does not count selection or measurement as an edit', () => {
    const s = useBoardStore.getState;
    s().addCard(card('a'));
    const rev = s().revision;
    s().onNodesChange(new NodeChangeset([{ type: 'select', id: 'a', selected: false }]));
    s().onNodesChange(new NodeChangeset([{ type: 'dimensions', id: 'a', dimensions: { width: 100, height: 50 } }]));
    expect(s().revision).toBe(rev);
    s().onNodesChange(new NodeChangeset([{ type: 'position', id: 'a', position: { x: 40, y: 40 } }]));
    expect(s().revision).toBe(rev + 1);
  });

  it('rejects self-connections', () => {
    const s = useBoardStore.getState;
    s().addCard(card('a'));
    s().onConnect({ source: 'a', target: 'a', sourceHandle: 'top', targetHandle: 'left' });
    expect(s().edges).toEqual([]);
  });
});
