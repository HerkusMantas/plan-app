import { beforeEach, describe, expect, it } from 'vitest';
import { EdgeChangeset, NodeChangeset, type Node } from '@xyflow/react';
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

  it('hides the cards below a collapsed card and shows them again, with undo', () => {
    const s = useBoardStore.getState;
    for (const id of ['root', 'a', 'b']) s().addCard(card(id));
    s().onConnect({ source: 'root', target: 'a', sourceHandle: 'right', targetHandle: 'left' });
    s().onConnect({ source: 'a', target: 'b', sourceHandle: 'right', targetHandle: 'left' });
    const hidden = () => s().nodes.filter((n) => n.hidden).map((n) => n.id);

    s().toggleCollapsed('root');
    expect(hidden()).toEqual(['a', 'b']);
    expect(s().tree.hiddenBelow).toEqual({ root: 2 });
    // React Flow keeps drawing arrows to hidden cards, so they are hidden too.
    expect(s().edges.every((e) => e.hidden)).toBe(true);
    s().undo();
    expect(hidden()).toEqual([]);
    s().redo();
    s().toggleCollapsed('root');
    expect(hidden()).toEqual([]);
    expect(s().edges.some((e) => e.hidden)).toBe(false);
  });

  it('shows a hidden card again when the arrow to it is deleted', () => {
    const s = useBoardStore.getState;
    for (const id of ['root', 'a']) s().addCard(card(id));
    s().onConnect({ source: 'root', target: 'a', sourceHandle: 'right', targetHandle: 'left' });
    s().toggleCollapsed('root');
    const edgeId = s().edges[0]!.id;
    s().onEdgesChange(new EdgeChangeset([{ type: 'remove', id: edgeId }]));
    expect(s().nodes.find((n) => n.id === 'a')?.hidden).toBeFalsy();
  });

  it('adds a child card on the clicked side, joined by an arrow, ready to type in', () => {
    const s = useBoardStore.getState;
    s().addCard({ ...card('root'), width: 200, height: 100 });
    const childId = s().addChildCard('root', 'right');
    const child = s().nodes.find((n) => n.id === childId);
    expect(child).toMatchObject({ type: 'text', position: { x: 280, y: 0 }, width: 200, height: 100, selected: true });
    expect(s().edges).toEqual([
      expect.objectContaining({ source: 'root', target: childId, sourceHandle: 'right', targetHandle: 'left' }),
    ]);
    expect(s().editingCardId).toBe(childId);
    // One undo step removes both the card and the arrow.
    s().undo();
    expect(s().nodes.map((n) => n.id)).toEqual(['root']);
    expect(s().edges).toEqual([]);
  });

  it('grows a group around a child card added inside it', () => {
    const s = useBoardStore.getState;
    s().addCard({ id: 'g', type: 'group', position: { x: 0, y: 0 }, width: 450, height: 200, data: {} });
    s().addCard({ ...card('root'), position: { x: 20, y: 20 }, width: 200, height: 100 });
    // The child lands at x 300..500; its centre (400) is inside the 450 px group.
    s().addChildCard('root', 'right');
    expect(s().nodes.find((n) => n.id === 'g')).toMatchObject({ width: 520 });
  });

  it('fitGroups counts as an edit only when a group changed', () => {
    const s = useBoardStore.getState;
    s().addCard({ id: 'g', type: 'group', position: { x: 0, y: 0 }, width: 400, height: 400, data: {} });
    s().addCard({ ...card('a'), position: { x: 10, y: 10 }, width: 100, height: 50 });
    const rev = s().revision;
    s().fitGroups();
    expect(s().revision).toBe(rev);
    s().onNodesChange(new NodeChangeset([{ type: 'position', id: 'a', position: { x: 340, y: 10 } }]));
    s().fitGroups();
    expect(s().nodes.find((n) => n.id === 'g')).toMatchObject({ width: 460 });
    expect(s().revision).toBe(rev + 2);
  });
});
